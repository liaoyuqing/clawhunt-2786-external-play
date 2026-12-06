// 接口先用 mock：全部虚构桩数据
import type { Play } from './external-play';
export const APP = 'wx0123456789abcdef', U = 'https://podcast.example.com/ep-';
const P = (n: string, pf: string | null, a: string | null): Play => ({ type: pf ? 'external' : 'audio', url: n ? U + n : null, platform: pf, app_id: a, path: a ? '/pages/show/ep' : null });
const mk = (id: string, title: string, play: Play) => ({ id, title, cover: '/assets/' + id + '.png', dur: '40:00', chapters: [['00:00', '开场'], ['07:05', '正文']], play });
export const EPISODES = [
  mk('ep_1001', '客户成功是怎么被定义的', P('', null, null)),
  mk('ep_1003', '把一门生意做成可复用的网络', P('12', '声浪播客', APP)),
  mk('ep_1004', '招商业务的节奏感', P('13', '云听播客', null)),
  mk('ep_1005', '会员空间的知识库怎么长出来', P('', '声浪播客', APP)),
];
export const BY: Record<string, (typeof EPISODES)[0]> = { with_appid: EPISODES[1], without_appid: EPISODES[2], without_url: EPISODES[3] };
