// 接口先用 mock：全部虚构桩数据
import type { Play } from './external-play';
export const APP = 'wx0123456789abcdef', U = 'https://podcast.example.com/ep-';
const P = (n: string, pf: string | null, a: string | null): Play => ({ type: pf ? 'external' : 'audio', external_url: n ? U + n : null, platform: pf, app_id: a, path: a ? '/pages/show/ep' : null });
const mk = (id: string, title: string, play: Play) => ({ id, title, cover: '/assets/' + id + '.png', dur: '40:00', chapters: [['00:00', '开场'], ['07:05', '正文']], play });
export const EPISODES = [
  mk('ep_1001', '客户成功是怎么被定义的', P('', null, null)),
  mk('ep_1003', '把一门生意做成可复用的网络', P('12', '声浪播客', APP)),
  mk('ep_1004', '招商业务的节奏感', P('13', '云听播客', null)),
  mk('ep_1005', '会员空间的知识库怎么长出来', P('', '声浪播客', APP)),
  // 显式覆盖 AC1 第三态：type 仍为 external，但 external_url 为 null → 「暂不可收听」；不依赖 helper 的隐式推导
  mk('ep_1006', '外链还没配置的托管节目', { type: 'external', external_url: null, platform: '云听播客', app_id: null, path: null }),
  // 显式覆盖「校验用裁剪值、复制用原始值」：外链前后各带两个空白，写入剪贴板的必须是未裁剪原值
  mk('ep_1007', '外链前后带空白的托管节目', { type: 'external', external_url: '  https://open.spotify.com/episode/xyz  ', platform: 'Spotify', app_id: null, path: null }),
];
