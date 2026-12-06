import { beforeEach, describe, expect, it } from 'vitest';
import { createListFlow, safeEpisodeId } from '../services/list-flow';
import { createPlayerStore, type PlayerStore } from '../services/player';
import { EPISODE_OWN_AUDIO, EPISODE_WITH_APPID, EPISODE_WITHOUT_APPID, EPISODE_WITHOUT_URL } from '../mock/episodes';
import type { Episode } from '../utils/external-play';

/**
 * AC3：external 节目在列表页点击不会调用全局播放器的 play。
 * 播放器用真实 createPlayerStore()（不是 mock 桩），断言 play 的调用计数为 0。
 */

interface Harness {
  player: PlayerStore;
  navigations: string[];
  flow: ReturnType<typeof createListFlow>;
}

function harness(): Harness {
  const player = createPlayerStore();
  const navigations: string[] = [];
  const flow = createListFlow({
    player,
    navigateTo: (url: string) => navigations.push(url),
  });
  return { player, navigations, flow };
}

const EXTERNAL_EPISODES: Episode[] = [EPISODE_WITH_APPID, EPISODE_WITHOUT_APPID, EPISODE_WITHOUT_URL];

describe('AC3 外部托管节目在列表页点击不调用 player.play', () => {
  let h: Harness;

  beforeEach(() => {
    h = harness();
  });

  it('三种 external 节目点击后 play 调用次数都是 0', () => {
    for (const episode of EXTERNAL_EPISODES) {
      h.flow.handleCardAction(episode);
    }
    expect(h.player.playCallCount()).toBe(0);
    expect(h.player.getState().current).toBeNull();
    expect(h.player.getState().playing).toBe(false);
  });

  it('点击 external 卡片只跳节目页，不改变播放器状态', () => {
    const result = h.flow.handleCardAction(EPISODE_WITH_APPID);
    expect(result.action).toBe('navigated');
    expect(result.url).toBe('/pages/episode/index?id=ep_1003');
    expect(h.navigations).toEqual(['/pages/episode/index?id=ep_1003']);
    expect(h.player.playCallCount()).toBe(0);
  });

  it('无外链的 external 节目同样不进播放器', () => {
    h.flow.handleCardAction(EPISODE_WITHOUT_URL);
    expect(h.player.playCallCount()).toBe(0);
    expect(h.player.getState().current).toBeNull();
  });

  it('反向对照：自有音频节目点击会调用 player.play（证明断言有区分力）', () => {
    h.flow.handleCardAction(EPISODE_OWN_AUDIO);
    expect(h.player.playCallCount()).toBe(1);
    expect(h.player.getState().current).toBe(EPISODE_OWN_AUDIO);
    expect(h.navigations).toEqual([]);
  });

  it('非法节目 id 既不跳转也不进播放器（路由注入防护）', () => {
    const dirty: Episode = { ...EPISODE_WITH_APPID, id: '../../evil?x=1' };
    expect(safeEpisodeId(dirty.id)).toBeNull();
    const result = h.flow.handleCardAction(dirty);
    expect(result.action).toBe('rejected');
    expect(result.url).toBeNull();
    expect(h.navigations).toEqual([]);
    expect(h.player.playCallCount()).toBe(0);
  });

  it('先点自有音频再点 external，计数只增加 1 次', () => {
    h.flow.handleCardAction(EPISODE_OWN_AUDIO);
    h.flow.handleCardAction(EPISODE_WITHOUT_APPID);
    h.flow.handleCardAction(EPISODE_WITH_APPID);
    expect(h.player.playCallCount()).toBe(1);
    expect(h.player.getState().current).toBe(EPISODE_OWN_AUDIO);
  });
});
