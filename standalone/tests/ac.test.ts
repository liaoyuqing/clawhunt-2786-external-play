import { expect, it, vi } from 'vitest';
import * as L from '../src/external-play';
import { APP, EPISODES as E } from '../src/fixtures';
const [O, A, B, N] = E, o = (f: any) => f.mock.calls[0][0];
const eq = (a: any, b: any) => expect(a).toEqual(b);
const mk = () => ({ setClipboard: vi.fn(), showToast: vi.fn(), navToApp: vi.fn(), track: vi.fn() });
const kd = (e: any, u: string | null = e.play.url) => L.resolveTarget({ ...e.play, url: u }).kind;
const ev = (e: any) => ({ event: 'outbound_click', episode_id: e.id, platform: e.play.platform, kind: kd(e) });
it('AC1 三态判定互不相同', () => eq([A, B, N].map((e) => [kd(e), L.cardAction(e.play).label]), [['mini_program', '去收听'], ['clipboard', '去收听'], ['none', '去收听']]));
it('AC1 自有音频走播放，脏外链一律 none', () => {
  eq([L.cardAction(O.play).label, L.cardAction(O.play).icon], ['播放', 'play']);
  eq(['', 'http://a.com/x', 'https:///x', 'https://例子.com/a', 'https://podcast.example.com:70000/x'].map((u) => kd(B, u)), Array(5).fill('none'));
});
it('AC2 无 appId 复制内容等于 external_url', () => {
  const x = mk();
  eq([L.goListen(B.id, B.play, x), o(x.setClipboard), x.navToApp.mock.calls.length], ['clipboard', B.play.url, 0]);
  const raw = ' https://podcast.example.com/ep-a ';
  L.goListen(B.id, { ...B.play, url: raw }, x);
  eq(x.setClipboard.mock.calls[1][0], raw);
});
it('AC2 有 appId 跳小程序不碰剪贴板', () => {
  const x = mk();
  eq([L.goListen(A.id, A.play, x), x.navToApp.mock.calls[0], x.setClipboard.mock.calls.length], ['mini_program', [APP, '/pages/show/ep'], 0]);
});
it('AC3 external 卡片只进节目页', () => [A, B, N].forEach((e) => {
  const p = vi.fn(), n = vi.fn();
  eq([L.handleCardAction(e.id, e.play, p, n), p.mock.calls.length, o(n)], ['navigated', 0, '/pages/episode/index?id=' + e.id]);
}));
it('AC3 自有音频卡片走播放器不跳转', () => {
  const p = vi.fn(), n = vi.fn();
  eq([L.handleCardAction(O.id, O.play, p, n), p.mock.calls.length, n.mock.calls.length], ['played', 1, 0]);
});
it('AC4 每次点击各上报一条', () => {
  const x = mk();
  [B, B, B, A].forEach((e) => L.goListen(e.id, e.play, x));
  eq([x.track.mock.calls.length, o(x.track), x.track.mock.calls.map((c) => (c[0] as any).kind)], [4, ev(B), ['clipboard', 'clipboard', 'clipboard', 'mini_program']]);
});
it('AC4 无外链点击仍上报 kind=none', () => {
  const x = mk();
  eq([L.goListen(N.id, N.play, x), x.track.mock.calls.length, o(x.showToast), x.setClipboard.mock.calls.length], ['none', 1, L.NO_URL_TIP, 0]);
  eq(o(x.track), ev(N));
});
