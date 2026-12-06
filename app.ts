import { playerStore } from './services/player';

App({
  globalData: {
    player: playerStore,
  },
  onLaunch() {
    // 全局播放器由 services/player.ts 暴露单例；外部托管节目不得进入该单例。
  },
});
