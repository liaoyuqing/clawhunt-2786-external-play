export type Play = { type: 'audio' | 'external'; external_url: string | null; platform: string | null; app_id: string | null; path: string | null };
export type Target = { kind: 'none' | 'clipboard' | 'mini_program'; appId?: string; path?: string; url?: string };
export type Deps = { setClipboard(u: string): void; showToast(t: string): void; navToApp(a: string, p: string): void; track(e: object): void };
export const NO_URL_TIP = '暂不可收听', COPIED_TIP = '链接已复制，可在浏览器或播客 App 中打开';
export const ID = /^wx[0-9a-f]{16}$/i, PATH = /^\/[\w-]+(\/[\w-]+)*$/, BAD = /[\s\u0000-\u001f\u007f]/;
const DOM = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/, s = (v: string | null) => (v ?? '').replace(/^\s+|\s+$/g, '');
export const isExternal = (p: Play) => p.type === 'external';
export const platformName = (p: Play) => s(p.platform) || '合作平台';
// 章节只展示时间点与标题：clickable 恒为 false，页面不绑定任何 tap
export const chaptersView = (e: { chapters: string[][] }) => e.chapters.map((c) => ({ time: c[0], title: c[1], clickable: false as const }));
const hostOf = (u: string) => u.slice(8).split(/[/?#:]/)[0].toLowerCase();
// 只接受小写 https:// 协议头：HTTPS:// 这类大写写法与 //host/x 这类协议相对 URL 一律 false，不做任何大小写纠正
const SCHEME = 'https://';
export function httpsOk(v: string) {
  if (v.length > 512 || v.slice(0, SCHEME.length) !== SCHEME || BAD.test(v)) return false;
  const a = v.slice(8).split(/[/?#]/)[0], i = a.lastIndexOf(':');
  if (a.indexOf('@') >= 0) return false;
  if (i >= 0 && (!/^[1-9]\d{0,4}$/.test(a.slice(i + 1)) || +a.slice(i + 1) > 65535)) return false;
  return DOM.test(i < 0 ? a : a.slice(0, i));
}
// 上报端点须落在构建期注入的主机白名单内；白名单为空即不发请求
export const endpointOk = (u: string, hs: string[]) => httpsOk(u) && hs.map((h) => h.toLowerCase()).indexOf(hostOf(u)) >= 0;
// 工单顺序优先：先看目标小程序 appId 与 path，两者都合法就 wx.navigateToMiniProgram，
// 不要求 external_url 非空（外链与跳转目标互不依赖）；没有可跳转目标才看外链。
export function resolveTarget(p: Play): Target {
  const raw = p.external_url ?? '', u = s(raw), a = s(p.app_id), t = s(p.path);
  if (ID.test(a) && PATH.test(t) && t.length <= 256 && t.indexOf('..') < 0) return { kind: 'mini_program', appId: a, path: t };
  // 没有可跳转小程序时：外链非空就原样复制（缺 TLD、带 userinfo、大写协议头也不判成不可收听）。
  // 判断用裁剪后的 u，写入剪贴板用原始值 raw：AC2 要求与 external_url 逐字符相等
  if (u) return { kind: 'clipboard', url: raw };
  // 既没有可跳转目标、外链又为空（null / undefined / 纯空白）：一律「暂不可收听」，绝不把空串写进剪贴板
  return { kind: 'none' };
}
export function goListen(id: string, p: Play, d: Deps) {
  const t = resolveTarget(p);
  // 每一次「前往收听」点击都先上报一次，包含 external_url 为空、只能提示「暂不可收听」的那一态：
  // 该态按钮同样可点，点击先记一条 kind='none' 的 outbound_click，再提示，不跳转、不写剪贴板。
  d.track({ event: 'outbound_click', episode_id: id, platform: platformName(p), kind: t.kind });
  if (t.kind === 'none') { d.showToast(NO_URL_TIP); return 'none'; }
  if (t.kind === 'mini_program') d.navToApp(t.appId!, t.path!);
  else { d.setClipboard(t.url!); d.showToast(COPIED_TIP); }
  return t.kind;
}
export function handleCardAction(id: string, p: Play, play: () => void, nav: (u: string) => void) {
  if (!isExternal(p)) { play(); return 'played'; }
  nav('/pages/episode/index?id=' + encodeURIComponent(id));
  return 'navigated';
}
export const cardAction = (p: Play) => isExternal(p) ? { label: '去收听', icon: 'sound' } : { label: '播放', icon: 'play' };
