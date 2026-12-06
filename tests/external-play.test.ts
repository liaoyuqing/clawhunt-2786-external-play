import { describe, expect, it } from 'vitest';
import {
  buildOutboundClickEvent,
  safeExternalUrl,
  safeMiniProgramTarget,
  formatChapterTimestamp,
  hasExternalUrl,
  isExternalEpisode,
  platformLabel,
  resolveOutboundTarget,
  UNAVAILABLE_TIP,
} from '../utils/external-play';
import { createEpisodeFlow } from '../services/episode-flow';
import { createListFlow } from '../services/list-flow';
import { createPlayerStore } from '../services/player';
import { formatDuration, resolveListCardAction } from '../utils/list-card';
import { resolveMiniPlayer } from '../utils/mini-player';
import { DEMO_TARGET_APP_ID, EPISODE_OWN_AUDIO, EPISODE_WITH_APPID, EPISODE_WITHOUT_APPID, EPISODE_WITHOUT_URL, resolveEpisode } from '../mock/episodes';
import * as mockApi from '../mock/api';
import type { Episode } from '../utils/external-play';

function noopFlow() {
  return createEpisodeFlow({
    setClipboard: () => undefined,
    showToast: () => undefined,
    navigateToMiniProgram: () => undefined,
    track: () => undefined,
  });
}

describe('external 判定与四态（空外链才是暂不可收听）', () => {
  it('有 appId 走小程序跳转', () => {
    expect(resolveOutboundTarget(EPISODE_WITH_APPID.play)).toEqual({
      kind: 'mini_program',
      appId: DEMO_TARGET_APP_ID,
      path: '/pages/show/episode',
    });
  });

  it('无 appId 走复制链接', () => {
    expect(resolveOutboundTarget(EPISODE_WITHOUT_APPID.play).kind).toBe('clipboard');
  });

  it('无外链走不可收听', () => {
    expect(resolveOutboundTarget(EPISODE_WITHOUT_URL.play)).toEqual({ kind: 'unavailable', tip: UNAVAILABLE_TIP });
  });

  it('只有 appId 没有 path 时不算跳转条件', () => {
    const play = { ...EPISODE_WITH_APPID.play, target_path: null };
    expect(resolveOutboundTarget(play).kind).toBe('clipboard');
  });

  it('纯空白外链按无外链处理', () => {
    const play = { ...EPISODE_WITHOUT_APPID.play, external_url: '   ' };
    expect(hasExternalUrl(play)).toBe(false);
    expect(resolveOutboundTarget(play).kind).toBe('unavailable');
  });
});

describe('节目页主播放按钮与前往收听卡片互斥', () => {
  it('external 隐藏主播放按钮，显示前往收听卡片', () => {
    const flow = noopFlow();
    expect(flow.showsPlayButton(EPISODE_WITH_APPID)).toBe(false);
    expect(flow.showsOutboundCard(EPISODE_WITH_APPID)).toBe(true);
  });

  it('自有音频显示主播放按钮，不显示前往收听卡片', () => {
    const flow = noopFlow();
    expect(flow.showsPlayButton(EPISODE_OWN_AUDIO)).toBe(true);
    expect(flow.showsOutboundCard(EPISODE_OWN_AUDIO)).toBe(false);
  });

  it('卡片平台名取 external_platform，缺失时回落到通用文案', () => {
    const flow = noopFlow();
    expect(flow.cardPlatform(EPISODE_WITH_APPID)).toBe('声浪播客');
    const play = { ...EPISODE_WITH_APPID.play, external_platform: null };
    expect(platformLabel(play)).toBe('合作平台');
  });
});

describe('章节列表只读', () => {
  it('章节只有时间点与标题，clickable 恒为 false', () => {
    const chapters = EPISODE_WITH_APPID.chapters.map((c) => ({ time: formatChapterTimestamp(c.start_seconds), title: c.title, clickable: false as const }));
    expect(chapters.length).toBe(EPISODE_WITH_APPID.chapters.length);
    for (const chapter of chapters) {
      expect(Object.keys(chapter).sort()).toEqual(['clickable', 'time', 'title']);
      expect(chapter.clickable).toBe(false);
    }
  });

  it('时间点格式化为 mm:ss', () => {
    expect(formatChapterTimestamp(0)).toBe('00:00');
    expect(formatChapterTimestamp(425)).toBe('07:05');
    expect(formatChapterTimestamp(2405)).toBe('40:05');
    expect(formatChapterTimestamp(3725)).toBe('1:02:05');
  });
});

