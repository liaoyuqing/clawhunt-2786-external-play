/**
 * 配置层：仓库里**唯一**读取配置的入口，本身不含任何配置值。
 *
 * 工单统一技术约定「配置与密钥只从环境变量读取」在小程序侧的落地：
 * 1. 构建期：`npm run config:gen`（scripts/gen-config.mjs）从环境变量
 *    MINI_APP_ID / MINI_EVENT_ENDPOINT 生成 `config/generated.ts`；
 *    仓库里这一份只有空值，注入后的内容不提交。
 * 2. 运行期：第三方平台托管时读宿主 ext config（mini_app_id / event_endpoint）。
 * 3. 两者都没有 → 空配置：不发任何请求，跳转退化为复制外链。
 *
 * 页面与 service 只调 `loadConfig()`，不读 process.env、不写死任何地址或 appId。
 */

import { MINI_APP_ID, MINI_EVENT_ENDPOINT } from './generated';
import type { EpisodePlay } from '../utils/external-play';

export interface AppConfig {
  /** 目标小程序 appId，未配置为空串 */
  miniAppId: string;
  /** outbound_click 上报地址，未配置为空串（空则不发请求，只落本地队列） */
  eventEndpoint: string;
}

export const EMPTY_CONFIG: AppConfig = { miniAppId: '', eventEndpoint: '' };

const MINI_APP_ID_PATTERN = /^wx[0-9a-f]{16}$/i;
const HTTPS_PREFIX = 'https://';
const WHITESPACE_OR_CONTROL = /[\s\u0000-\u001f\u007f]/;

type Raw = Record<string, unknown> | null | undefined;

function pickString(source: Raw, key: string): string {
  if (!source) return '';
  const value = source[key];
  return typeof value === 'string' ? value.trim() : '';
}

/** 宿主注入（第三方平台 ext config）；取不到或抛错都回落 null */
function readExtConfig(): Raw {
  try {
    if (typeof wx === 'undefined' || typeof wx.getExtConfigSync !== 'function') return null;
    const ext = wx.getExtConfigSync();
    return ext && typeof ext === 'object' ? (ext as Record<string, unknown>) : null;
  } catch (err) {
    return null;
  }
}

/** 规范配置：形态不合法的值一律当未配置，绝不让脏值进运行期 */
export function normalizeConfig(raw: Raw): AppConfig {
  const appId = pickString(raw, 'mini_app_id');
  const endpoint = pickString(raw, 'event_endpoint');
  const safeAppId = MINI_APP_ID_PATTERN.test(appId) ? appId : '';
  const endpointOk =
    endpoint.length > 0 &&
    endpoint.length <= 512 &&
    !WHITESPACE_OR_CONTROL.test(endpoint) &&
    endpoint.slice(0, HTTPS_PREFIX.length).toLowerCase() === HTTPS_PREFIX;
  return { miniAppId: safeAppId, eventEndpoint: endpointOk ? endpoint : '' };
}

/**
 * 配置优先级落到播放参数上：配置里有合法 appId 时覆盖 fixture 里的演示值，
 * 没有配置就沿用 fixture —— 没有配置的运行环境绝不会跳到某个写死的目标小程序。
 */
export function withConfigTarget(play: EpisodePlay, config: AppConfig): EpisodePlay {
  if (config.miniAppId.length === 0) return play;
  return { ...play, target_mini_app_id: config.miniAppId };
}

/** 上报地址：未配置返回 null（调用方不发请求，只落本地队列） */
export function resolveReportUrl(config: AppConfig): string | null {
  return config.eventEndpoint.length > 0 ? config.eventEndpoint : null;
}

/** 读取顺序：宿主 ext config 优先，其次构建期注入 */
export function loadConfig(): AppConfig {
  const ext = readExtConfig();
  return normalizeConfig({
    mini_app_id: pickString(ext, 'mini_app_id') || MINI_APP_ID,
    event_endpoint: pickString(ext, 'event_endpoint') || MINI_EVENT_ENDPOINT,
  });
}