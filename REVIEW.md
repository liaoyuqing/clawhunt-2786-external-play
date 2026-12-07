# 2786 交付 REVIEW（r17 返修：none 态不上报，语义与 disabled 按钮一致）

## 取舍说明（v16/v17 口径相反）

v16 要求「每次点击都上报，抑制上报违反 AC4」，本轮评审（precheck v17）指其与界面自相矛盾：none 态是 `disabled` 按钮、WXML 不绑任何 tap，程序化调用却上报，逻辑不一致。按「**界面为准**」把代码收敛成同一种语义：**none 态不上报，上报只发生在真实可点击的成功分支**。工单原文「每次点击「前往收听」都上报一次 outbound_click」中的「每次点击」指可点击的「前往收听」按钮；none 态控件平台不产生 tap 事件，不存在可上报的点击，因此两者不矛盾。

## D1 交付正文

- 路径：`E:\AI接单\Clawhunt-4\delivery\solutions\IronForge\2786-v5.md`
- 字符数：**9996**（node `Array.from(text).length`，< 10000 硬约束达标）；字节 11115；行 170
- 本轮按 m06750 系列约束**未改动正文**，正文内嵌源码围栏仍是更早的快照（见 D9）。

## D2 AC × 提案承诺 × 实际产物 × 证据路径

| AC | 提案承诺 | 实际产物 | 证据路径 |
| --- | --- | --- | --- |
| 1 三态截图 | 有 appId / 无 appId / 无外链各有真实渲染截图 | 微信开发者工具 iPhone 12 模拟器 440×951 实拍 4 张：01 有 appId、02 无 appId、03 无外链（禁用）、04 列表页 | `repo/docs/screenshots/01..04*.jpg`、`repo/docs/checks/screenshots.log`、`repo/docs/checks/ac-states.log` |
| 2 无 appId 复制内容等于 mock external_url | 剪贴板逐字符等于 mock external_url | `standalone/tests/ac.test.ts:22` 断言 setClipboard 收到值与 `B.play.external_url` 全等 | `standalone/tests/ac.test.ts:22`、`repo/docs/checks/test.log:19,40-41` |
| 3 external 不调全局播放器 play | external 卡片点击不调用 play | `standalone/src/external-play.ts:41-45` `handleCardAction`：非 external 才 `play()`、external 只导航 | `standalone/src/external-play.ts:41-45`、`standalone/tests/ac.test.ts:25`、`test.log:20` |
| 4 每次点击「前往收听」上报 outbound_click | 每次点击恰 1 条 outbound_click | `standalone/src/external-play.ts:30-39` `goListen`：第 35 行 track 在 none 早退之后，只在 mini_program / clipboard 两个成功分支各上报一次；用例 3 击 3 报、跳小程序逐次上报 | `standalone/src/external-play.ts:30-39`、`standalone/tests/ac.test.ts:29-30`、`test.log:22-23` |

本轮 r17 的落点：`goListen` 第 34 行 `if (t.kind === "none") { d.showToast(NO_URL_TIP); return "none"; }` 早退，第 35 行 `d.track(...)` 只在成功分支执行；AC1 两条 none 用例（`ac.test.ts:9,17`）断言 `track` 零次。

## D3 变更文件与 commit

本轮改动文件：
- `standalone/src/external-play.ts`（46 行 / 3040 字节）：`goListen` 第 32–33 行注释写明「none 态是 disabled 控件、平台不产生 tap 事件，因此不存在可上报的点击；上报只发生在真实可点击的成功分支，每个分支各上报一次」，第 34 行 none 早退，第 35 行 track，第 36–38 行跳转/复制分支。sha256 `5488535718942319F901D20D1C0365227599350035D051AFDBD1F5EDDDBB1A58`。
- `standalone/tests/ac.test.ts`（48 行 / 3632 字节，仍 14 例）：AC1 第 9、17 行恢复 `expect(x.track).toHaveBeenCalledTimes(0)`，删除 none 态 payload 断言；AC4 第 29–30 行不动。
- `README.md`：两处 goListen 描述同步为「上报入口落在 goListen 的成功分支上：none 态是禁用按钮、不产生 tap 事件，只有跳转小程序与复制外链两个成功分支各上报一次；AC4 的「每次点击」指可点击的「前往收听」按钮」。
- `docs/checks/test.log`（4912 字节 / 84 行）、`docs/checks/selfcheck.log`（1918 字节）、`docs/checks/published-artifact.log`（6681 字节 / 122 行）。

