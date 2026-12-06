/**
 * 外部托管节目的纯函数判定层。页面与测试共用这一份逻辑：判定、剪贴板内容、
 * 跳转参数、上报事件都从这里出，页面只做 wx API 的副作用调用，故单测断言的就是真实运行路径。
 */

export type PlayType = 'audio' | 'external';

export interface EpisodePlay {
  /** audio = 平台自有音频；external = 由合作平台托管，本平台不提供音源 */
  type: PlayType;
  audio_url: string | null;
  /** 合作平台的收听外链，可能为空 */
  external_url: string | null;
  /** 托管平台展示名（如「声浪播客」）与稳定标识 */
  external_platform: string | null;
  external_platform_key: string | null;
  /** 目标小程序 appId 与页面路径（可空） */
  target_mini_app_id: string | null;
  target_path: string | null;
}

export interface Chapter {
  /** 起始秒数 */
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

/**
 * 外链只放行 https 绝对地址。
 * 目的：防止把 javascript: 伪协议、控制字符、超长字符串复制进剪贴板或交给下游。
 */
const EXTERNAL_URL_PATTERN = /^https:[/][/][^\s/?#]+(?:[/][^\s]*)?$/i;

/** 目标小程序 appId 必须是 wx + 16 位十六进制 */
const MINI_APP_ID_PATTERN = /^wx[0-9a-f]{16}$/i;

/** 目标小程序 path 必须是 / 开头的安全分段路径，不允许 .. 与控制字符 */
const MINI_APP_PATH_PATTERN = /^\/[A-Za-z0-9_\-.]+(?:\/[A-Za-z0-9_\-]+)*$/;

/** 控制字符（ASCII C0 与 DEL），一律拒绝 */
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

/** 只放行 https 绝对地址；空值、超长、含控制字符、非 https 一律视为不可用 */
export function safeExternalUrl(value: string | null): string | null {
  const raw = trimmed(value);
  if (raw.length === 0 || raw.length > 512) return null;
  if (CONTROL_CHAR_PATTERN.test(raw)) return null;
  return EXTERNAL_URL_PATTERN.test(raw) ? raw : null;
}

/**
 * appId 必须是 wx + 16 位十六进制；path 必须是 / 开头的安全字符分段路径，不许 ..
 */
export function safeMiniProgramTarget(
  appId: string | null,
  path: string | null,
): { appId: string; path: string } | null {
  const id = trimmed(appId);
  const p = trimmed(path);
  if (!MINI_APP_ID_PATTERN.test(id)) return null;
  if (p.length === 0 || p.length > 256) return null;
  // 小程序 path 不能以 / 结尾，否则 navigateToMiniProgram 会静默失败
  if (p.endsWith('/')) return null;
  if (!MINI_APP_PATH_PATTERN.test(p)) return null;
  // 逐段检查：不允许 ".." / "." 这类相对段，避免路径穿越
  const segments = p.split('/').slice(1);
  for (const segment of segments) {
    if (segment === '..' || segment === '.') return null;
  }
  return { appId: id, path: p };
}

/** 外链是否可用：非空、https、无控制字符、长度合规 */
export function hasExternalUrl(play: EpisodePlay): boolean {
  return safeExternalUrl(play.external_url) !== null;
}

/** 「前往收听」的三种目标分支，优先级：无外链 → 小程序跳转 → 复制链接 */
export function resolveOutboundTarget(play: EpisodePlay): OutboundTarget {
  // 外链先过安全校验：非 https、空、超长、含控制字符一律按不可用处理
  const url = safeExternalUrl(play.external_url);
  if (url === null) {
    return { kind: 'unavailable', tip: UNAVAILABLE_TIP };
  }
  // 目标小程序参数也要过校验：appId 形态不对或 path 含 .. 时退回复制外链
  const target = safeMiniProgramTarget(play.target_mini_app_id, play.target_path);
  if (target !== null) {
    return { kind: 'mini_program', appId: target.appId, path: target.path };
  }
  return { kind: 'clipboard', url };
}

/** 卡片展示的托管平台名，空值回落到通用文案 */
export function platformLabel(play: EpisodePlay): string {
  const name = trimmed(play.external_platform);
  return name.length > 0 ? name : DEFAULT_PLATFORM_NAME;
}

/** 章节只展示时间点与标题，不提供点击跳转；时间点格式 mm:ss 或 h:mm:ss */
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
  /** 点击时的跳转方式，便于核对「跳小程序」与「复制链接」两类流量 */
  outbound_kind: 'mini_program' | 'clipboard';
}

/** outbound_click 载荷：episode_id 与 platform 必填（AC4） */
export function buildOutboundClickEvent(episode: Episode, kind: 'mini_program' | 'clipboard'): OutboundClickEvent {
  return {
    event: 'outbound_click',
    episode_id: episode.id,
    platform: platformLabel(episode.play),
    outbound_kind: kind,
  };
}
