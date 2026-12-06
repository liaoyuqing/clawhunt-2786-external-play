import type { Episode } from '../utils/external-play';
import { isExternalEpisode } from '../utils/external-play';
import type { PlayerStore } from './player';

export const EPISODE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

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
