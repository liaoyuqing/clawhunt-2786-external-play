import type { Episode } from '../utils/external-play';
import { isExternalEpisode } from '../utils/external-play';
import type { PlayerStore } from './player';

/**
 * 列表页卡片点击编排（不依赖 wx，便于单测）：
 * 自有音频 → 交给全局播放器；外部托管 → 仅跳节目页，绝不调用 player.play。
 *
 * 安全约束：拼进路由的节目 id 必须先过白名单校验，
 * 否则脏 id 会进入 navigateTo 的 url（可能被下游当成注入点）。
 */

/** 允许进入路由的节目 id 形态：字母数字下划线连字符，1–64 位。 */
export const EPISODE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** 只放行通过白名单校验的节目 id。 */
export function safeEpisodeId(id: string | null): string | null {
  const raw = id === null || id === undefined ? '' : id.trim();
  if (!EPISODE_ID_PATTERN.test(raw)) return null;
  return raw;
}

export interface ListFlowDeps {
  player: Pick<PlayerStore, 'play'>;
  navigateTo(url: string): void;
}

export interface ListClickResult {
  action: 'played' | 'navigated' | 'rejected';
  url: string | null;
}

export function createListFlow(deps: ListFlowDeps) {
  return {
    handleCardAction(episode: Episode): ListClickResult {
      if (isExternalEpisode(episode)) {
        // id 不合法就既不跳转也不进播放器
        const id = safeEpisodeId(episode.id);
        if (id === null) {
          return { action: 'rejected', url: null };
        }
        const url = '/pages/episode/index?id=' + encodeURIComponent(id);
        deps.navigateTo(url);
        return { action: 'navigated', url };
      }
      deps.player.play(episode);
      return { action: 'played', url: null };
    },
  };
}
