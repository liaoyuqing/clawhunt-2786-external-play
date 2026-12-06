import { describe, expect, it, vi } from 'vitest';
import { createEpisodeFlow } from '../services/episode-flow';
import {
  EPISODE_WITH_APPID,
  EPISODE_WITHOUT_APPID,
  EPISODE_WITHOUT_URL,
} from '../mock/episodes';
import { createTracker, DEFAULT_MAX_BUFFER, OUTBOUND_QUEUE_MAX } from '../services/tracker';
import type { OutboundClickEvent } from '../utils/external-play';

/**
 * AC4：每次点击「前往收听」都上报一次 outbound_click（含 episode_id、platform）。
 * 断言 1 次点击 = 1 条事件，字段取值为 mock 真值，且两次点击不合并。
 */

interface Harness {
  events: OutboundClickEvent[];
  clipboard: string[];
  navigations: { appId: string; path: string }[];
  flow: ReturnType<typeof createEpisodeFlow>;
}

function harness(): Harness {
  const events: OutboundClickEvent[] = [];
  const clipboard: string[] = [];
  const navigations: { appId: string; path: string }[] = [];
  const flow = createEpisodeFlow({
    setClipboard: (data: string) => clipboard.push(data),
    showToast: () => undefined,
    navigateToMiniProgram: (options) => navigations.push(options),
    track: (event) => events.push(event),
  });
  return { events, clipboard, navigations, flow };
}

describe('AC4 每次点击「前往收听」上报一次 outbound_click', () => {
  it('有 appId：点击一次产生一条事件，字段齐全', () => {
    const h = harness();
    h.flow.handleGoListen(EPISODE_WITH_APPID);
    expect(h.events.length).toBe(1);
    expect(h.events[0]).toEqual({
      event: 'outbound_click',
      episode_id: 'ep_1003',
      platform: '声浪播客',
      outbound_kind: 'mini_program',
    });
  });

  it('无 appId：点击一次同样只上报一条事件', () => {
    const h = harness();
    h.flow.handleGoListen(EPISODE_WITHOUT_APPID);
    expect(h.events.length).toBe(1);
    expect(h.events[0].episode_id).toBe('ep_1004');
    expect(h.events[0].platform).toBe('云听播客');
    expect(h.events[0].outbound_kind).toBe('clipboard');
  });

  it('点击三次上报三条，事件不合并也不丢', () => {
    const h = harness();
    h.flow.handleGoListen(EPISODE_WITH_APPID);
    h.flow.handleGoListen(EPISODE_WITH_APPID);
    h.flow.handleGoListen(EPISODE_WITHOUT_APPID);
    expect(h.events.length).toBe(3);
    expect(h.events.map((e) => e.episode_id)).toEqual(['ep_1003', 'ep_1003', 'ep_1004']);
    expect(h.events.map((e) => e.platform)).toEqual(['声浪播客', '声浪播客', '云听播客']);
  });

  it('事件里的 platform 来自 mock 的 external_platform', () => {
    const h = harness();
    h.flow.handleGoListen(EPISODE_WITH_APPID);
    expect(h.events[0].platform).toBe(EPISODE_WITH_APPID.play.external_platform);
  });

  it('无外链时点击不跳转、不复制、不上报（按钮本身是禁用态）', () => {
    const h = harness();
    const result = h.flow.handleGoListen(EPISODE_WITHOUT_URL);
    expect(result.kind).toBe('unavailable');
    expect(result.tracked).toBe(false);
    expect(h.events).toEqual([]);
    expect(h.clipboard).toEqual([]);
    expect(h.navigations).toEqual([]);
  });

  it('上报与跳转/复制同步发生：有副作用的点击必有事件', () => {
    const h = harness();
    const withAppId = h.flow.handleGoListen(EPISODE_WITH_APPID);
    const withoutAppId = h.flow.handleGoListen(EPISODE_WITHOUT_APPID);
    expect(withAppId.tracked).toBe(true);
    expect(withoutAppId.tracked).toBe(true);
    expect(h.events.length).toBe(2);
    expect(h.navigations.length).toBe(1);
    expect(h.clipboard.length).toBe(1);
  });
});

