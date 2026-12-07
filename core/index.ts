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
// 本地队列只存白名单字段：未知字段一律丢弃，值不是字符串一律置空；
// platform 截断到 64 字符；序列化后仍超过 2000 字符的事件整条丢弃（既不落队列也不上报）。
export const EVENT_FIELDS = ['event', 'episode_id', 'platform', 'kind'] as const;
export const MAX_PLATFORM = 64, MAX_EVENT_CHARS = 2000, MAX_QUEUE = 100;
export function sanitizeEvent(raw: object): Record<string, string> | null {
  const src = (raw || {}) as Record<string, unknown>, out: Record<string, string> = {};
  for (const k of EVENT_FIELDS) out[k] = typeof src[k] === 'string' ? (src[k] as string) : '';
  out.platform = out.platform.slice(0, MAX_PLATFORM);
  return JSON.stringify(out).length > MAX_EVENT_CHARS ? null : out;
}
export function report(ev: object): void {
  const e = sanitizeEvent(ev);
  if (!e) return; // 超长事件整条丢弃：不落队列、也不发请求
  const Q = 'outbound_click_queue', old = (wx.getStorageSync(Q) as unknown[]) || [];
  wx.setStorageSync(Q, old.concat([e]).slice(-MAX_QUEUE));
  const { url } = loadConfig();
  if (!url) return; // fail-closed：端点为空或不在主机白名单内，只落本地环形队列，一个请求都不发
  wx.request({ url, method: 'POST', header: { 'content-type': 'application/json' }, data: e as WechatMiniprogram.IAnyObject, fail: () => undefined });
}
