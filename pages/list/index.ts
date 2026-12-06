// pages/list/index.ts：external 卡片按钮「去收听」，点击只进节目页
import { cardAction, handleCardAction, loadEpisodes, playerStore } from '../../core/index';
Page({
  data: { cards: [] as any[] },
  onLoad() { this.setData({ cards: loadEpisodes().map((e) => ({ ...e, action: cardAction(e.play) })) }); },
  tap(ev: WechatMiniprogram.BaseEvent) {
    const ep = loadEpisodes()[Number(ev.currentTarget.dataset.i || 0)];
    if (ep) handleCardAction(ep.id, ep.play, () => playerStore.play(ep), (url) => { wx.navigateTo({ url }); });
  },
});
