# clawhunt-2786-external-play

会员空间平台 · 创始人播客栏目：**外部托管节目**在小程序里的收听与跳转展示。

微信原生小程序 + TypeScript + TDesign 小程序组件。本单处理 `play.type === "external"` 的三种形态：
有目标小程序 appId、无 appId、无外链。

## 问题与方案

外部托管节目（合作平台托管音源）在本平台上没有音源，一旦进入全局播放器就会出现底部迷你播放器、
却播不出声音。所以这类节目走一条独立的展示与跳转链路：

| 位置 | 自有音频（`type: "audio"`） | 外部托管（`type: "external"`） |
| --- | --- | --- |
| 节目页主按钮 | 「播放本期」蓝色实心按钮 → `playerStore.play` | 隐藏主播放按钮，改「前往收听」卡片 |
| 节目页卡片 | 无 | 显示托管平台名 + 「本节目由合作平台提供收听」 |
| 卡片点击 | — | 有 appId+path → `wx.navigateToMiniProgram`；否则 `wx.setClipboardData(external_url)` + 提示 |
| 章节列表 | 时间点 + 标题 | 同样只有时间点 + 标题，不提供点击跳转 |
| 列表页卡片按钮 | 播放图标 + 「播放」→ 进播放器 | 收听图标 + 「去收听」→ 只跳节目页 |
| 迷你播放器 | 有当前曲目时出现 | 永不出现 |

`external_url` **为空**时卡片按钮换成禁用态「暂不可收听」，不跳转、不复制、不上报。字段非空但没通过 https 形态校验时
（如 `http://`、`javascript:`、含空白），不做跳转、但**仍然复制原文并照常上报 `outbound_click`**——判据只有「空 / 非空」，
不看校验结果，避免后台配错一个链接就让整条收听路径和埋点一起消失。

## 目录

```
app.ts / app.json / app.wxss / sitemap.json / project.config.json
pages/list/index          节目列表页（卡片按钮判定 + 迷你播放器挂载）
pages/episode/index       节目页（主播放按钮 / 前往收听卡片 / 章节列表）
components/mini-player/   迷你播放器（是否渲染由纯函数决定）
utils/external-play.ts    external 判定、三分支目标解析、outbound_click 载荷
utils/episode-types.ts    节目与播放信息类型（Episode/EpisodePlay/OutboundTarget）
utils/episode-view.ts     展示辅助（托管平台名、章节时间点）
utils/list-card.ts        列表卡片按钮与文案（play / go_listen）
utils/mini-player.ts      迷你播放器可见性判定
services/player.ts        全局播放器单例（含 play 调用计数，供 AC3 断言）
services/list-flow.ts     列表点击编排（external 只导航，不进播放器）
services/episode-flow.ts  节目页「前往收听」编排（判定 → 上报 → 副作用）
services/tracker.ts       outbound_click 埋点（内存队列 + send 注入）
services/flow-types.ts    flow 层的依赖与结果类型
mock/api.ts               页面唯一的取数入口（只读 fixture，不发任何 wx.request）
mock/episodes.ts          接口桩数据：有 appId / 无 appId / 无外链 / 自有音频对照
config/index.ts            唯一配置读取入口（宿主 ext config → 构建期注入 → 空配置）
config/generated.ts        构建期注入槽位（仓库内为空值，由 config:gen 生成）
tests/                    vitest 单测（71 条，5 个文件）
docs/checks/              测试与状态日志（test / selfcheck / published-artifact / ac-states）
docs/screenshots/         微信开发者工具模拟器真机渲染截图
```

## 安装与运行

```bash
npm ci
npm run selfcheck   # 纯离线确定性自检：跑 all 用例并把 original 日志写 docs/checks/selfcheck.log
npm test            # vitest run（同 selfcheck 的用例集）
npm run typecheck
npm run config:gen  # 可选：从环境变量生成 config/generated.ts
```

实测输出（`docs/checks/test.log`）：5 个测试文件 / 71 条用例全部通过，退出码 0；`tsc --noEmit` 退出码 0。

**确定性自检入口是 `npm run selfcheck`**（`scripts/selfcheck.mjs`）：纯离线、无网络、wx API 全部为注入的假实现，跑完把 vitest 原文写进 `docs/checks/selfcheck.log`，末行输出 `OK selfcheck files=5 tests=71`，任一用例失败即 exit 1。截图只是视觉补充，判据以该日志为准。

