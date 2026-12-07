// 接口先用 mock：全部虚构桩数据
import type { Play } from './external-play';
export const APP = 'wx0123456789abcdef', U = 'https://podcast.example.com/ep-';
const P = (n: string, pf: string | null, a: string | null): Play => ({ type: pf ? 'external' : 'audio', external_url: n ? U + n : null, platform: pf, app_id: a, path: a ? '/pages/show/ep' : null });
const mk = (id: string, title: string, play: Play) => ({ id, title, cover: '/assets/' + id + '.png', dur: '40:00', chapters: [['00:00', '开场'], ['07:05', '正文']], play });
export const EPISODES = [
  mk('ep_1001', '客户成功是怎么被定义的', P('', null, null)),
  mk('ep_1003', '把一门生意做成可复用的网络', P('12', '声浪播客', APP)),
  mk('ep_1004', '招商业务的节奏感', P('13', '云听播客', null)),
  mk('ep_1005', '会员空间的知识库怎么长出来', P('', '声浪播客', null)),
  // ep_1005 与 ep_1006 覆盖 AC1 第三态：没有可跳转的 appId 且 external_url 为空 → 「暂不可收听」，点击仍上报 kind=none；
  // 有 appId+path 时跳小程序不依赖 external_url（用例内联构造），因此「无外链」样本必须同时没有 appId
  mk('ep_1006', '外链还没配置的托管节目', { type: 'external', external_url: null, platform: '云听播客', app_id: null, path: null }),
];
