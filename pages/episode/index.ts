import { chaptersView, goListen, isExternal, loadEpisode, platformName, playerStore, report, resolveTarget } from '../../core/index';
const api = { setClipboard: (d: string) => wx.setClipboardData({ data: d }), showToast: (t: string) => wx.showToast({ title: t, icon: 'none' }), navToApp: (a: string, p: string) => wx.navigateToMiniProgram({ appId: a, path: p }), track: (e: object) => report(e) };
Page({
  data: { ep: {} as any, isExternal: false, platform: '', unavailable: false, chapters: [] as any[] },
  onLoad(q: Record<string, string>) {
    const ep = loadEpisode(String(q.id || ''));
    if (!ep) return;
    this.setData({ ep, isExternal: isExternal(ep.play), platform: platformName(ep.play), unavailable: isExternal(ep.play) && resolveTarget(ep.play).kind === 'none', chapters: chaptersView(ep) });
  },
  handleGoListen() { goListen(this.data.ep.id, this.data.ep.play, api); },
  handlePlayAudio() { if (!this.data.isExternal) playerStore.play(this.data.ep); },
});