同一套命令还在**匿名下载本仓库公开归档后解压到空目录**复跑过（`docs/checks/published-artifact.log`）：通过、三个退出码全 0，说明仓库里的代码本身即可运行，不依赖任何本机残留文件。

## 配置与密钥：只从环境变量读取

工单约定「配置与密钥只从环境变量读取」，小程序侧落在 `config/` 一层，仓库里不给任何真实配置值：

| 配置项 | 环境变量 | 用途 | 缺省行为 |
| --- | --- | --- | --- |
| 目标小程序 appId | `MINI_APP_ID` | 「前往收听」跳转的 `wx.navigateToMiniProgram` 目标 | 退化为复制外链，不跳任何写死的小程序 |
| 埋点上报地址 | `MINI_EVENT_ENDPOINT` | `POST` outbound_click 的目标地址 | 不发请求，只写入本地待发队列 |

读取顺序（`config/index.ts:loadConfig`）：宿主 ext config（`wx.getExtConfigSync` 的 `mini_app_id` /
`event_endpoint`，第三方平台托管场景） → 构建期注入（`config/generated.ts`，仓库内为空值） → 空配置。

注入方式：`MINI_APP_ID=... MINI_EVENT_ENDPOINT=... npm run config:gen`，该命令由 `scripts/gen-config.mjs`
从环境变量重写 `config/generated.ts`（值经 `JSON.stringify` 写入，不做字符串拼接），只打印「是否已配置」，
不打印变量值。变量名与格式见 `.env.example`；`.env` 与 `.env.*` 已在 `.gitignore` 中忽略。

运行期不使用 `process.env`（小程序没有 `process`），页面与 service 只调 `loadConfig()`。
形态不合法的值（appId 不是 `wx`+16 位十六进制、上报地址不是 https）一律按未配置处理。
`mock/episodes.ts:DEMO_TARGET_APP_ID` 只是形态合法的演示值，用于三态取证与单测，不对应任何真实小程序。

## 微信开发者工具

1. 导入本目录（`project.config.json` 已开启 `useCompilerPlugins: ["typescript"]` 与 `nodeModules: true`）。
2. 「工具 → 构建 npm」生成 `miniprogram_npm`（TDesign 组件）。
3. 编译后默认进 `pages/list/index`。

### 三种情况的取证入口

节目页 `onLoad` 支持开发期演示参数 `scenario`，用于在模拟器里直接渲染三种形态（只选取 mock 数据，
不改变任何判定逻辑）：

| scenario | 渲染的内容 | mock |
| --- | --- | --- |
| `with_appid` | 有 appId：卡片按钮可点，点击跳目标小程序 | `mock/episodes.ts:EPISODE_WITH_APPID` |
| `without_appid` | 无 appId：点击复制外链 | `mock/episodes.ts:EPISODE_WITHOUT_APPID` |
| `without_url` | 无外链：「暂不可收听」禁用态 | `mock/episodes.ts:EPISODE_WITHOUT_URL` |

页面路径示例：`pages/episode/index?scenario=without_appid`。

## 接口桩与对接点

真实接口由「创始人播客栏目」后端工单提供，本单按下列契约先 mock，替换时保持签名即可：

| 用途 | 本单实现 | 契约 |
| --- | --- | --- |
| 节目列表 | `mock/api.ts:listEpisodes`（读 `EPISODE_LIST`） | `GET /api/v1/mini/podcast/episodes` → `{ items: Episode[] }` |
| 节目详情 | `mock/api.ts:getEpisode`（读 `fetchEpisode`） | `GET /api/v1/mini/podcast/episodes/{id}` → `Episode` |
| 埋点上报 | `services/tracker.ts:createTracker` | `POST /api/v1/mini/events`，body 为 `outbound_click` 事件 |
| 会员态 | 本单不涉及 | 由 S3-MINI（会员小程序 v1）提供 |

`Episode.play` 字段：`type`（`audio` / `external`）、`audio_url`、`external_url`、`external_platform`
（展示名）、`external_platform_key`、`target_mini_app_id`、`target_path`。

## 测试与 AC 对应

