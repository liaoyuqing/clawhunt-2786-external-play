import { goListen, isExternal, loadEpisode, platformName, playerStore, report, resolveTarget } from '../../core/index';
const api = { setClipboard: (d: string) => wx.setClipboardData({ data: d }), showToast: (t: string) => wx.showToast({ title: t, icon: 'none' }), navToApp: (a: string, p: string) => wx.navigateToMiniProgram({ appId: a, path: p }), track: (e: object) => report(e) };
Page({
  data: { ep: {} as any, isExternal: false, platform: '', unavailable: false },
  onLoad(q: Record<string, string>) {
    const env = wx.getAccountInfoSync().miniProgram.envVersion || 'develop';
    const ep = loadEpisode(String(q.id || ''), String(q.scenario || ''), env);
    if (!ep) return;
    const x = isExternal(ep.play);
    this.setData({ ep, isExternal: x, platform: platformName(ep.play), unavailable: x && resolveTarget(ep.play).kind === 'none' });
  },
  handleGoListen() { goListen(this.data.ep.id, this.data.ep.play, api); },
  handlePlayAudio() { const e = this.data.ep; if (!isExternal(e.play)) playerStore.play(e); },
});
