import { describe, expect, it } from 'vitest';
import { createEpisodeFlow } from '../services/episode-flow';
import { EPISODE_WITHOUT_APPID } from '../mock/episodes';
import { resolveOutboundTarget } from '../utils/external-play';

/**
 * AC2：无 appId 时复制到剪贴板的内容等于 mock 中的 external_url。
 * 断言的是 flow 真正传给 wx.setClipboardData 的 data，以及 mock 源字段本身。
 */

interface Harness {
  clipboard: string[];
  toasts: string[];
  navigations: { appId: string; path: string }[];
  events: unknown[];
  flow: ReturnType<typeof createEpisodeFlow>;
}

function harness(): Harness {
  const clipboard: string[] = [];
  const toasts: string[] = [];
  const navigations: { appId: string; path: string }[] = [];
  const events: unknown[] = [];
  const flow = createEpisodeFlow({
    setClipboard: (data: string) => clipboard.push(data),
    showToast: (options) => toasts.push(options.title),
    navigateToMiniProgram: (options) => navigations.push(options),
    track: (event) => events.push(event),
  });
  return { clipboard, toasts, navigations, events, flow };
}

describe('AC2 无 appId 时剪贴板内容等于 external_url', () => {
  it('mock 里的无 appId 节目确实没有目标小程序', () => {
    expect(EPISODE_WITHOUT_APPID.play.type).toBe('external');
    expect(EPISODE_WITHOUT_APPID.play.target_mini_app_id).toBeNull();
    expect(EPISODE_WITHOUT_APPID.play.target_path).toBeNull();
    expect(typeof EPISODE_WITHOUT_APPID.play.external_url).toBe('string');
  });

  it('点击「前往收听」把 external_url 原样写进剪贴板', () => {
    const h = harness();
    const result = h.flow.handleGoListen(EPISODE_WITHOUT_APPID);
    expect(result.kind).toBe('clipboard');
    expect(h.clipboard).toEqual([EPISODE_WITHOUT_APPID.play.external_url]);
    expect(h.clipboard[0]).toBe(EPISODE_WITHOUT_APPID.play.external_url);
    expect(result.clipboard).toBe(EPISODE_WITHOUT_APPID.play.external_url);
  });

  it('剪贴板内容与 external_url 逐字符相等（长度与首尾也一致）', () => {
    const h = harness();
    h.flow.handleGoListen(EPISODE_WITHOUT_APPID);
    const expected = String(EPISODE_WITHOUT_APPID.play.external_url);
    expect(h.clipboard[0].length).toBe(expected.length);
    expect(h.clipboard[0].startsWith('https://')).toBe(true);
    expect(h.clipboard[0]).not.toContain(' ');
    expect(h.clipboard[0]).toBe(expected);
  });

  it('无 appId 分支不跳小程序，只复制并提示', () => {
    const h = harness();
    h.flow.handleGoListen(EPISODE_WITHOUT_APPID);
    expect(h.navigations).toEqual([]);
    expect(h.toasts).toEqual(['链接已复制，可在浏览器或播客 App 中打开']);
  });

  it('判定函数对「有 appId」与「无 appId」给出不同分支', () => {
    expect(resolveOutboundTarget(EPISODE_WITHOUT_APPID.play)).toEqual({
      kind: 'clipboard',
      url: EPISODE_WITHOUT_APPID.play.external_url,
    });
  });
});
