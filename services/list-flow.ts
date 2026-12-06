import type { Episode } from '../utils/external-play';
import { isExternalEpisode } from '../utils/external-play';
import type { PlayerStore } from './player';

/**
 * 列表页卡片点击编排（不依赖 wx，便于单测）：
 * 自有音频 → 交给全局播放器；外部托管 → 仅跳节目页，绝不调用 player.play。
 */

export interface ListFlowDeps {
  player: Pick<PlayerStore, 'play'>;
  navigateTo(url: string): void;
}

export interface ListClickResult {
  action: 'played' | 'navigated';
  url: string | null;
}

export function createListFlow(deps: ListFlowDeps) {
  return {
    handleCardAction(episode: Episode): ListClickResult {
      if (isExternalEpisode(episode)) {
        const url = '/pages/episode/index?id=' + encodeURIComponent(episode.id);
        deps.navigateTo(url);
        return { action: 'navigated', url };
      }
      deps.player.play(episode);
      return { action: 'played', url: null };
    },
  };
}
