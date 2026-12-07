import { describe, expect, it, vi } from 'vitest';
import { EPISODES } from '../src/fixtures';
import { cardAction, chaptersView, endpointOk, goListen, handleCardAction, httpsOk, ID, resolveTarget } from '../src/external-play';
const d = () => ({ setClipboard: vi.fn(), showToast: vi.fn(), navToApp: vi.fn(), track: vi.fn() });
const A = EPISODES[1], B = EPISODES[2], C = EPISODES[3], N = EPISODES[4];
describe('AC1 三种状态', () => {
  it('有 appId 跳小程序', () => expect(resolveTarget(A.play)).toEqual({ kind: 'mini_program', appId: A.play.app_id, path: '/pages/show/ep' }));
  it('无 appId 复制外链', () => expect(resolveTarget(B.play)).toEqual({ kind: 'clipboard', url: B.play.external_url }));
  it('无外链且无可跳转 appId：none + 暂不可收听，但仍上报一次', () => { const x = d(); expect(C.play.external_url).toBeNull(); expect(C.play.app_id).toBeNull(); expect(goListen(C.id, C.play, x)).toBe('none'); expect(x.showToast).toHaveBeenCalledWith('暂不可收听'); expect(x.setClipboard).toHaveBeenCalledTimes(0); expect(x.track).toHaveBeenCalledTimes(1); expect(x.track.mock.calls[0][0].kind).toBe('none'); });
  it('external_url 为空但有合法 appId+path：仍跳小程序，不看外链', () => { const x = d(), p = { type: 'external' as const, external_url: null, platform: '声浪播客', app_id: 'wx0123456789abcdef', path: '/pages/show/ep' }; expect(goListen('ep_y', p, x)).toBe('mini_program'); expect(x.navToApp).toHaveBeenCalledWith('wx0123456789abcdef', '/pages/show/ep'); expect(x.setClipboard).toHaveBeenCalledTimes(0); expect(x.track.mock.calls[0][0].kind).toBe('mini_program'); });
  it('external_url 字段缺失（undefined）且无 appId：none、剪贴板 0 次、写不进 undefined', () => { const x = d(), p = { type: 'external' as const, platform: '云听播客', app_id: null, path: null } as any; expect(goListen('ep_z', p, x)).toBe('none'); expect(x.setClipboard).toHaveBeenCalledTimes(0); expect(x.navToApp).toHaveBeenCalledTimes(0); expect(x.showToast).toHaveBeenCalledWith('暂不可收听'); expect(x.track).toHaveBeenCalledTimes(1); });
  it('external 但 external_url 为 null：none + 暂不可收听 + 不写剪贴板', () => {
    const x = d();
    expect(N.play.type).toBe('external');
    expect(N.play.external_url).toBeNull();
    expect(goListen(N.id, N.play, x)).toBe('none');
    expect(x.showToast).toHaveBeenCalledWith('暂不可收听');
    expect(x.setClipboard).toHaveBeenCalledTimes(0);
    expect(x.track.mock.calls[0][0].kind).toBe('none');
  });
});
describe('AC2 复制内容等于 external_url', () => {
  it('剪贴板逐字符相等', () => { const x = d(); expect(goListen(B.id, B.play, x)).toBe('clipboard'); expect(x.setClipboard.mock.calls[0][0]).toBe(B.play.external_url); });
});
describe('AC3 external 不调全局播放器', () => {
  // AC3-1 handleCardAction 返回 navigated，且全局播放器 play 零次调用
  it('只跳节目页', () => { const play = vi.fn(), nav = vi.fn(); expect(handleCardAction(B.id, B.play, play, nav)).toBe('navigated'); expect(play).not.toHaveBeenCalled(); expect(nav).toHaveBeenCalledWith('/pages/episode/index?id=' + B.id); });
  // AC3-2 卡片文案为「去收听」（图标 sound）
  it('卡片文案去收听', () => expect(cardAction(B.play)).toEqual({ label: '去收听', icon: 'sound' }));
});
describe('AC4 每次点击上报 outbound_click', () => {
  it('三次点击三次上报', () => { const x = d(); goListen(B.id, B.play, x); goListen(B.id, B.play, x); goListen(B.id, B.play, x); expect(x.track).toHaveBeenCalledTimes(3); expect(x.track.mock.calls[2][0]).toEqual({ event: 'outbound_click', episode_id: B.id, platform: '云听播客', kind: 'clipboard' }); });
  it('跳小程序也逐次上报', () => { const x = d(); goListen(A.id, A.play, x); goListen(A.id, A.play, x); expect(x.track.mock.calls.map((c) => c[0].kind)).toEqual(['mini_program', 'mini_program']); });
});
describe('章节不可点', () => {
  it('clickable 恒假且无回调', () => { const rows = chaptersView({ chapters: [['00:00', '开场']] }); expect(rows[0].clickable).toBe(false); expect(Object.keys(rows[0]).sort()).toEqual(['clickable', 'time', 'title']); });
});
describe('校验', () => {
  it('拒越界端口/无 TLD/userinfo', () => {
    expect(httpsOk('https://podcast.example.com:70000/x')).toBe(false);
    expect(httpsOk('https://a.b')).toBe(false);
    expect(httpsOk('https://user@a.com/x')).toBe(false);
    expect(httpsOk('https://podcast.example.com:8443/x')).toBe(true);
  });
  it('只认小写 https:// 协议头：大写与协议相对 URL 一律拒', () => {
    expect(httpsOk('HTTPS://podcast.example.com/x')).toBe(false);
    expect(httpsOk('Https://podcast.example.com/x')).toBe(false);
    expect(httpsOk('//podcast.example.com/x')).toBe(false);
    expect(httpsOk('https://podcast.example.com/x')).toBe(true);
  });
  it('appId 为 wx 加 16 位十六进制', () => expect([ID.test('wx0123456789abcdef'), ID.test('wx0123')]).toEqual([true, false]));
  it('上报白名单为空即不发请求', () => { expect(endpointOk('https://ev.example.com/x', [])).toBe(false); expect(endpointOk('https://ev.example.com/x', ['ev.example.com'])).toBe(true); expect(endpointOk('https://other.example.com/x', ['ev.example.com'])).toBe(false); });
  it('带 userinfo(@) 的外链：原样复制，与 AC2 同一口径', () => {
    const x = d(), p = { type: 'external' as const, external_url: 'https://user:pw@podcast.example.com/x', platform: '声浪播客', app_id: null, path: null };
    expect(goListen('ep_x', p, x)).toBe('clipboard');
    expect(x.setClipboard.mock.calls[0][0]).toBe(p.external_url);
    expect(x.track).toHaveBeenCalledTimes(1);
  });
  it('非空但非规范的外链同样复制，不判成暂不可收听', () => {
    for (const u of ['http://a.b', 'https://a.b', 'HTTPS://podcast.example.com/x']) {
      const x = d(), p = { type: 'external' as const, external_url: u, platform: '声浪播客', app_id: null, path: null };
      expect(goListen('ep_x', p, x)).toBe('clipboard');
      expect(x.setClipboard.mock.calls[0][0]).toBe(u);
      expect(x.track).toHaveBeenCalledTimes(1);
    }
  });
});
