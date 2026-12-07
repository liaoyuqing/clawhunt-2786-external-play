# 会员空间 · 外部托管节目（小程序演示）

微信原生 + TypeScript + TDesign。节目页在 `play.type = 'external'` 时隐藏主播放按钮，改出「前往收听」卡片：配置了目标 appId 与 path 时 `wx.navigateToMiniProgram`，否则复制外链并提示「链接已复制，可在浏览器或播客 App 中打开」；`play.external_url` 为空时按工单原文显示禁用的「暂不可收听」——该分支是 `<button ... disabled>`，不绑任何 `bindtap`，点击不产生事件，因此正常用户点不到；每次可点击的「前往收听」上报一条 `outbound_click`，上报入口落在 `goListen` 的成功分支上：`none` 态是禁用按钮、不产生 tap 事件，因此不存在可上报的点击，只有跳转小程序与复制外链两个成功分支各上报一次；AC4 的「每次点击」指可点击的「前往收听」按钮。无外链态是 disabled 控件，平台不派发 tap，不存在可上报的点击；上报只发生在可点击的成功分支。校验一律用规范化后的值，写剪贴板用的仍是下发的原始字符串，因此与下发的 `play.external_url` 逐字相等。主机名按 ASCII 白名单校验，端口必须为 1–65535，非法一律降级为「暂不可收听」。列表页 external 卡片按钮为「去收听」，点击只进节目页，绝不调用全局播放器。章节列表只显示时间点与标题：`chaptersView` 给每项 `clickable: false`，WXML 章节容器不含任何 `bindtap` / `catchtap`，`scripts/check-chapters.mjs` 静态断言 taps=0。

## 目录

| 路径 | 说明 |
| --- | --- |
| `standalone/` | **可独立 npm test 的纯逻辑包**：`src/external-play.ts` 判定与动作、`src/fixtures.ts` 桩数据、`tests/ac.test.ts` 14 条用例，零 wx 依赖 |
| `core/index.ts` | 小程序薄适配层：re-export standalone + `loadConfig` / `loadEpisodes` / `loadEpisode` / `playerStore` / `report` |
| `core/injected.ts` | 构建期注入槽位，由 `npm run config:gen` 从环境变量生成，仓库内恒为空 |
| `pages/episode/` | 节目页：`index.ts` 接线、`index.wxml` 卡片与章节、`index.wxss` |
| `pages/list/` | 列表页：按钮文案与图标来自 `cardAction` |
| `tests/ac.test.ts` | 只做 `import '../standalone/tests/ac.test'`，让根目录 `npm test` 复用同一份用例 |
| `tests/config.test.ts` | 配置来源、上报 fail-closed、本地队列白名单与体积上限的用例：只 stub `wx`，断言不读扩展配置、白名单不满足时零请求 |
| `docs/screenshots/` | 微信开发者工具真实渲染截图 4 张：01 有 appId、02 无 appId、03 无外链、04 列表页 |
| `docs/checks/` | 实测日志：test / selfcheck / ac-states / published-artifact（匿名下载归档后复跑） |

## 运行

```bash
npm ci && npm test     # vitest：23 passed（ac 14 + config 9）
npm run typecheck      # tsc --noEmit：无输出
npm run selfcheck      # vitest + check-chapters，写 docs/checks/selfcheck.log
npm run test:standalone # 只跑 standalone（不依赖仓库其余文件）
```

`standalone/` 可单独拷出：`cd standalone && npm install && npm test` → 14 passed。注意 standalone 未提交 lock 文件，请用 `npm install`（不要用 `npm ci`，缺 lock 会直接报错）；仓库根的 `npm ci` 有根 `package-lock.json`，可正常使用。

## 接口与配置

接口先用 mock：`standalone/src/fixtures.ts` 的 `EPISODES` 是虚构桩数据，共 5 条（`ep_1001` 自有音频、`ep_1003` 有 appId、`ep_1004` 无 appId、`ep_1005` 无外链、`ep_1006` 也是 `type: 'external'` 且 `external_url: null`），不含任何真实密钥。`ep_1006` 与用例「external 但 external_url 为 null」配套：`goListen` 返回 `none`、提示「暂不可收听」、`setClipboard` 零次调用；none 态是禁用控件、不产生点击，因此 `track` 零次调用。

配置只来自**构建期环境变量**：`npm run config:gen`（`scripts/gen-config.mjs`）把 `MINI_APP_ID` / `MINI_EVENT_ENDPOINT` / `MINI_EVENT_ENDPOINT_HOSTS` 写进 `core/injected.ts` 的 `INJ`，代码里不写死。运行期不读 `process.env`，也**不调用 `wx.getExtConfigSync`**（扩展配置整条链路已移除）；注入槽未配置时生成 `{ id: '', url: '', hosts: [] }`，即 appId 与端点都是空串、白名单为空数组，此时一个上报请求都不会发出。用例 `tests/config.test.ts` 用「`getExtConfigSync` 一旦被调用就抛错」的假 `wx` 证明这一点：

| 变量 | 用途 | 缺省行为 |
| --- | --- | --- |
| `MINI_APP_ID` | 跳转目标小程序 appId（须 `wx` + 16 位十六进制） | 不跳转，退化为复制外链 |
| `MINI_EVENT_ENDPOINT` | `outbound_click` 上报地址（须 https、≤512 字节） | 只落本地队列，不发请求 |
| `MINI_EVENT_ENDPOINT_HOSTS` | 上报端点主机白名单（逗号分隔） | 空即不上报任何请求 |

注入链路：环境变量 → `npm run config:gen` → `core/injected.ts` 的 `INJ`（仓库内提交的那份恒为空）。上报是 fail-closed 的：`report()` 先写本地环形队列 `outbound_click_queue`（最多 100 条），随后 `const { url } = loadConfig(); if (!url) return;` —— 端点不是 https 合法 URL、或主机不在白名单内，`loadConfig().url` 就是空串，直接返回、不调 `wx.request`；白名单为空同样一个请求都不发。

本地队列只存白名单字段且有体积上限：事件先经 `sanitizeEvent()` 过滤，只保留 `event` / `episode_id` / `platform` / `kind` 四个字段（未知字段丢弃、非字符串值置空），`platform` 截断到 64 字符；序列化后仍超过 2000 字符的事件整条丢弃（既不落队列也不上报）。因此即使调用方塞进超长字符串或任意附加字段，写进 `wx.setStorageSync` 与发往端点的内容形状都是固定的。

`httpsOk` 只接受小写 `https://` 协议头：`HTTPS://` 这类大写写法与 `//host/x` 这类协议相对 URL 一律 false，不做任何大小写纠正；主机名比较前统一转小写，并拒绝 userinfo、端口越界（>65535）与无 TLD 的主机。

## 说明

页面数据均为虚构测试数据，仅用于功能演示；`miniprogram_npm/` 为开发者工具构建产物，未入库。
