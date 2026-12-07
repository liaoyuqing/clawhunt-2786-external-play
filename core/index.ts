import { endpointOk, ID } from '../standalone/src/external-play';
import { EPISODES } from '../standalone/src/fixtures';
import { INJ } from './injected';
export * from '../standalone/src/external-play';
const s = (v?: string) => (v || '').replace(/^\s+|\s+$/g, '');
export function loadConfig() {
  let r: any = {};
  try { r = wx.getExtConfigSync() || {}; } catch (e) { r = {}; }
  const hs: string[] = Array.isArray(r.event_endpoint_hosts) ? r.event_endpoint_hosts : INJ.hosts;
  const a = s(r.mini_app_id || INJ.id), u = s(r.event_endpoint || INJ.url);
  return { id: ID.test(a) ? a : '', url: endpointOk(u, hs) ? u : '' };
}
const fix = (e: any) => { const c = loadConfig(); return e && c.id ? { ...e, play: { ...e.play, app_id: c.id } } : e; };
export const loadEpisodes = () => EPISODES.map(fix);
export const loadEpisode = (id: string) => fix(EPISODES.find((e) => e.id === id));
export const playerStore = { cur: null as any, play(e: any) { playerStore.cur = e; } };
export function report(ev: object): void {
  const Q = 'outbound_click_queue', old = (wx.getStorageSync(Q) as unknown[]) || [];
  wx.setStorageSync(Q, old.concat([ev]).slice(-100));
  const u = loadConfig().url;
  if (u) wx.request({ url: u, method: 'POST', header: { 'content-type': 'application/json' }, data: ev as WechatMiniprogram.IAnyObject, fail: () => undefined });
}