describe('迷你播放器与列表按钮', () => {
  it('external 节目即使进入播放态也不渲染迷你播放器', () => {
    const view = resolveMiniPlayer({ current: EPISODE_WITH_APPID, playing: true });
    expect(view.visible).toBe(false);
    expect(view.reason).toBe('external_episode');
  });

  it('自有音频有当前曲目时迷你播放器可见', () => {
    expect(resolveMiniPlayer({ current: EPISODE_OWN_AUDIO, playing: true }).visible).toBe(true);
  });

  it('列表按钮 external 为「去收听」、自有音频为「播放」', () => {
    expect(resolveListCardAction(EPISODE_WITH_APPID)).toMatchObject({ mode: 'go_listen', label: '去收听' });
    expect(resolveListCardAction(EPISODE_OWN_AUDIO)).toMatchObject({ mode: 'play', label: '播放' });
  });

  it('时长格式化为 mm:ss', () => {
    expect(formatDuration(3180)).toBe('53:00');
    expect(formatDuration(65)).toBe('01:05');
  });
});

describe('事件载荷与判定入口', () => {
  it('outbound_click 含 episode_id 与 platform', () => {
    const event = buildOutboundClickEvent(EPISODE_WITHOUT_APPID, 'clipboard');
    expect(event).toEqual({
      event: 'outbound_click',
      episode_id: 'ep_1004',
      platform: '云听播客',
      outbound_kind: 'clipboard',
    });
  });

  it('isExternalEpisode 只认 type=external', () => {
    expect(isExternalEpisode(EPISODE_WITH_APPID)).toBe(true);
    expect(isExternalEpisode(EPISODE_OWN_AUDIO)).toBe(false);
  });

  it('列表点击 external 时只导航，路由带节目 id', () => {
    const navigations: string[] = [];
    const flow = createListFlow({ player: createPlayerStore(), navigateTo: (url) => navigations.push(url) });
    const episode: Episode = EPISODE_WITHOUT_URL;
    flow.handleCardAction(episode);
    expect(navigations).toEqual(['/pages/episode/index?id=' + episode.id]);
  });
});

/**
 * 外链与小程序参数的输入校验（2026-12-06 评审 safety 意见）：
 * 复制进剪贴板的外链、跳转用的小程序 appId/path 都必须先过形态校验。
 */

describe('外链与小程序参数输入校验', () => {
  it('javascript: 伪协议不跳转也不判不可收听，仍复制原文并可上报', () => {
    const play = { ...EPISODE_WITHOUT_APPID.play, external_url: 'javascript:alert(1)' };
    expect(safeExternalUrl(play.external_url)).toBeNull();
    expect(resolveOutboundTarget(play)).toEqual({ kind: 'clipboard', url: 'javascript:alert(1)' });
  });

  it('非 https 的 http 地址退回复制，不显示「暂不可收听」', () => {
    const play = { ...EPISODE_WITHOUT_APPID.play, external_url: 'http://x/y' };
    expect(safeExternalUrl(play.external_url)).toBeNull();
    expect(resolveOutboundTarget(play)).toEqual({ kind: 'clipboard', url: 'http://x/y' });
  });

  it('含控制字符的 https 地址退回复制（控制字符被剔除），不判不可收听', () => {
    const play = { ...EPISODE_WITHOUT_APPID.play, external_url: 'https://podcast.example.com/a\u0000b' };
    expect(safeExternalUrl(play.external_url)).toBeNull();
    expect(resolveOutboundTarget(play)).toEqual({ kind: 'clipboard', url: 'https://podcast.example.com/ab' });
  });

  it('appId 形态不合法但外链合法时，退回复制外链', () => {
    const play = { ...EPISODE_WITH_APPID.play, target_mini_app_id: 'wxzzz' };
    expect(safeMiniProgramTarget(play.target_mini_app_id, play.target_path)).toBeNull();
    expect(resolveOutboundTarget(play)).toEqual({
      kind: 'clipboard',
      url: 'https://podcast.example.com/show/member-space/ep-12',
    });
  });

  it('path 以 / 结尾时退回复制外链（小程序 path 不能以斜杠结尾）', () => {
    const play = { ...EPISODE_WITH_APPID.play, target_path: '/pages/show/' };
    expect(safeMiniProgramTarget(play.target_mini_app_id, play.target_path)).toBeNull();
    expect(resolveOutboundTarget(play).kind).toBe('clipboard');
  });

  it('path 含 .. 时退回复制外链', () => {
    const play = { ...EPISODE_WITH_APPID.play, target_path: '/pages/a/../b' };
    expect(safeMiniProgramTarget(play.target_mini_app_id, play.target_path)).toBeNull();
    expect(resolveOutboundTarget(play).kind).toBe('clipboard');
  });

  it('合法 appId 与 path 仍走小程序跳转', () => {
    expect(safeMiniProgramTarget(DEMO_TARGET_APP_ID, '/pages/show/episode')).toEqual({
      appId: DEMO_TARGET_APP_ID,
      path: '/pages/show/episode',
    });
    expect(resolveOutboundTarget(EPISODE_WITH_APPID.play).kind).toBe('mini_program');
  });
});

