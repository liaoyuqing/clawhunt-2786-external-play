import { describe, expect, it, vi } from 'vitest';
import { createTracker, DEFAULT_MAX_BUFFER } from '../services/tracker';
import type { OutboundClickEvent } from '../utils/external-play';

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

describe('埋点缓冲封顶与静默默认', () => {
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

  it('默认不打日志；开启 debug 也只输出白名单字段', () => {
    const spy = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    try {
      const silent = createTracker({ send: () => undefined });
      silent.outboundClick(makeEvent(1));
      expect(spy).not.toHaveBeenCalled();

      const verbose = createTracker({ send: () => undefined, debug: true });
      verbose.outboundClick(makeEvent(2));
      expect(spy).toHaveBeenCalledTimes(1);

      const payload = String(spy.mock.calls[0][0]);
      expect(payload).toContain('ep_0002');
      expect(payload).toContain('云听播客');
      // 输出的是白名单摘要，不是事件对象的整体序列化
      expect(payload).toContain('"outbound_kind":"clipboard"');
      expect(payload).not.toContain('"event":');
      expect(payload).not.toContain('"event"');
    } finally {
      spy.mockRestore();
    }
  });

  it('默认缓冲上限是 100，且可用 maxBuffer 覆盖', () => {
    expect(DEFAULT_MAX_BUFFER).toBe(100);
    const tracker = createTracker({ send: () => undefined });
    for (let i = 1; i <= 120; i++) {
      tracker.outboundClick(makeEvent(i));
    }
    expect(tracker.events().length).toBe(100);
    expect(tracker.received()).toBe(120);
    expect(tracker.events()[99].episode_id).toBe('ep_0120');
  });
});
