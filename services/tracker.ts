import type { OutboundClickEvent } from '../utils/external-play';

/**
 * 埋点上报。契约：POST /api/v1/mini/events（后端由会员中台工单提供），
 * 本单用内存队列模拟，README 的「接口桩与对接点」写明替换方式。
 *
 * 安全约束（2026-12-06 评审 safety 意见落地）：
 * 1. 内存缓冲有上限（默认 100 条），只保留最近 N 条，绝不无界增长，避免长时间停留导致内存膨胀。
 * 2. 事件对象不整体打印到 console：开发者工具、错误上报 SDK、日志采集都可能看到 console 输出，
 *    默认静默；只有显式传 debug: true（本地取证）才输出摘要，输出内容也只留白名单字段。
 */

export interface TrackerDeps {
  /** 真正落库/发请求的实现；页面传 wx.request，测试传内存数组 */
  send(event: OutboundClickEvent): void;
  /** 内存缓冲上限，只保留最近 N 条；默认 100 */
  maxBuffer?: number;
  /** 是否输出调试摘要；默认 false（生产与普通测试都不打日志） */
  debug?: boolean;
}

export interface Tracker {
  outboundClick(event: OutboundClickEvent): void;
  events(): OutboundClickEvent[];
  /** 累计收到的埋点条数（单调计数，不受缓冲封顶影响） */
  received(): number;
}

/** 默认缓冲上限 */
export const DEFAULT_MAX_BUFFER = 100;

/**
 * 本地待发队列（wx.setStorageSync）上限：只保留最近 N 条。
 * 长时间停留会不断写入 outbound_click，不封顶会无界增长。
 */
export const OUTBOUND_QUEUE_MAX = 100;

export function createTracker(deps: TrackerDeps): Tracker {
  const buffer: OutboundClickEvent[] = [];
  const maxBuffer = deps.maxBuffer && deps.maxBuffer > 0 ? deps.maxBuffer : DEFAULT_MAX_BUFFER;
  const debug = deps.debug === true;
  let received = 0;
  return {
    outboundClick(event: OutboundClickEvent) {
      received += 1;
      buffer.push(event);
      // 缓冲封顶：只保留最近 maxBuffer 条，旧的丢弃，避免无界增长
      while (buffer.length > maxBuffer) {
        buffer.shift();
      }
      if (debug) {
        // 只输出白名单字段，不整体序列化事件对象，避免内部状态外泄
        console.info('[outbound_click] ' + JSON.stringify({
          episode_id: event.episode_id,
          platform: event.platform,
          outbound_kind: event.outbound_kind,
        }));
      }
      deps.send(event);
    },
    events() {
      return buffer.slice();
    },
    received() {
      return received;
    },
  };
}
