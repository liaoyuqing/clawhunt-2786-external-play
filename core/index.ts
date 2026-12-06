// core/index.ts：小程序薄适配层，判定与桩数据来自 standalone/
import { BAD, ID } from '../standalone/src/external-play';
import { BY, EPISODES } from '../standalone/src/fixtures';
import { INJ } from './injected';
export * from '../standalone/src/external-play';
const s = (v?: string) => (v || '').trim();
// 配置只从宿主 ext config 或构建期注入读，不合法按未配置；运行期不读 process.env
export function loadConfig() {
  let r: any = {};
  try { r = wx.getExtConfigSync() || {}; } catch (e) { r = {}; }
  const a = s(r.mini_app_id || INJ.id), u = s(r.event_endpoint || INJ.url);
  return { id: ID.test(a) ? a : '', url: u.slice(0, 8) === 'https://' && u.length <= 512 && !BAD.test(u) ? u : '' };
}
const fix = (e: any) => { const c = loadConfig(); return e && c.id ? { ...e, play: { ...e.play, app_id: c.id } } : e; };
export const loadEpisodes = () => EPISODES.map(fix);
export const loadEpisode = (id: string, sc: string, env: string) => fix((env === 'release' ? null : BY[sc]) || EPISODES.filter((e) => e.id === id)[0]);
export const playerStore = { cur: null as any, play(e: any) { playerStore.cur = e; } };
// 上报：先落本地队列封顶 100，配置了 endpoint 才 POST
export function report(ev: object): void {
  const Q = 'outbound_click_queue', old = (wx.getStorageSync(Q) as unknown[]) || [];
  wx.setStorageSync(Q, old.concat([ev]).slice(-100));
  const u = loadConfig().url;
  if (u) wx.request({ url: u, method: 'POST', data: ev as WechatMiniprogram.IAnyObject, fail: () => undefined });
}
