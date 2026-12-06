import { isExternalEpisode } from './external-play';
import type { Episode } from './external-play';

export interface MiniPlayerInput {
  current: Episode | null;
  playing: boolean;
}

export interface MiniPlayerView {
  visible: boolean;
  /** 不可见原因，便于断言与排查 */
  reason: 'no_track' | 'external_episode' | null;
}

/** 迷你播放器只承载自有音源；外部托管节目一律不出现 */
export function resolveMiniPlayer(input: MiniPlayerInput): MiniPlayerView {
  if (!input.current) {
    return { visible: false, reason: 'no_track' };
  }
  if (isExternalEpisode(input.current)) {
    return { visible: false, reason: 'external_episode' };
  }
  return { visible: true, reason: null };
}
