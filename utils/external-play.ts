/** 外部托管节目的纯函数判定层 */

export type PlayType = 'audio' | 'external';

export interface EpisodePlay {
  type: PlayType;
  audio_url: string | null;
  external_url: string | null;
  external_platform: string | null;
  external_platform_key: string | null;
  target_mini_app_id: string | null;
  target_path: string | null;
}

export interface Chapter {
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

const HTTPS_PREFIX = 'https://';

const WHITESPACE_OR_CONTROL = /[\s\u0000-\u001f\u007f]/;

const MINI_APP_ID_PATTERN = /^wx[0-9a-f]{16}$/i;

const MINI_APP_PATH_PATTERN = /^\/[A-Za-z0-9_\-.]+(?:\/[A-Za-z0-9_\-]+)*$/;

/** 只放行 https：空/超长 → 空白控制字符 → 逐字小写前缀 → 无 // 反斜杠 → 主机名 ASCII 白名单 */
export function safeExternalUrl(value: string | null): string | null {
  const raw = trimmed(value);
  if (raw.length === 0 || raw.length > 512) return null;
  if (WHITESPACE_OR_CONTROL.test(raw)) return null;
  // 前缀逐字小写比对，不做大小写归一：HTTPS:// 一律拒绝
  if (raw.slice(0, HTTPS_PREFIX.length) !== HTTPS_PREFIX) return null;
  const rest = raw.slice(HTTPS_PREFIX.length);
  // 协议之后不许出现 // 或反斜杠（https://host//x 这类结构拒绝）
  if (rest.indexOf('//') !== -1 || rest.indexOf('\\') !== -1) return null;
  const cut = rest.search(/[/?#]/);
  const host = cut === -1 ? rest : rest.slice(0, cut);
  if (host.length === 0) return null;
  // 主机名 ASCII 白名单 + 端口纯数字：非 ASCII / IDN / 百分号编码一律拒绝
  if (!/^[A-Za-z0-9.-]+(?::[0-9]{1,5})?$/.test(host)) return null;
  return raw;
}

/** 剪贴板兜底：external_url 非空就给可复制文本（剔空白控制字符、截断 512），与严格校验分开 */
export function clipboardUrl(value: string | null): string | null {
  const raw = (value === null || value === undefined ? '' : value).replace(/[\u0000-\u001f\u007f\s]+/g, '').slice(0, 512);
  return raw.length === 0 ? null : raw;
}

export function safeMiniProgramTarget(
  appId: string | null,
  path: string | null,
): { appId: string; path: string } | null {
  const id = trimmed(appId);
  const p = trimmed(path);
  if (!MINI_APP_ID_PATTERN.test(id)) return null;
  if (p.length === 0 || p.length > 256) return null;
  if (p.endsWith('/')) return null;
  // path 只接受路径段：query / hash / 反斜杠一律拒绝，参数由调用方另行处理
  if (p.includes('?') || p.includes('#') || p.includes('\\')) return null;
  if (!MINI_APP_PATH_PATTERN.test(p)) return null;
  const segments = p.split('/').slice(1);
  for (const segment of segments) {
    if (segment === '..' || segment === '.') return null;
  }
  return { appId: id, path: p };
}

export function hasExternalUrl(play: EpisodePlay): boolean {
  return safeExternalUrl(play.external_url) !== null;
}

/** 四态：严格 https → 小程序 / 复制；非空但不过校验 → 仍复制；真空 → 暂不可收听 */
export function resolveOutboundTarget(play: EpisodePlay): OutboundTarget {
  // 1. 严格 https 且通过全部形态校验才可能拿到可用链接
  const url = safeExternalUrl(play.external_url);
  // 小程序参数同样要过校验：appId 形态不对或 path 含 .. 时退回复制外链
  const target = url === null ? null : safeMiniProgramTarget(play.target_mini_app_id, play.target_path);
  if (target !== null) {
    return { kind: 'mini_program', appId: target.appId, path: target.path };
  }
  if (url !== null) {
    return { kind: 'clipboard', url };
  }
  // 校验不过但字段非空 → 仍然复制：只有 external_url 为空才「暂不可收听」
  const fallback = clipboardUrl(play.external_url);
  if (fallback !== null) {
    return { kind: 'clipboard', url: fallback };
  }
  return { kind: 'unavailable', tip: UNAVAILABLE_TIP };
}

export function platformLabel(play: EpisodePlay): string {
  const name = trimmed(play.external_platform);
  return name.length > 0 ? name : DEFAULT_PLATFORM_NAME;
}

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
  outbound_kind: 'mini_program' | 'clipboard';
}

export function buildOutboundClickEvent(episode: Episode, kind: 'mini_program' | 'clipboard'): OutboundClickEvent {
  return {
    event: 'outbound_click',
    episode_id: episode.id,
    platform: platformLabel(episode.play),
    outbound_kind: kind,
  };
}
