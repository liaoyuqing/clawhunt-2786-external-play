import { playerStore } from '../../services/player';
import { resolveMiniPlayer } from '../../utils/mini-player';

/**
 * 迷你播放器。是否出现由 utils/mini-player.ts 的纯函数决定：
 * 当前曲目是 external 时永远不渲染（本单要求外部托管节目迷你播放器不出现）。
 */

const unsubscribers = new WeakMap<object, () => void>();

Component({
  properties: {
    visible: {
      type: Boolean,
      value: false,
    },
  },

  data: {
    title: '',
    playing: false,
    shown: false,
  },

  lifetimes: {
    attached() {
      const off = playerStore.subscribe(() => {
        syncComponent(this);
      });
      unsubscribers.set(this, off);
      syncComponent(this);
    },
    detached() {
      const off = unsubscribers.get(this);
      if (off) {
        off();
        unsubscribers.delete(this);
      }
    },
  },

  methods: {
    handleToggle() {
      const state = playerStore.getState();
      if (!state.current) return;
      if (state.playing) playerStore.pause();
      else playerStore.play(state.current);
      syncComponent(this);
    },
  },
});

interface MiniPlayerLike {
  data: { visible: boolean; shown: boolean; title: string; playing: boolean };
  setData(patch: Record<string, unknown>): void;
}

function syncComponent(target: unknown): void {
  const self = target as MiniPlayerLike;
  const view = resolveMiniPlayer(playerStore.getState());
  const current = playerStore.getState().current;
  self.setData({
    shown: view.visible && self.data.visible,
    title: current ? current.title : '',
    playing: playerStore.getState().playing,
  });
}