| AC | 测试文件 | 断言要点 |
| --- | --- | --- |
| AC2 | `tests/ac2-clipboard.test.ts` | 无 appId 时 `setClipboard` 收到的字符串 `toBe` mock 的 `external_url` |
| 配置 | `tests/config-env.test.ts` | 配置只从环境变量 / 宿主注入；缺配置不跳写死小程序、不发请求；脏值按未配置 |
| AC3 | `tests/ac3-list-no-play.test.ts` | 用真实 `createPlayerStore()`，三种 external 点击后 `playCallCount() === 0`；自有音频对照为 1 |
| AC4 | `tests/ac4-outbound-click.test.ts` | 每次点击产生且仅产生一条 `outbound_click`，字段含 `episode_id`、`platform`；`deps.track` 在 `services/episode-flow.ts` 里只有一处调用点，位于分支之前；另含缓冲封顶与日志静默的守门用例 |

AC1（三种情况截图）见 `docs/screenshots/` 与 `docs/checks/ac-states.log`。

## 埋点缓冲与日志的安全约束

`services/tracker.ts:createTracker` 有两条硬约束，避免长时间停留时内存膨胀或把内部状态外泄：

1. **缓冲有上限**：内存里只保留最近 `maxBuffer` 条（默认 100），超出即丢弃最旧的；每次点击都会真正 `send` 出去，封顶只影响留存副本。本地待发队列（`wx.setStorageSync`）同样按 `OUTBOUND_QUEUE_MAX = 100` 封顶，见 `pages/episode/index.ts:enqueueOutbound`。
2. **默认静默**：只有显式传 `debug: true` 才打一行 console 摘要，且只输出 `episode_id` / `platform` / `outbound_kind` 三个白名单字段，不整体序列化事件对象。开发者工具、错误上报 SDK 与日志采集都可能读到 console 输出，所以生产路径默认不打印。

`received()` 是单调计数（点击几次就是几次），与缓冲封顶互不影响，因此「1 次点击 = 1 条 outbound_click」的语义不因封顶而失真。守门用例在 `tests/ac4-outbound-click.test.ts` 的「AC4 埋点缓冲封顶与日志静默」组。

## 外链与跳转参数校验

外部托管节目的外链与目标小程序参数都来自后台配置，属于不可信输入，因此判定层先做形态校验再使用：

- `utils/external-play.ts:safeExternalUrl`：只放行 https 绝对地址；空值、超长（>512）、含控制字符（ASCII C0/DEL）、`HTTPS://` 这类大小写变体、`javascript:` 等伪协议，以及 `https://host//x` 这样协议后出现 `//` 或反斜杠的混淆结构，一律返回 `null`（不做大小写归一，前缀逐字比对）。
- `utils/external-play.ts:clipboardUrl`：剪贴板专用的宽松出口——只要字段非空就给出可复制文本（剔除空白与控制字符、截断 512）。`resolveOutboundTarget` 因此是四态：严格 https 通过 → 小程序跳转或复制原链接；不通过但非空 → 仍复制；真空 → `unavailable`。「能不能跳 / 能不能点」从严，「能不能复制」从宽。
- `utils/external-play.ts:safeMiniProgramTarget`：appId 必须匹配 `wx` + 16 位十六进制；path 必须是以 `/` 开头、只含安全字符分段、且不含 `..` / `.` 相对段的路径，**也不能以 `/` 结尾**（小程序 path 带尾斜杠会让 `navigateToMiniProgram` 静默失败）。校验不通过时退回复制外链，而不是发起跳转。
- `services/list-flow.ts:safeEpisodeId`：进入路由的节目 id 必须匹配 `[A-Za-z0-9_-]{1,64}`，不匹配就既不跳转也不调用播放器。
- `services/tracker.ts`：debug 模式下也只输出累计条数（`[outbound_click] queued total=N`），不输出 episode_id / platform / outbound_kind 等任何业务字段值，开发者工具与第三方错误上报拿不到业务数据。

守门用例在 `tests/external-play.test.ts`（外链与小程序参数输入校验）与 `tests/ac3-list-no-play.test.ts`（非法 id 防护）、`tests/ac4-outbound-click.test.ts`（缓冲封顶与日志静默）。

## 数据说明

页面与 mock 中的全部内容（节目名、平台名、外链域名、封面图）均为虚构测试数据，不含真实个人信息或企业信息。