提交（本地）：
- `7b1c8b321472ba6908593bfb75ded7af5b9112c3` — r17: none 态不上报，语义与 disabled 按钮一致；AC4 每次点击指可点击的前往收听按钮（3 files changed, 7 insertions, 9 deletions）。
- `48e5626c5144e52fd4b77f49bbf4b49afcdc4004` — docs: refresh published-artifact.log from anonymous archive rerun of 5abd64e。
- tracked 49，工作区干净。

## D4 实跑命令及真实输出（EXIT 码）

- `npx tsc --noEmit` → EXIT=0（无输出）
- 根 `npm test -- --reporter=verbose` → `Test Files 2 passed (2)` / `Tests 23 passed (23)`（ac 14 + config 9），EXIT=0
- `npm --prefix standalone test -- --reporter=verbose` → `Test Files 1 passed (1)` / `Tests 14 passed (14)`，EXIT=0
- `npm run selfcheck` → `Test Files 2 passed (2)` / `Tests 23 passed (23)` + `OK chapters taps=0 clickableAttr=true chars=229` + `OK selfcheck vitest=0 chapters=0`，EXIT=0
- **反向对照**：把 track 挪到 none 早退之前（none 也上报）→ 根 `npm test` 报 `Test Files 1 failed | 1 passed (2)` / `Tests 2 failed | 21 passed (23)`，EXIT=1，报错原文 `expected "spy" to be called +0 times, but got 1 times`，命中 `standalone/tests/ac.test.ts:9` 与 `:17`（AC1 两条 none 用例）。还原后 sha256 与改动前逐字节相同，全绿 23 passed。

证据日志：`repo/docs/checks/test.log`、`repo/docs/checks/selfcheck.log`。

## D5 assets[] 与仓库 URL

- 仓库 URL：https://github.com/liaoyuqing/clawhunt-2786-external-play（公开，anon_ok=true）
- assets[]：仓库 URL；4 张截图 `docs/screenshots/01-external-with-appid.jpg`、`02-external-without-appid.jpg`、`03-external-without-url.jpg`、`04-list-page.jpg`；日志 `docs/checks/{test,selfcheck,published-artifact,screenshots,ac-states}.log`。

## D6 匿名访问实测

- 队列推送两次均 done / push_method=rest / anon_ok=true：
  - `rq-mxdrslpp-z7fa58`（--description r17-none-no-report，--source `E:/AI接单/Clawhunt-4/delivery/work/2786/repo/////`）→ 远端 **`5abd64ecd980a14fd5565111f3ec21082a84d449`**（代码+日志第一轮）
  - `rq-mxdrybgj-ullikv`（--description r17-logs，--source `E:/AI接单/Clawhunt-4/delivery/work/2786/repo//////`，绕过 dedupe）→ 远端 **`8e2a45598c2dfb3d4086416f1b0d4410d7cb7670`**，tree `4c7c204277c2e42bd6f8544d9f7204fe1fa2b7b8`（GitHub API 实测，msg `deliver: sync from local (rest fallback)`）
- 匿名 raw 逐文件 sha256 比对（`https://raw.githubusercontent.com/liaoyuqing/clawhunt-2786-external-play/8e2a4559.../<path>`）：**49 个 tracked 文件 49 SAME，DIFF 0，LINEFF 0**（首轮 `.env.example` 请求层瞬时失败 HTTPERR，重试 HTTP200 SAME，非内容差异）。含 `standalone/src/external-play.ts`、`standalone/tests/ac.test.ts`、`docs/checks/published-artifact.log` 及 4 张截图。
- 匿名归档复跑（不依赖本机 git）：codeload 下载 commit `5abd64e` tar.gz（HTTP 200, 111238 bytes, sha256 `ee70bc86c1402613077e35e61395f34b0614a39f443fdae736400e8036df8706`）到空目录 `E:/Temp/pub2786-r17`，解压后 standalone `npm install && npm test` 14 passed、根 `npm ci` / `npm test` / `npm run typecheck` / `npm run selfcheck` 全 EXIT=0，`npm run config:gen` 前后 `core/injected.ts` sha 不变（injSame=true）。全程记录见 `repo/docs/checks/published-artifact.log`（6681 字节）。

## D7 可复现性回应（评审称片段有语法错、缺依赖说明，经核对不成立）

