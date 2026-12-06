import { describe, expect, it } from 'vitest';
import { normalizeConfig, resolveReportUrl, withConfigTarget, EMPTY_CONFIG } from '../config/index';
import { EPISODE_WITH_APPID, EPISODE_WITHOUT_URL, DEMO_TARGET_APP_ID } from '../mock/episodes';

/**
 * 统一技术约定「配置与密钥只从环境变量读取」的落地校验：
 * 1. 仓库不含明文 appId / 上报地址，配置只有两个来源（环境变量注入、宿主 ext config）。
 * 2. 配置缺失时行为安全：不跳任何写死的小程序，不发任何请求。
 * 3. 脏配置（形态不合法）一律当未配置，不让脏值进运行期。
 */

describe('配置只从环境变量 / 宿主注入读取', () => {
  it('仓库内生成槽位为空值：默认配置没有 appId，也没有上报地址', () => {
    expect(EMPTY_CONFIG).toEqual({ miniAppId: '', eventEndpoint: '' });
    expect(resolveReportUrl(EMPTY_CONFIG)).toBeNull();
  });

  it('未配置 appId 时不覆盖 fixture 的演示值', () => {
    const play = withConfigTarget(EPISODE_WITH_APPID.play, EMPTY_CONFIG);
    expect(play.target_mini_app_id).toBe(DEMO_TARGET_APP_ID);
    expect(play.target_mini_app_id).toBe('wx0123456789abcdef');
    expect(play).toEqual(EPISODE_WITH_APPID.play);
  });

  it('配置了 appId 时覆盖 fixture 的演示值', () => {
    const injected = 'wx' + 'ab'.repeat(8);
    const play = withConfigTarget(EPISODE_WITH_APPID.play, { miniAppId: injected, eventEndpoint: '' });
    expect(play.target_mini_app_id).toBe(injected);
    // 覆盖只动 appId，不连带改 path 与平台信息
    expect(play.target_path).toBe(EPISODE_WITH_APPID.play.target_path);
    expect(play.external_platform).toBe(EPISODE_WITH_APPID.play.external_platform);
  });

  it('appId 形态不合法时按未配置处理', () => {
    for (const bad of ['', 'wx', 'wx123', 'WX' + '0'.repeat(16) + 'extra', 'not-an-appid']) {
      expect(normalizeConfig({ mini_app_id: bad }).miniAppId).toBe('');
    }
    expect(normalizeConfig({ mini_app_id: 'wx' + '0123456789abcdef' }).miniAppId).toBe('wx0123456789abcdef');
  });

  it('上报地址只接受 https，其余按未配置处理', () => {
    expect(normalizeConfig({ event_endpoint: 'http://api.example.com/e' }).eventEndpoint).toBe('');
    expect(normalizeConfig({ event_endpoint: 'javascript:alert(1)' }).eventEndpoint).toBe('');
    expect(normalizeConfig({ event_endpoint: 'https://a b/e' }).eventEndpoint).toBe('');
    expect(normalizeConfig({ event_endpoint: 'https://api.example.com/e' }).eventEndpoint).toBe('https://api.example.com/e');
  });

  it('配置缺省时 resolveReportUrl 返回 null，调用方不发请求', () => {
    expect(resolveReportUrl(normalizeConfig(null))).toBeNull();
    expect(resolveReportUrl(normalizeConfig({ event_endpoint: 'ftp://x' }))).toBeNull();
    expect(resolveReportUrl(normalizeConfig({ event_endpoint: 'https://api.example.com/e' }))).toBe('https://api.example.com/e');
  });

  it('配置值两端空白被裁掉后再校验', () => {
    expect(normalizeConfig({ mini_app_id: '  wx' + '0'.repeat(16) + '  ' }).miniAppId).toBe('wx' + '0'.repeat(16));
    expect(normalizeConfig({ event_endpoint: '  https://api.example.com/e  ' }).eventEndpoint).toBe('https://api.example.com/e');
  });

  it('无外链节目与配置无关：没配置也不会变成可跳转', () => {
    const play = withConfigTarget(EPISODE_WITHOUT_URL.play, { miniAppId: 'wx' + 'ab'.repeat(8), eventEndpoint: 'https://e.example.com/x' });
    expect(play.external_url).toBeNull();
    expect(play.target_mini_app_id).toBe('wx' + 'ab'.repeat(8));
  });
});