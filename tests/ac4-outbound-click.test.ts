import { describe, expect, it } from 'vitest';
import { createEpisodeFlow } from '../services/episode-flow';
import {
  EPISODE_WITH_APPID,
  EPISODE_WITHOUT_APPID,
  EPISODE_WITHOUT_URL,
} from '../mock/episodes';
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
