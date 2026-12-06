import type { Episode, OutboundClickEvent } from '../utils/external-play';
import {
  buildOutboundClickEvent,
  CLIPBOARD_TIP,
  formatChapterTimestamp,
  isExternalEpisode,
  platformLabel,
  resolveOutboundTarget,
} from '../utils/external-play';

/**
 * 节目页「前往收听」编排（不依赖 wx）：
 * 每次点击都先判定分支 → 执行副作用 → 上报一次 outbound_click。
 */

export interface EpisodeFlowDeps {
  setClipboard(data: string): void;
  showToast(options: { title: string; icon: 'none' | 'success' }): void;
  navigateToMiniProgram(options: { appId: string; path: string }): void;
  track(event: OutboundClickEvent): void;
}

export interface OutboundResult {
  kind: 'mini_program' | 'clipboard' | 'unavailable';
  /** 复制到剪贴板的内容，仅 clipboard 分支有值 */
  clipboard: string | null;
  /** 本次是否上报了 outbound_click */
  tracked: boolean;
}

export interface ChapterView {
  time: string;
  title: string;
  /** 章节不支持点击跳转，恒为 false */
  clickable: false;
}

export function toChapterViews(episode: Episode): ChapterView[] {
  return episode.chapters.map((chapter) => ({
    time: formatChapterTimestamp(chapter.start_seconds),
    title: chapter.title,
    clickable: false as const,
  }));
}

export function createEpisodeFlow(deps: EpisodeFlowDeps) {
  return {
    handleGoListen(episode: Episode): OutboundResult {
      const target = resolveOutboundTarget(episode.play);

      if (target.kind === 'unavailable') {
        deps.showToast({ title: target.tip, icon: 'none' });
        return { kind: 'unavailable', clipboard: null, tracked: false };
      }

      if (target.kind === 'mini_program') {
        deps.navigateToMiniProgram({ appId: target.appId, path: target.path });
        const event = buildOutboundClickEvent(episode, 'mini_program');
        deps.track(event);
        return { kind: 'mini_program', clipboard: null, tracked: true };
      }

      deps.setClipboard(target.url);
      deps.showToast({ title: CLIPBOARD_TIP, icon: 'none' });
      const event = buildOutboundClickEvent(episode, 'clipboard');
      deps.track(event);
      return { kind: 'clipboard', clipboard: target.url, tracked: true };
    },

    /** 节目页顶部：是否渲染主播放按钮（外部托管隐藏） */
    showsPlayButton(episode: Episode): boolean {
      return !isExternalEpisode(episode);
    },

    /** 节目页顶部：是否渲染「前往收听」卡片 */
    showsOutboundCard(episode: Episode): boolean {
      return isExternalEpisode(episode);
    },

    cardPlatform(episode: Episode): string {
      return platformLabel(episode.play);
    },
  };
}
