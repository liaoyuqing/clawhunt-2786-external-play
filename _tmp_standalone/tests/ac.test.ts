import { expect, it, vi } from 'vitest';
import * as L from '../src/external-play';
import { EPISODES } from '../src/fixtures';
const [O, A, B, N] = EPISODES, one = (f: any) => f.mock.calls[0][0];
const mk = () => ({ setClipboard: vi.fn(), showToast: vi.fn(), navToApp: vi.fn(), track: vi.fn() });
const kind = (e: any, u: string | null = e.play.url) => L.resolveTarget({ ...e.play, url: u }).kind;
const go = (e: any) => { const x = mk(); return [L.goListen(e.id, e.play, x), x] as const; };
it('AC1 三态判定互不相同', () => {
  expect([A, B, N].map((e) => [kind(e), L.cardAction(e.play).label, L.platformName(e.play)]))
    .toEqual([['mini_program', '去收听', '声浪播客'], ['clipboard', '去收听', '云听播客'], ['none', '去收听', '声浪播客']]);
});
it('AC1 自有音频走播放，脏外链一律 none', () => {
  expect([L.cardAction(O.play).label, L.cardAction(O.play).icon]).toEqual(['播放', 'play']);
  expect(['', 'http://a.com/x', ' javascript:1', 'https:///x'].map((u) => kind(B, u))).toEqual(Array(4).fill('none'));
});
it('AC2 无 appId 复制内容等于 external_url', () => {
  const [k, x] = go(B);
  expect([k, one(x.setClipboard), B.play.url, x.navToApp.mock.calls.length]).toEqual(['clipboard', 'https://podcast.example.com/ep-13', B.play.url, 0]);
});
it('AC2 有 appId 跳小程序不碰剪贴板', () => {
  const [k, x] = go(A);
  expect([k, x.navToApp.mock.calls[0], x.setClipboard.mock.calls.length]).toEqual(['mini_program', ['wx0123456789abcdef', '/pages/show/ep'], 0]);
});
it('AC3 external 卡片只进节目页', () => {
  [A, B, N].forEach((e) => {
    const p = vi.fn(), n = vi.fn();
    expect([L.handleCardAction(e.id, e.play, p, n), p.mock.calls.length, one(n)]).toEqual(['navigated', 0, '/pages/episode/index?id=' + e.id]);
  });
});
it('AC3 自有音频卡片走播放器不跳转', () => {
  const p = vi.fn(), n = vi.fn();
  expect([L.handleCardAction(O.id, O.play, p, n), p.mock.calls.length, n.mock.calls.length]).toEqual(['played', 1, 0]);
});
it('AC4 连点三次上报三条', () => {
  const x = mk();
  [1, 2, 3].forEach(() => L.goListen(B.id, B.play, x));
  expect([x.track.mock.calls.length, one(x.track)]).toEqual([3, { event: 'outbound_click', episode_id: 'ep_1004', platform: '云听播客', kind: 'clipboard' }]);
});
it('AC4 无外链点击仍上报 kind=none', () => {
  const [k, x] = go(N);
  expect([k, x.track.mock.calls.length, one(x.showToast), x.setClipboard.mock.calls.length]).toEqual(['none', 1, L.NO_URL_TIP, 0]);
  expect(one(x.track)).toMatchObject({ episode_id: 'ep_1005', kind: 'none' });
});
