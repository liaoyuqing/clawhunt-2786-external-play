// tests/config.test.ts：配置只来自构建期注入槽（环境变量 → core/injected.ts），
// 运行期不读 wx.getExtConfigSync；上报 fail-closed（端点为空或不在白名单就一个请求都不发）。
import { beforeEach, describe, expect, it, vi } from 'vitest';

// 注入槽是构建期产物：这里用同名模块替身，模拟「已注入 / 未注入」两种构建结果
vi.mock('../core/injected', () => ({ INJ: { id: '', url: '', hosts: [] as string[] } }));

import { INJ } from '../core/injected';
import { loadConfig, MAX_PLATFORM, report } from '../core/index';

const ENDPOINT = 'https://ev.example.com/collect', HOST = 'ev.example.com';

// 只 stub wx：请求打桩、存储用 Map、扩展配置一律调用即抛错，任何一次读取都会让用例炸掉
function stubWx() {
  const request = vi.fn();
  const store = new Map<string, unknown>();
  const getExtConfigSync = vi.fn(() => { throw new Error('must not be read'); });
  vi.stubGlobal('wx', {
    request,
    getStorageSync: (k: string) => store.get(k),
    setStorageSync: (k: string, v: unknown) => store.set(k, v),
    getExtConfigSync,
  });
  return { request, store, getExtConfigSync };
}
const queueLen = (store: Map<string, unknown>) => ((store.get('outbound_click_queue') as object[]) || []).length;

beforeEach(() => { INJ.id = ''; INJ.url = ''; INJ.hosts = []; });

describe('配置只来自构建期环境变量', () => {
  it('环境变量全缺：注入槽为空、loadConfig 全空、report 0 次请求且仍落 1 条本地队列', () => {
    const { request, store } = stubWx();
    expect(INJ).toEqual({ id: '', url: '', hosts: [] });
    expect(loadConfig()).toEqual({ id: '', url: '' });
    report({ event: 'outbound_click', episode_id: 'ep_1003' });
    expect(request).toHaveBeenCalledTimes(0);
    expect(queueLen(store)).toBe(1);
  });

  it('配了端点但白名单不含该主机：url 为空串、report 0 次请求', () => {
    INJ.url = ENDPOINT; INJ.hosts = ['other.example.com'];
    const { request, store } = stubWx();
    expect(loadConfig()).toEqual({ id: '', url: '' });
    report({ event: 'outbound_click' });
    expect(request).toHaveBeenCalledTimes(0);
    expect(queueLen(store)).toBe(1);
  });

  it('配了端点但白名单为空：url 为空串、report 0 次请求（白名单不会兜底成非空）', () => {
    INJ.url = ENDPOINT; INJ.hosts = [];
    const { request, store } = stubWx();
    expect(loadConfig()).toEqual({ id: '', url: '' });
    report({ event: 'outbound_click' });
    expect(request).toHaveBeenCalledTimes(0);
    expect(queueLen(store)).toBe(1);
  });

  it('端点与白名单都合法：report 发 1 次 POST 且 URL 正确', () => {
    INJ.url = ENDPOINT; INJ.hosts = [HOST];
    const { request } = stubWx();
    expect(loadConfig()).toEqual({ id: '', url: ENDPOINT });
    report({ event: 'outbound_click', episode_id: 'ep_1003' });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toMatchObject({ url: ENDPOINT, method: 'POST' });
  });

  it('运行期从不读 wx.getExtConfigSync：读取即抛错也不影响 loadConfig / report', () => {
    INJ.url = ENDPOINT; INJ.hosts = [HOST];
    const { request, getExtConfigSync } = stubWx();
    expect(() => loadConfig()).not.toThrow();
    expect(() => report({ event: 'outbound_click' })).not.toThrow();
    expect(getExtConfigSync).toHaveBeenCalledTimes(0);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('仓库内提交的注入槽保持全空（未提交真实配置）', async () => {
    const real = await vi.importActual<{ INJ: { id: string; url: string; hosts: string[] } }>('../core/injected');
    expect(real.INJ).toEqual({ id: '', url: '', hosts: [] });
  });
});

describe('本地队列只存白名单字段且有体积上限', () => {
  it('未知字段被丢弃、platform 截到 64 字符，队列里只剩四个白名单字段', () => {
    const { store } = stubWx();
    report({ event: 'outbound_click', episode_id: 'ep_1003', platform: 'p'.repeat(100), kind: 'clipboard', secret: 'x'.repeat(50), token: 'abc', nested: { a: 1 } });
    const q = (store.get('outbound_click_queue') as Record<string, string>[]) || [];
    expect(q).toHaveLength(1);
    expect(Object.keys(q[0]).sort()).toEqual(['episode_id', 'event', 'kind', 'platform']);
    expect(q[0].platform).toHaveLength(MAX_PLATFORM);
    expect(q[0].episode_id).toBe('ep_1003');
    expect(JSON.stringify(q[0])).not.toContain('secret');
    expect(JSON.stringify(q[0])).not.toContain('token');
  });

  it('非字符串值置空、序列化后超过 2000 字符的事件整条丢弃（不落队列也不上报）', () => {
    INJ.url = ENDPOINT; INJ.hosts = [HOST];
    const { request, store } = stubWx();
    report({ event: 'outbound_click', episode_id: 42, kind: ['clipboard'] });
    expect((store.get('outbound_click_queue') as unknown[])[0]).toEqual({ event: 'outbound_click', episode_id: '', platform: '', kind: '' });
    report({ event: 'outbound_click', episode_id: 'e'.repeat(5000), platform: 'x', kind: 'clipboard' });
    expect((store.get('outbound_click_queue') as unknown[]).length).toBe(1);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('队列最多保留 100 条', () => {
    const { store } = stubWx();
    for (let i = 0; i < 105; i += 1) report({ event: 'outbound_click', episode_id: 'ep_' + i, platform: '声浪播客', kind: 'clipboard' });
    const q = (store.get('outbound_click_queue') as Record<string, string>[]) || [];
    expect(q).toHaveLength(100);
    expect(q[q.length - 1].episode_id).toBe('ep_104');
    expect(q[0].episode_id).toBe('ep_5');
  });
});
