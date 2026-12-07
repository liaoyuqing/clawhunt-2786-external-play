// standalone/src/fixtures.ts：接口先用 mock，全部虚构桩数据
import type { Ep, Play } from './external-play';
export const APP = 'wx0123456789abcdef';
const U = 'https://podcast.example.com/ep-', CH = [['00:00', '开场'], ['07:05', '正文']];
const ext = (n: string, pf: string, a: string | null): Play => ({ type: 'external', url: n ? U + n : null, platform: pf, app_id: a, path: a ? '/pages/show/ep' : null });
const mk = (id: string, t: string, p: Play): Ep => ({ id, title: t, cover: '/assets/' + id + '.png', dur: '40:00', chapters: CH, play: p });
export const EPISODES: Ep[] = [
  mk('ep_1001', '客户成功是怎么被定义的', { type: 'audio', url: null, platform: null, app_id: null, path: null }),
  mk('ep_1003', '把一门生意做成可复用的网络', ext('12', '声浪播客', APP)),
  mk('ep_1004', '招商业务的节奏感', ext('13', '云听播客', null)),
  mk('ep_1005', '会员空间的知识库怎么长出来', ext('', '声浪播客', APP)),
];
export const BY: Record<string, Ep> = { with_appid: EPISODES[1], without_appid: EPISODES[2], without_url: EPISODES[3] };