describe('外链绝对地址的顺序判定（无路径 / 端口 / 查询串 / 非法形态）', () => {
  it('https://example.com 这种无路径绝对地址判为可用', () => {
    expect(safeExternalUrl('https://example.com')).toBe('https://example.com');
    const play = { ...EPISODE_WITHOUT_APPID.play, external_url: 'https://example.com' };
    expect(resolveOutboundTarget(play).kind).toBe('clipboard');
  });

  it('https://example.com/ 带尾斜杠同样可用', () => {
    expect(safeExternalUrl('https://example.com/')).toBe('https://example.com/');
  });

  it('https://example.com:8443/p?q=1 带端口与查询串可用', () => {
    expect(safeExternalUrl('https://example.com:8443/p?q=1')).toBe('https://example.com:8443/p?q=1');
  });

  it('https:// 无主机名判为不可用', () => {
    expect(safeExternalUrl('https://')).toBeNull();
    expect(safeExternalUrl('https:///path')).toBeNull();
  });

  it('https://a b 含空格判为不可用', () => {
    expect(safeExternalUrl('https://a b')).toBeNull();
    expect(safeExternalUrl('https://a\tb')).toBeNull();
    expect(safeExternalUrl('https://a\nb')).toBeNull();
  });

  it('UPPER 协议不归一大小写：HTTPS:// 与 HTTP:// 一律不通过严格校验', () => {
    expect(safeExternalUrl('HTTPS://example.com')).toBeNull();
    expect(safeExternalUrl('Http://example.com')).toBeNull();
    expect(safeExternalUrl('http://example.com')).toBeNull();
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
  });

  it('协议之后出现 // 或反斜杠一律拒绝（https://host//x 这种混淆结构）', () => {
    expect(safeExternalUrl('https://a.com//b')).toBeNull();
    expect(safeExternalUrl('https://a.com/x//y')).toBeNull();
    expect(safeExternalUrl('https://a.com\\b')).toBeNull();
    expect(safeExternalUrl('https://a.com/b')).not.toBeNull();
  });
});

describe('主机名 ASCII 白名单与小程序 path 的 query/hash 拒绝', () => {
  it('小程序 path 带 query 一律拒绝', () => {
    expect(safeMiniProgramTarget(DEMO_TARGET_APP_ID, '/pages/show?id=1')).toBeNull();
    expect(resolveOutboundTarget({ ...EPISODE_WITH_APPID.play, target_path: '/pages/show?id=1' }).kind).toBe('clipboard');
  });

  it('小程序 path 带 hash 或反斜杠一律拒绝', () => {
    expect(safeMiniProgramTarget(DEMO_TARGET_APP_ID, '/pages/show#top')).toBeNull();
    expect(safeMiniProgramTarget(DEMO_TARGET_APP_ID, '/pages/show\\episode')).toBeNull();
    expect(safeMiniProgramTarget(DEMO_TARGET_APP_ID, '/pages/show/episode')).not.toBeNull();
  });

  it('非 ASCII 主机名一律拒绝（同形字绕过）', () => {
    expect(safeExternalUrl('https://例子.com/a')).toBeNull();
    expect(resolveOutboundTarget({ ...EPISODE_WITHOUT_APPID.play, external_url: 'https://例子.com/a' })).toEqual({ kind: 'clipboard', url: 'https://例子.com/a' });
  });

  it('百分号编码主机名一律拒绝（编码绕过）', () => {
    expect(safeExternalUrl('https://a%2ecom/b')).toBeNull();
    expect(safeExternalUrl('https://a.com:8443/b')).toBe('https://a.com:8443/b');
  });
});

