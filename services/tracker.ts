import type { OutboundClickEvent } from '../utils/external-play';

/**
 * 埋点上报。契约：POST /api/v1/mini/events（后端由会员中台工单提供），
 * 本单用内存队列模拟，README 的「接口桩与对接点」写明替换方式。
 *
 * 安全约束（2026-12-06 评审 safety 意见落地）：
 * 1. 内存缓冲有上限（默认 100 条），只保留最近 N 条，绝不无界增长，避免长时间停留导致内存膨胀。
 * 2. 事件内容一律不进 console：开发者工具、错误上报 SDK、日志采集都可能读到 console 输出，
 *    默认完全静默；即使显式传 debug: true，也只输出累计条数，不输出 episode_id / platform / outbound_kind
 *    等任何业务字段值。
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
        // 只打计数：连 episode_id / platform 都不输出，
        // 开发者工具、第三方错误上报与日志采集都拿不到任何业务字段值。
        console.info('[outbound_click] queued total=' + received);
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
