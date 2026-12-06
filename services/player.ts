import type { Episode } from '../utils/external-play';

/**
 * 全局播放器单例。外部托管节目没有音源，绝不能进入这里：
 * 一旦进入，底部迷你播放器就会出现（本单明确要求不出现）。
 */

export interface PlayerState {
  current: Episode | null;
  playing: boolean;
}

export type PlayerListener = (state: PlayerState) => void;

export interface PlayerStore {
  getState(): PlayerState;
  play(episode: Episode): PlayerState;
  pause(): PlayerState;
  stop(): PlayerState;
  subscribe(listener: PlayerListener): () => void;
  /** 测试与页面共用的观察口：play 被调用的累计次数 */
  playCallCount(): number;
}

export function createPlayerStore(): PlayerStore {
  let state: PlayerState = { current: null, playing: false };
  let playCalls = 0;
  const listeners: PlayerListener[] = [];

  function emit(): void {
    for (const listener of listeners) listener(state);
  }

  return {
    getState() {
      return state;
    },
    play(episode: Episode) {
      playCalls += 1;
      state = { current: episode, playing: true };
      emit();
      return state;
    },
    pause() {
      state = { current: state.current, playing: false };
      emit();
      return state;
    },
    stop() {
      state = { current: null, playing: false };
      emit();
      return state;
    },
    subscribe(listener: PlayerListener) {
      listeners.push(listener);
      return () => {
        const i = listeners.indexOf(listener);
        if (i >= 0) listeners.splice(i, 1);
      };
    },
    playCallCount() {
      return playCalls;
    },
  };
}

export const playerStore: PlayerStore = createPlayerStore();
