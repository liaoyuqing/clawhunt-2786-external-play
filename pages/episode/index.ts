import { createEpisodeFlow } from '../../services/episode-flow';
import { playerStore } from '../../services/player';
import { createTracker, OUTBOUND_QUEUE_MAX } from '../../services/tracker';
import { getEpisode, getEpisodeForDemo } from '../../mock/api';
import type { Episode } from '../../utils/external-play';
import {
  CLIPBOARD_TIP,
  HOSTED_NOTICE,
  isExternalEpisode,
  platformLabel,
  resolveOutboundTarget,
  UNAVAILABLE_TIP,
} from '../../utils/external-play';
import { resolveMiniPlayer } from '../../utils/mini-player';
import { loadConfig, resolveReportUrl } from '../../config/index';

/**
 * 上报落地：先把事件写入本地待发队列（离线可重试），再尝试 POST。
 * 队列同时是运行时可观察的回执：开发者工具里可直接核对「1 次点击 = 1 条 outbound_click」。
 */
export const OUTBOUND_QUEUE_KEY = 'outbound_click_queue';

function enqueueOutbound(event: unknown): void {
  const previous = (wx.getStorageSync(OUTBOUND_QUEUE_KEY) as unknown[]) || [];
  const next = previous.concat([event]);
  // 超出上限时丢弃最旧的条目，保留最近 N 条
  while (next.length > OUTBOUND_QUEUE_MAX) {
    next.shift();
  }
  wx.setStorageSync(OUTBOUND_QUEUE_KEY, next);
}

/**
 * 上报地址只从配置来（环境变量注入 / 宿主 ext config）。
 * 未配置时不发任何请求，事件只落本地待发队列 —— 仓库里没有写死的外部地址。
 */
const tracker = createTracker({
  send: (event) => {
    enqueueOutbound(event);
    const url = resolveReportUrl(loadConfig());
    if (url === null) return;
    wx.request({
      url,
      method: 'POST',
      data: event,
      fail: () => undefined,
    });
  },
});

Page({
  data: {
    episode: null as Episode | null,
    chapters: [] as { time: string; title: string }[],
    isExternal: false,
    platformName: '',
    hostedNotice: HOSTED_NOTICE,
    unavailable: false,
    unavailableTip: UNAVAILABLE_TIP,
    durationText: '',
    miniPlayerVisible: false,
  },

  onLoad(query: Record<string, string | undefined>) {
    const scenario = String((query && query.scenario) || '');
    const id = String((query && query.id) || '');
    // 数据只经 mock 层取，不发真实请求；release 环境忽略 scenario 演示参数
    const envVersion = this.currentEnvVersion();
    const episode = getEpisodeForDemo(id, scenario, envVersion) || getEpisode(id);
    if (!episode) {
      wx.showToast({ title: '节目不存在', icon: 'none' });
      return;
    }
    this.renderEpisode(episode);
  },

  /** 当前小程序环境版本；取不到时按 develop 处理（仅影响演示参数是否生效） */
  currentEnvVersion(): string {
    try {
      const info = wx.getAccountInfoSync();
      return String((info && info.miniProgram && info.miniProgram.envVersion) || 'develop');
    } catch (err) {
      return 'develop';
    }
  },

  onShow() {
    const view = resolveMiniPlayer(playerStore.getState());
    this.setData({ miniPlayerVisible: view.visible });
  },

  renderEpisode(episode: Episode) {
    const flow = createEpisodeFlow({
      setClipboard: () => undefined,
      showToast: () => undefined,
      navigateToMiniProgram: () => undefined,
      track: () => undefined,
    });
    const isExternal = isExternalEpisode(episode);
    const target = resolveOutboundTarget(episode.play);
    this.setData({
      episode,
      chapters: episode.chapters.map((chapter) => ({
        time: this.formatTime(chapter.start_seconds),
        title: chapter.title,
      })),
      isExternal,
      platformName: flow.cardPlatform(episode),
      unavailable: isExternal && target.kind === 'unavailable',
      durationText: this.formatTime(episode.duration_seconds),
    });
  },

  formatTime(seconds: number): string {
    const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s));
  },

  handleGoListen() {
    const episode = this.data.episode as Episode | null;
    if (!episode) return;

    const flow = createEpisodeFlow({
      setClipboard: (data: string) => {
        wx.setClipboardData({ data });
      },
      showToast: (options: { title: string; icon: 'none' | 'success' }) => {
        wx.showToast({ title: options.title, icon: options.icon });
      },
      navigateToMiniProgram: (options: { appId: string; path: string }) => {
        wx.navigateToMiniProgram({ appId: options.appId, path: options.path });
      },
      track: (event) => {
        tracker.outboundClick(event);
      },
    });

    flow.handleGoListen(episode);
  },

  handlePlayAudio() {
    const episode = this.data.episode as Episode | null;
    if (!episode || isExternalEpisode(episode)) return;
    playerStore.play(episode);
    const view = resolveMiniPlayer(playerStore.getState());
    this.setData({ miniPlayerVisible: view.visible });
  },
});