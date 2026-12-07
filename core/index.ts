import { endpointOk, ID } from '../standalone/src/external-play';
import { EPISODES } from '../standalone/src/fixtures';
import { INJ } from './injected';
export * from '../standalone/src/external-play';
// 配置只来自构建期注入槽 core/injected.ts（由 scripts/gen-config.mjs 从环境变量生成）。
// 运行期既不调用 wx.getExtConfigSync，也不读 process.env；注入槽为空时 id / url 都是空串。
export function loadConfig() {
  const id = ID.test(INJ.id) ? INJ.id : '';
  const url = endpointOk(INJ.url, INJ.hosts) ? INJ.url : '';
  return { id, url };
}
const fix = (e: any) => { const c = loadConfig(); return e && c.id ? { ...e, play: { ...e.play, app_id: c.id } } : e; };
export const loadEpisodes = () => EPISODES.map(fix);
export const loadEpisode = (id: string) => fix(EPISODES.find((e) => e.id === id));
export const playerStore = { cur: null as any, play(e: any) { playerStore.cur = e; } };
export function report(ev: object): void {
  const Q = 'outbound_click_queue', old = (wx.getStorageSync(Q) as unknown[]) || [];
  wx.setStorageSync(Q, old.concat([ev]).slice(-100));
  const { url } = loadConfig();
  if (!url) return; // fail-closed：端点为空或不在主机白名单内，只落本地环形队列，一个请求都不发
  wx.request({ url, method: 'POST', header: { 'content-type': 'application/json' }, data: ev as WechatMiniprogram.IAnyObject, fail: () => undefined });
}
