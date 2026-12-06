import type { OutboundClickEvent } from '../utils/external-play';

/**
 * 埋点上报。契约：POST /api/v1/mini/events（后端由会员中台工单提供），
 * 本单用内存队列模拟，README 的「接口桩与对接点」写明替换方式。
 */

export interface TrackerDeps {
  /** 真正落库/发请求的实现；页面传 wx.request，测试传内存数组 */
  send(event: OutboundClickEvent): void;
}

export interface Tracker {
  outboundClick(event: OutboundClickEvent): void;
  events(): OutboundClickEvent[];
}

export function createTracker(deps: TrackerDeps): Tracker {
  const buffer: OutboundClickEvent[] = [];
  return {
    outboundClick(event: OutboundClickEvent) {
      buffer.push(event);
      // 运行时可观察的埋点回执：开发者工具 console 里可直接核对 1 次点击 = 1 条事件
      console.info('[outbound_click] ' + JSON.stringify(event));
      deps.send(event);
    },
    events() {
      return buffer.slice();
    },
  };
}