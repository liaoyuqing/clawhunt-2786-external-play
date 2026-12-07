// standalone/src/external-play.ts：零 wx 依赖的判定与动作
export type Play = { type: 'audio' | 'external'; url: string | null; platform: string | null; app_id: string | null; path: string | null };
export type Ep = { id: string; title: string; cover: string; play: Play; dur?: string; chapters?: string[][] };
export type Deps = { setClipboard(u: string): void; showToast(t: string): void; navToApp(a: string, p: string): void; track(e: object): void };
export type Target = { kind: 'none' | 'clipboard' | 'mini_program'; appId?: string; path?: string; url?: string };
export const NO_URL_TIP = '暂不可收听', COPIED_TIP = '链接已复制，可在浏览器或播客 App 中打开';
export const ID = /^wx[0-9a-f]{16}$/i, PATH = /^\/[\w-]+(\/[\w-]+)*$/,
  BAD = /[\s\u0000-\u001f\u007f]/, HOST = /^[\w.-]+(:\d{1,5})?([/?#]\S*)?$/;
const s = (v: string | null) => (v || '').trim();
export const isExternal = (p: Play) => p.type === 'external';
export const platformName = (p: Play) => s(p.platform) || '合作平台';
export function resolveTarget(p: Play): Target {
  const u = s(p.url), a = s(p.app_id), t = s(p.path);
  if (u.length > 512 || u.slice(0, 8) !== 'https://' || !HOST.test(u.slice(8))) return { kind: 'none' };
  return ID.test(a) && PATH.test(t) && t.length <= 256 && t.indexOf('..') < 0 ? { kind: 'mini_program', appId: a, path: t } : { kind: 'clipboard', url: u };
}
// AC4：track 是全文件唯一上报点且在任何分支之前，无外链时 kind='none' 也上报
export function goListen(id: string, p: Play, d: Deps) {
  const t = resolveTarget(p);
  d.track({ event: 'outbound_click', episode_id: id, platform: platformName(p), kind: t.kind });
  if (t.kind === 'none') d.showToast(NO_URL_TIP);
  else if (t.kind === 'mini_program') d.navToApp(t.appId!, t.path!);
  else { d.setClipboard(t.url!); d.showToast(COPIED_TIP); }
  return t.kind;
}
// AC3：external 只跳节目页，播放器仅非 external 调用
export function handleCardAction(id: string, p: Play, play: () => void, nav: (u: string) => void) {
  if (!isExternal(p)) { play(); return 'played'; }
  nav('/pages/episode/index?id=' + encodeURIComponent(id));
  return 'navigated';
}
export const cardAction = (p: Play) => (isExternal(p) ? { label: '去收听', icon: 'sound' } : { label: '播放', icon: 'play' });
