/**
 * 外部托管节目的纯函数判定层。
 * 页面与测试共用同一份逻辑：判定、剪贴板内容、跳转参数、上报事件都从这里出，
 * 页面只做 wx API 的副作用调用，因此单元测试断言的就是真实运行路径。
 */

export type PlayType = 'audio' | 'external';

export interface EpisodePlay {
  /** audio = 平台自有音频；external = 由合作平台托管，本平台不提供音源 */
  type: PlayType;
  audio_url: string | null;
  /** 合作平台的收听外链，可能为空 */
  external_url: string | null;
  /** 托管平台展示名，例如「声浪播客」 */
  external_platform: string | null;
  /** 托管平台稳定标识，用于上报 platform 字段 */
  external_platform_key: string | null;
  /** 目标小程序 appId（可空） */
  target_mini_app_id: string | null;
  /** 目标小程序页面路径（可空） */
  target_path: string | null;
}

export interface Chapter {
  /** 秒 */
  start_seconds: number;
  title: string;
}

export interface Episode {
  id: string;
  title: string;
  cover_url: string;
  duration_seconds: number;
  published_at: string;
  summary: string;
  play: EpisodePlay;
  chapters: Chapter[];
}

export const UNAVAILABLE_TIP = '暂不可收听';
export const CLIPBOARD_TIP = '链接已复制，可在浏览器或播客 App 中打开';
export const HOSTED_NOTICE = '本节目由合作平台提供收听';
export const DEFAULT_PLATFORM_NAME = '合作平台';

export type OutboundTarget =
  | { kind: 'unavailable'; tip: string }
  | { kind: 'mini_program'; appId: string; path: string }
  | { kind: 'clipboard'; url: string };

export function isExternalEpisode(episode: Episode): boolean {
  return episode.play.type === 'external';
}

function trimmed(value: string | null): string {
  return value === null || value === undefined ? '' : value.trim();
}

/** 外链是否可复制：非空且不是纯空白。 */
export function hasExternalUrl(play: EpisodePlay): boolean {
  return trimmed(play.external_url).length > 0;
}

/** 「前往收听」的三种目标分支，优先级：无外链 → 小程序跳转 → 复制链接。 */
export function resolveOutboundTarget(play: EpisodePlay): OutboundTarget {
  if (!hasExternalUrl(play)) {
    return { kind: 'unavailable', tip: UNAVAILABLE_TIP };
  }
  const appId = trimmed(play.target_mini_app_id);
  const path = trimmed(play.target_path);
  if (appId.length > 0 && path.length > 0) {
    return { kind: 'mini_program', appId, path };
  }
  return { kind: 'clipboard', url: trimmed(play.external_url) };
}

/** 卡片展示的托管平台名，空值回落到通用文案。 */
export function platformLabel(play: EpisodePlay): string {
  const name = trimmed(play.external_platform);
  return name.length > 0 ? name : DEFAULT_PLATFORM_NAME;
}

/** 章节只展示时间点与标题，不提供点击跳转；时间点格式 mm:ss 或 h:mm:ss。 */
export function formatChapterTimestamp(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const pad = (n: number): string => (n < 10 ? '0' + n : String(n));
  return h > 0 ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
}

export interface OutboundClickEvent {
  event: 'outbound_click';
  episode_id: string;
  platform: string;
  /** 点击发生时使用的跳转方式，便于核对「跳小程序」与「复制链接」两类流量 */
  outbound_kind: 'mini_program' | 'clipboard';
}

/** outbound_click 载荷：episode_id 与 platform 必填（AC4）。 */
export function buildOutboundClickEvent(episode: Episode, kind: 'mini_program' | 'clipboard'): OutboundClickEvent {
  return {
    event: 'outbound_click',
    episode_id: episode.id,
    platform: platformLabel(episode.play),
    outbound_kind: kind,
  };
}
