import { createListFlow } from '../../services/list-flow';
import { playerStore } from '../../services/player';
import { fetchEpisodes } from '../../mock/episodes';
import type { Episode } from '../../utils/external-play';
import { formatDuration, resolveListCardAction, type ListCardView } from '../../utils/list-card';
import { resolveMiniPlayer } from '../../utils/mini-player';

interface ListCard extends ListCardView {
  cover_url: string;
  published_at: string;
}

Page({
  data: {
    cards: [] as ListCard[],
    miniPlayerVisible: false,
  },

  onLoad() {
    this.loadCards();
  },

  onShow() {
    this.syncMiniPlayer();
  },

  loadCards() {
    const episodes: Episode[] = fetchEpisodes();
    const cards: ListCard[] = episodes.map((episode) => {
      const action = resolveListCardAction(episode);
      return {
        id: episode.id,
        title: episode.title,
        summary: episode.summary,
        duration: formatDuration(episode.duration_seconds),
        platform: action.mode === 'go_listen' ? episode.play.external_platform : null,
        action,
        showHostedTag: action.mode === 'go_listen',
        cover_url: episode.cover_url,
        published_at: episode.published_at,
      };
    });
    this.setData({ cards });
  },

  syncMiniPlayer() {
    const view = resolveMiniPlayer(playerStore.getState());
    this.setData({ miniPlayerVisible: view.visible });
  },

  handleCardTap(event: WechatMiniprogram.BaseEvent) {
    const id = String(event.currentTarget.dataset.id || '');
    const episode = fetchEpisodes().filter((item) => item.id === id)[0];
    if (!episode) return;

    const flow = createListFlow({
      player: playerStore,
      navigateTo: (url: string) => {
        wx.navigateTo({ url });
      },
    });

    const result = flow.handleCardAction(episode);
    if (result.action === 'played') {
      this.syncMiniPlayer();
    }
  },
});
