import { cardAction, handleCardAction, loadEpisodes, playerStore } from '../../core/index';
Page({
  data: { cards: [] as any[] },
  onLoad() { this.setData({ cards: loadEpisodes().map((e) => ({ ...e, action: cardAction(e.play) })) }); },
  tap(ev: WechatMiniprogram.BaseEvent) {
    const i = Number(ev.currentTarget.dataset.i), eps = loadEpisodes();
    const ep = Number.isInteger(i) && i >= 0 && i < eps.length ? eps[i] : undefined;
    if (ep) handleCardAction(ep.id, ep.play, () => playerStore.play(ep), (url) => { wx.navigateTo({ url }); });
  },
});