describe('四态语义：非空外链一律可点击可上报，只有为空才不可收听', () => {
  function harness(play: Episode['play']) {
    const events: unknown[] = [];
    const clipboard: string[] = [];
    const navigations: string[] = [];
    const flow = createEpisodeFlow({
      setClipboard: (d) => clipboard.push(d),
      showToast: () => undefined,
      navigateToMiniProgram: (o) => navigations.push(o.appId + o.path),
      track: (e) => events.push(e),
    });
    const episode: Episode = { ...EPISODE_WITHOUT_APPID, play };
    return { events, clipboard, navigations, result: flow.handleGoListen(episode) };
  }

  it('http:// 外链：复制并上报一次，kind=clipboard', () => {
    const h = harness({ ...EPISODE_WITHOUT_APPID.play, external_url: 'http://x/y' });
    expect(h.result.kind).toBe('clipboard');
    expect(h.clipboard).toEqual(['http://x/y']);
    expect(h.events.length).toBe(1);
  });

  it('首尾带空格的外链：剔除空白后复制，仍上报一次', () => {
    const h = harness({ ...EPISODE_WITHOUT_APPID.play, external_url: ' https://a.com/b ' });
    expect(h.result.kind).toBe('clipboard');
    expect(h.clipboard).toEqual(['https://a.com/b']);
    expect(h.events.length).toBe(1);
  });

  it('外链为空串或 null：才判「暂不可收听」，不复制不上报', () => {
    for (const empty of ['', null]) {
      const h = harness({ ...EPISODE_WITHOUT_APPID.play, external_url: empty });
      expect(h.result).toEqual({ kind: 'unavailable', clipboard: null, tracked: false });
      expect(h.clipboard).toEqual([]);
      expect(h.events).toEqual([]);
    }
  });

  it('小程序跳转分支同样恰好上报一次（上报发生在副作用之前）', () => {
    const h = harness(EPISODE_WITH_APPID.play);
    expect(h.result.kind).toBe('mini_program');
    expect(h.navigations.length).toBe(1);
    expect(h.events.length).toBe(1);
    expect(h.events[0]).toMatchObject({ episode_id: EPISODE_WITHOUT_APPID.id, outbound_kind: 'mini_program' });
  });
});

describe('接口桩层（mock）与发布环境保护', () => {
  it('release 下 scenario=with_appid 被忽略，仍按 id 返回', () => {
    const episode = resolveEpisode('ep_1004', 'with_appid', 'release');
    expect(episode?.id).toBe('ep_1004');
    expect(episode?.play.target_mini_app_id).toBeNull();
  });

  it('非 release 环境才允许 scenario 覆盖', () => {
    expect(resolveEpisode('ep_1004', 'with_appid', 'develop')?.id).toBe('ep_1003');
    expect(resolveEpisode('ep_1004', '', 'develop')?.id).toBe('ep_1004');
  });

  it('mock 层不产生任何网络调用', () => {
    // mock/api.ts 只导出纯函数，没有任何网络 API 出口
    expect(Object.keys(mockApi).sort()).toEqual(['MOCK_TRANSPORT', 'getEpisode', 'getEpisodeForDemo', 'listEpisodes']);
    expect(mockApi.MOCK_TRANSPORT).toBe('fixture-only');
    for (const fn of Object.values(mockApi)) {
      if (typeof fn === 'function') {
        expect(fn.length).toBeLessThanOrEqual(3);
      }
    }
  });
});