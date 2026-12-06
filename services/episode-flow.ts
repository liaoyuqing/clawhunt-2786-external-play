import type { Episode, OutboundClickEvent } from '../utils/external-play';
import {
  buildOutboundClickEvent,
  CLIPBOARD_TIP,
  isExternalEpisode,
  platformLabel,
  resolveOutboundTarget,
} from '../utils/external-play';

/** 「前往收听」编排（不依赖 wx）：判定 → 副作用 → 上报一次 outbound_click */

export interface EpisodeFlowDeps {
  setClipboard(data: string): void;
  showToast(options: { title: string; icon: 'none' | 'success' }): void;
  navigateToMiniProgram(options: { appId: string; path: string }): void;
  track(event: OutboundClickEvent): void;
}

export interface OutboundResult {
  kind: 'mini_program' | 'clipboard' | 'unavailable';
  /** 仅 clipboard 分支有值 */
  clipboard: string | null;
  /** 本次是否已上报 */
  tracked: boolean;
}

export function createEpisodeFlow(deps: EpisodeFlowDeps) {
  return {
    handleGoListen(episode: Episode): OutboundResult {
      const target = resolveOutboundTarget(episode.play);
      if (target.kind === 'unavailable') {
        // 空外链：按钮是禁用态，点击不会进到这里；进来也只看提示，不产生任何网络动作
        deps.showToast({ title: target.tip, icon: 'none' });
        return { kind: 'unavailable', clipboard: null, tracked: false };
      }

      // AC4：上报在分支之前、代码里只有这一处，两个可用分支都必然上报恰好一次
      const kind = target.kind;
      deps.track(buildOutboundClickEvent(episode, kind));

      if (kind === 'mini_program') {
        deps.navigateToMiniProgram({ appId: target.appId, path: target.path });
        return { kind: 'mini_program', clipboard: null, tracked: true };
      }
      deps.setClipboard(target.url);
      deps.showToast({ title: CLIPBOARD_TIP, icon: 'none' });
      return { kind: 'clipboard', clipboard: target.url, tracked: true };
    },

    /** 外部托管隐藏主播放按钮 */
    showsPlayButton(episode: Episode): boolean {
      return !isExternalEpisode(episode);
    },

    /** 是否渲染「前往收听」卡片 */
    showsOutboundCard(episode: Episode): boolean {
      return isExternalEpisode(episode);
    },

    cardPlatform(episode: Episode): string {
      return platformLabel(episode.play);
    },
  };
}