/** 外部托管节目的纯函数判定层：判定、剪贴板内容、跳转参数、上报事件都从这里出，页面只做 wx API 副作用调用。 */

export type PlayType = 'audio' | 'external';

export interface EpisodePlay {
  /** audio=自有音频；external=合作平台托管，本平台不提供音源 */
  type: PlayType;
  audio_url: string | null;
  /** 合作平台收听外链，可空 */
  external_url: string | null;
  /** 托管平台展示名与稳定标识 */
  external_platform: string | null;
  external_platform_key: string | null;
  /** 目标小程序 appId 与 path，可空 */
  target_mini_app_id: string | null;
  target_path: string | null;
}

export interface Chapter {
  /** 起始秒 */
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

/** 外链只放行 https：顺序判定，不用带可选组的正则 */
const HTTPS_PREFIX = 'https://';

/** 空白与控制字符一律拒绝 */
const WHITESPACE_OR_CONTROL = /[\s\u0000-\u001f\u007f]/;

/** appId 必须 wx + 16 位十六进制 */
const MINI_APP_ID_PATTERN = /^wx[0-9a-f]{16}$/i;

/** path 必须 / 开头且不含 .. */
const MINI_APP_PATH_PATTERN = /^\/[A-Za-z0-9_\-.]+(?:\/[A-Za-z0-9_\-]+)*$/;

/** 只放行 https：空/超长 → 空白或控制字符 → 前缀 → 主机名 */
export function safeExternalUrl(value: string | null): string | null {
  const raw = trimmed(value);
  // 1. 空值或超长
  if (raw.length === 0 || raw.length > 512) return null;
  // 2. 含空白或控制字符
  if (WHITESPACE_OR_CONTROL.test(raw)) return null;
  // 3. 必须以 https:// 开头（忽略大小写）
  if (raw.slice(0, HTTPS_PREFIX.length).toLowerCase() !== HTTPS_PREFIX) return null;
  // 4. 切出主机名：到第一个 / ? # 为止
  const rest = raw.slice(HTTPS_PREFIX.length);
  const cut = rest.search(/[/?#]/);
  const host = cut === -1 ? rest : rest.slice(0, cut);
  // 5. 主机名不能为空（切断后天然不含 / ? #）
  if (host.length === 0) return null;
  return raw;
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

/** 外链是否可用 */
export function hasExternalUrl(play: EpisodePlay): boolean {
  return safeExternalUrl(play.external_url) !== null;
}

/** 三分支：无外链 → 小程序 → 复制链接 */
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

/** 托管平台名，空值回落 */
export function platformLabel(play: EpisodePlay): string {
  const name = trimmed(play.external_platform);
  return name.length > 0 ? name : DEFAULT_PLATFORM_NAME;
}

/** 章节时间点，mm:ss 或 h:mm:ss */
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

/** outbound_click 载荷（AC4） */
export function buildOutboundClickEvent(episode: Episode, kind: 'mini_program' | 'clipboard'): OutboundClickEvent {
  return {
    event: 'outbound_click',
    episode_id: episode.id,
    platform: platformLabel(episode.play),
    outbound_kind: kind,
  };
}