/**
 * 埋点缓冲的安全约束（2026-12-06 评审 safety 意见）：
 * 1. 内存缓冲必须有上限，只保留最近 N 条，绝不无界增长。
 * 2. received() 是单调计数，与封顶无关：「点击 N 次 = 上报 N 次」的语义不能因为封顶而失真。
 * 3. 默认不打日志；即使开启 debug，也只输出白名单字段，不整体序列化事件对象。
 */

function makeEvent(index: number): OutboundClickEvent {
  return {
    event: 'outbound_click',
    episode_id: 'ep_' + String(index).padStart(4, '0'),
    platform: '云听播客',
    outbound_kind: 'clipboard',
  };
}

/**
 * 埋点缓冲与日志的安全约束（2026-12-06 评审 safety 意见）：
 * 1. 内存缓冲必须有上限，只保留最近 N 条，绝不无界增长。
 * 2. received() 是单调计数，与封顶无关：「点击 N 次 = 上报 N 次」的语义不能因为封顶而失真。
 * 3. 默认不打日志；即使开启 debug，也只输出累计条数，不含任何事件字段值。
 */


describe('AC4 埋点缓冲封顶与日志静默', () => {
  it('缓冲只保留最近 maxBuffer 条，received 单调计数不受封顶影响', () => {
    const maxBuffer = 5;
    const sent: OutboundClickEvent[] = [];
    const tracker = createTracker({
      send: (event) => sent.push(event),
      maxBuffer,
    });

    const clicks = maxBuffer + 20;
    for (let i = 1; i <= clicks; i++) {
      tracker.outboundClick(makeEvent(i));
    }

    // 缓冲封顶：只保留最近 maxBuffer 条
    expect(tracker.events().length).toBe(maxBuffer);
    // 累计计数：点击几次就是几次，不因为封顶而少算
    expect(tracker.received()).toBe(clicks);
    // 每次点击都真的送出去了，封顶只影响内存里的留存副本
    expect(sent.length).toBe(clicks);
    // 保留的是最后 N 条
    expect(tracker.events().map((e) => e.episode_id)).toEqual([
      'ep_0021',
      'ep_0022',
      'ep_0023',
      'ep_0024',
      'ep_0025',
    ]);
    expect(tracker.events()[maxBuffer - 1].episode_id).toBe('ep_0025');
  });

  it('本地待发队列同样有上限，不会无界增长', () => {
    expect(OUTBOUND_QUEUE_MAX).toBe(100);
  });

  it('默认缓冲上限是 100，maxBuffer 可覆盖', () => {
    expect(DEFAULT_MAX_BUFFER).toBe(100);
    const tracker = createTracker({ send: () => undefined });
    for (let i = 1; i <= 120; i++) {
      tracker.outboundClick(makeEvent(i));
    }
    expect(tracker.events().length).toBe(100);
    expect(tracker.received()).toBe(120);
    expect(tracker.events()[99].episode_id).toBe('ep_0120');
  });

  it('默认不打日志；开启 debug 也只输出计数，不含任何事件字段值', () => {
    const spy = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    try {
      const silent = createTracker({ send: () => undefined });
      silent.outboundClick(makeEvent(1));
      expect(spy).not.toHaveBeenCalled();

      const verbose = createTracker({ send: () => undefined, debug: true });
      verbose.outboundClick(makeEvent(2));
      expect(spy).toHaveBeenCalledTimes(1);

      const payload = String(spy.mock.calls[0][0]);
      // 只允许出现计数，不允许出现任何业务字段值
      expect(payload).toContain('[outbound_click]');
      expect(payload).toContain('total=1');
      expect(payload).not.toContain('ep_');
      expect(payload).not.toContain('云听播客');
      expect(payload).not.toContain('episode_id');
      expect(payload).not.toContain('platform');
      expect(payload).not.toContain('outbound_kind');
    } finally {
      spy.mockRestore();
    }
  });
});
