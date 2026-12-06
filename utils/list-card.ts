import type { Episode } from './external-play';
import { isExternalEpisode } from './external-play';

export type ListCardActionMode = 'play' | 'go_listen';

export interface ListCardAction {
  mode: ListCardActionMode;
  /** 卡片右侧按钮文案 */
  label: string;
  /** 图标名，页面映射到具体组件 */
  icon: 'play' | 'listen';
}

/** 列表卡片按钮：自有音频是「播放」，外部托管换成「去收听」。 */
export function resolveListCardAction(episode: Episode): ListCardAction {
  if (isExternalEpisode(episode)) {
    return { mode: 'go_listen', label: '去收听', icon: 'listen' };
  }
  return { mode: 'play', label: '播放', icon: 'play' };
}

export interface ListCardView {
  id: string;
  title: string;
  summary: string;
  /** mm:ss */
  duration: string;
  platform: string | null;
  action: ListCardAction;
  /** 是否显示「外部托管」标签 */
  showHostedTag: boolean;
}

export function formatDuration(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s));
}