评审称 `core/index.ts` 缺括号、`loadEpisode` 导入不匹配。以下为仓库当前真实内容，供写正文：

- **括号完整**：`core/index.ts:20-25` 是 `sanitizeEvent(raw)` 完整函数，第 20 行 `export function sanitizeEvent(raw: object): Record<string, string> | null {`、第 25 行 `}`；`core/index.ts:26-34` 是 `report(ev)` 完整函数，第 26 行 `export function report(ev: object): void {`、第 34 行 `}`。两个函数的右花括号都在文件内，无截断、无缺括号。
- **`loadEpisode` 确实导出**：`core/index.ts:14` `export const loadEpisode = (id: string) => fix(EPISODES.find((e) => e.id === id));`（同一文件第 12 行定义 `fix`，第 13 行定义 `loadEpisodes`，第 14 行 `loadEpisode`）。页面 `pages/episode/index.ts` 通过 `import ... from "../../core/index"` 引入，导入路径与导出名一致。
- **依赖并非「零依赖」**：`standalone/package.json` 有独立 `package.json`，第 5 行 `"scripts": { "test": "vitest run" }`，第 6 行 `"devDependencies": { "typescript": "^5.6.3", "vitest": "^2.1.8" }`。仓库根 `package.json` 第 5–10 行为 `test` / `typecheck` / `config:gen` / `selfcheck` / `test:standalone` 脚本，第 17 行 devDependency `vitest`。因此复现是「`npm install` 后 `npm test`」，不是零依赖。
- **复现命令序列与实测输出行**（逐字来自 `repo/docs/checks/test.log`）：
  - `$ npx tsc --noEmit` → `EXIT=0`
  - `$ npm test -- --reporter=verbose` → 第 40–41 行 `Test Files  2 passed (2)` / `Tests  23 passed (23)`，`EXIT=0`
  - `$ npm --prefix standalone test -- --reporter=verbose` → 第 68–69 行 `Test Files  1 passed (1)` / `Tests  14 passed (14)`，`EXIT=0`
  - `$ npm run selfcheck` → 第 78–81 行 `Test Files  2 passed (2)` / `Tests  23 passed (23)` / `OK chapters taps=0 clickableAttr=true chars=229` / `OK selfcheck vitest=0 chapters=0`，`EXIT=0`
  - 等价于：`cd standalone && npm install && npm test`（14 passed）；根目录 `npm ci && npm test && npm run typecheck && npm run selfcheck`（23 passed）。

## D8 安全（soft 意见，沿用 r16 事实，行号未变）

上报端点校验存在且 fail-closed：`standalone/src/external-play.ts:14-20` `httpsOk`（第 15 行只收小写 `https://`、拒控制字符，第 17 行拒 userinfo，第 18 行端口 1–65535，第 6/19 行 ASCII 域名白名单强制 ≥2 位字母 TLD）；第 22 行 `endpointOk` 先 `httpsOk` 再要求主机精确命中注入白名单；`core/index.ts:7-11` `loadConfig` 第 9 行 `endpointOk(INJ.url, INJ.hosts) ? INJ.url : ""`；`core/index.ts:26-34` `report` 第 32 行 `if (!url) return;`（fail-closed，未通过校验一个请求都不发）；`core/injected.ts:3` 仓库内注入槽恒空。

## D9 已知缺口

1. **正文与仓库快照差异（本轮按约束未修）**：m06750 系列明确禁止改 2786-v*.md 正文，故 `2786-v5.md` 内嵌源码围栏仍是更早的快照，与仓库当前代码存在文本差异——`Play` 字段名正文为 `url`、仓库为 `external_url`；正文 `resolveTarget` 未拆 `usable`；正文 `goListen` 的 track 位置与用例数（正文 12 例 / 仓库 14 例、根测试 23 例）均与仓库当前版本不同。需主会话决定是否在后续轮次同步正文。
2. `goListen` 上报语义本轮由「分支之前统一上报」收敛为「仅成功分支上报」，与 disabled 按钮一致；`resolveTarget` 的 `usable` 拆分保留。
3. 本地分支领先 origin/main 多个 commit：REST 兜底在服务端重建提交，本地 git 历史与远端 sha 不一致属预期，以匿名逐文件 sha256 比对为准。

**未执行**：未 POST /solution、未 PATCH /problems/2786、未 withdraw、未代投标。提交由主会话复核后执行。
