import type { Episode } from '../utils/external-play';
import { applyConfig, EPISODE_LIST, fetchEpisode, resolveEpisode } from './episodes';

/**
 * 接口桩层（本单的「接口先用 mock」）。
 *
 * 页面只经这一层取数：本层只返回 mock/episodes.ts 里的固定 fixture，
 * **不联网、不发 wx.request**。真实接口由「创始人播客栏目」后端工单提供，
 * 届时替换本层实现即可，页面与判定层不需要改动。
 *
 * 契约：
 * - listEpisodes() → GET /api/v1/mini/podcast/episodes
 * - getEpisode(id) → GET /api/v1/mini/podcast/episodes/{id}
 */

/**
 * 取数方式标记：本层只读 fixture，不做任何网络请求。
 * 测试可直接断言该标记，防止将来有人在这里塞进 wx.request。
 */
export const MOCK_TRANSPORT = 'fixture-only';

/** 契约：GET /api/v1/mini/podcast/episodes → { items: Episode[] } */
export function listEpisodes(): Episode[] {
  return EPISODE_LIST.map(applyConfig);
}

/** 契约：GET /api/v1/mini/podcast/episodes/{id} → Episode */
export function getEpisode(id: string): Episode | null {
  const episode = fetchEpisode(id);
  return episode === null ? null : applyConfig(episode);
}

/**
 * 演示入口专用：按 id + scenario 取节目。
 * release 环境忽略 scenario（见 mock/episodes.ts:resolveEpisode）。
 */
export function getEpisodeForDemo(
  id: string,
  scenario: string,
  envVersion: string,
): Episode | null {
  const episode = resolveEpisode(id, scenario, envVersion);
  return episode === null ? null : applyConfig(episode);
}