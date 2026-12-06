import type { Episode } from '../utils/external-play';
import { loadConfig, withConfigTarget } from '../config/index';

/**
 * 接口桩数据。真实接口由「创始人播客栏目」后端工单提供（见 README「接口桩与对接点」），
 * 本单只覆盖 external 的三种形态，全部为虚构内容。
 */

/** 演示用 appId：形态合法即可，不对应任何真实小程序；真实目标由配置注入 */
export const DEMO_TARGET_APP_ID = 'wx0123456789abcdef';

/** 有 appId：配置了目标小程序 appId 与 path，点击跳转目标小程序 */
export const EPISODE_WITH_APPID: Episode = {
  id: 'ep_1003',
  title: '第 12 期 · 把一门生意做成可复用的网络',
  cover_url: '/assets/cover-ep12.png',
  duration_seconds: 3180,
  published_at: '2026-11-20',
  summary: '本期聊会员网络如何从单点服务扩展成可复用的资源连接结构。',
  play: {
    type: 'external',
    audio_url: null,
    external_url: 'https://podcast.example.com/show/member-space/ep-12',
    external_platform: '声浪播客',
    external_platform_key: 'shenglang',
    target_mini_app_id: DEMO_TARGET_APP_ID,
    target_path: '/pages/show/episode',
  },
  chapters: [
    { start_seconds: 0, title: '开场与本期嘉宾' },
    { start_seconds: 425, title: '从场地运营到资源连接' },
    { start_seconds: 1180, title: '会员网络的三个关键节点' },
    { start_seconds: 2405, title: '提问与收尾' },
  ],
};

/** 无 appId：没有目标小程序，点击复制外链 */
export const EPISODE_WITHOUT_APPID: Episode = {
  id: 'ep_1004',
  title: '第 13 期 · 招商业务的节奏感',
  cover_url: '/assets/cover-ep13.png',
  duration_seconds: 2765,
  published_at: '2026-11-27',
  summary: '招商不是广撒网，本期拆解触达、跟进与转化的节奏。',
  play: {
    type: 'external',
    audio_url: null,
    external_url: 'https://podcast.example.com/show/member-space/ep-13',
    external_platform: '云听播客',
    external_platform_key: 'yunting',
    target_mini_app_id: null,
    target_path: null,
  },
  chapters: [
    { start_seconds: 0, title: '开场' },
    { start_seconds: 310, title: '触达的时机与频率' },
    { start_seconds: 1500, title: '把跟进做成清单' },
    { start_seconds: 2280, title: '收尾与下周安排' },
  ],
};

/** 无外链：external 但 external_url 为空，显示「暂不可收听」 */
export const EPISODE_WITHOUT_URL: Episode = {
  id: 'ep_1005',
  title: '第 14 期 · 会员空间的知识库怎么长出来',
  cover_url: '/assets/cover-ep14.png',
  duration_seconds: 2400,
  published_at: '2026-12-04',
  summary: '知识库不是文档堆，本期讲 SOP 与案例怎样沉淀成可检索的资产。',
  play: {
    type: 'external',
    audio_url: null,
    external_url: null,
    external_platform: '声浪播客',
    external_platform_key: 'shenglang',
    target_mini_app_id: DEMO_TARGET_APP_ID,
    target_path: '/pages/show/episode',
  },
  chapters: [
    { start_seconds: 0, title: '开场' },
    { start_seconds: 540, title: 'SOP 的颗粒度' },
    { start_seconds: 1620, title: '案例库的维护成本' },
  ],
};

/** 对照用的自有音频节目：列表页按钮为「播放」，点击进全局播放器 */
export const EPISODE_OWN_AUDIO: Episode = {
  id: 'ep_1001',
  title: '第 10 期 · 客户成功是怎么被定义的',
  cover_url: '/assets/cover-ep10.png',
  duration_seconds: 2520,
  published_at: '2026-11-06',
  summary: '平台自有音频，用于对照外部托管节目的列表页按钮与播放器行为。',
  play: {
    type: 'audio',
    audio_url: 'https://media.example.com/podcast/ep-10.m4a',
    external_url: null,
    external_platform: null,
    external_platform_key: null,
    target_mini_app_id: null,
    target_path: null,
  },
  chapters: [
    { start_seconds: 0, title: '开场' },
    { start_seconds: 600, title: '客户成功的三个指标' },
  ],
};

export const EPISODE_LIST: Episode[] = [
  EPISODE_OWN_AUDIO,
  EPISODE_WITH_APPID,
  EPISODE_WITHOUT_APPID,
  EPISODE_WITHOUT_URL,
];

export type DemoScenario = 'with_appid' | 'without_appid' | 'without_url';

export const DEMO_SCENARIOS: readonly DemoScenario[] = ['with_appid', 'without_appid', 'without_url'];

export function isDemoScenario(value: string | undefined | null): value is DemoScenario {
  if (!value) return false;
  return DEMO_SCENARIOS.indexOf(value as DemoScenario) >= 0;
}

export function episodeForScenario(scenario: DemoScenario): Episode {
  switch (scenario) {
    case 'with_appid':
      return EPISODE_WITH_APPID;
    case 'without_appid':
      return EPISODE_WITHOUT_APPID;
    case 'without_url':
    default:
      return EPISODE_WITHOUT_URL;
  }
}

/** 契约：GET /api/v1/mini/podcast/episodes → { items: Episode[] } */
export function fetchEpisodes(): Episode[] {
  return EPISODE_LIST;
}

/** 契约：GET /api/v1/mini/podcast/episodes/{id} → Episode */
export function fetchEpisode(id: string): Episode | null {
  for (const item of EPISODE_LIST) {
    if (item.id === id) return item;
  }
  return null;
}

/**
 * 取数即套用配置：目标小程序 appId 只从配置来（环境变量注入或宿主 ext config），
 * fixture 里的 DEMO_TARGET_APP_ID 只是形态合法的演示值。没有配置时，
 * external 节目一律退化为复制外链，不会跳到任何写死的目标小程序。
 */
export function applyConfig(episode: Episode): Episode {
  return { ...episode, play: withConfigTarget(episode.play, loadConfig()) };
}

/**
 * 按 id 取节目；scenario 只是演示入口。
 *
 * 安全约束：envVersion === 'release'（正式发布）时**完全忽略 scenario**，
 * 只按 id 返回 fixture，避免演示参数作为隐藏 debug 状态进入生产。
 * 非 release 环境（develop / trial）下 scenario 命中三态之一时才用它覆盖，
 * 供本地取证与联调使用。
 */
export function resolveEpisode(
  id: string,
  scenario: string,
  envVersion: string,
): Episode | null {
  if (envVersion === 'release') {
    return fetchEpisode(id);
  }
  if (isDemoScenario(scenario)) {
    return episodeForScenario(scenario);
  }
  return fetchEpisode(id);
}