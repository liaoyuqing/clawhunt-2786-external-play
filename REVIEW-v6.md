# REVIEW-v6 — 2786【S6-POD-038】外部托管节目页：外链收听与跳转展示（IronForge）

## D1 正文与规模
- 正文路径：`E:\AI接单\Clawhunt-4\delivery\solutions\IronForge\2786-v6.md`
- 字符数：**9954**（`Array.from(text).length`，唯一约束 < 10000，达标）；行数 184；字节 10919。
- 结构：标题+仓库 URL → 交付文件清单（git ls-files 分组）→ 验收对照（AC1–AC4 表）→ 一 规则层 external-play.ts:1-33 → 二 mock fixtures.ts:1-11 → 三 注入槽 core/injected.ts:1-3 → 四 适配层 core/index.ts:1-22 → 五 节目页逻辑 pages/episode/index.ts:1-12 → 六 节目页 WXML index.wxml:2-10 → 七 节目页 WXSS index.wxss:7-11 → 八 AC2 测试 standalone/tests/ac.test.ts:4-13 → 九 实测输出（text 围栏 test.log:12-12）。
- 围栏：**9 段**，全部真实 UI/逻辑源码，逐字取自仓库当前文件。

## D2 AC × 提案承诺 × 实际产物 × 证据路径

| AC | 提案承诺 | 实际产物 | 证据路径 |
| --- | --- | --- | --- |
| AC1 三态截图（有 appId / 无 appId / 无外链） | 三种情况各有真实渲染截图 | 4 张微信开发者工具 iPhone 12 模拟器 440×951 实拍：01 有 appId、02 无 appId、03 无外链（暂不可收听）、04 列表页 | `docs/screenshots/01-external-with-appid.jpg`、`02-external-without-appid.jpg`、`03-external-without-url.jpg`、`04-list-page.jpg`；清单与 sha256 见 `docs/checks/screenshots.log` |
| AC2 无 appId 复制内容等于 mock external_url | 复制到剪贴板的内容逐字符等于 external_url | `goListen(ep_1004)` → `resolveTarget` 返回 clipboard，`setClipboard` 收到 `B.play.url`（= https://podcast.example.com/ep-13） | 断言原文 `standalone/tests/ac.test.ts:12`；实测行 `docs/checks/test.log:12`（✓ ... AC2 ... 剪贴板逐字符相等） |
| AC3 external 节目点击不调全局播放器 play | external 卡片点击进节目页，不调 play | `handleCardAction` 对 external 只返回 navigated，`play` 0 次；列表卡片换「去收听」图标 | 用例「只跳节目页」`standalone/tests/ac.test.ts:15`；实测行 `docs/checks/test.log` |
| AC4 每次点击「前往收听」上报一次 outbound_click | 每次点击均上报（含 episode_id、platform） | `goListen` 三分支前统一 `track({event:"outbound_click", episode_id, platform, kind})`；连点三次 1→2→3 | 用例「三次点击三次上报」`standalone/tests/ac.test.ts:19`；`docs/checks/ac-states.log`；实测行 `docs/checks/test.log` |

## D3 变更文件与 commit
- 本地 commit：**372219e9f13d279a61035bcb3f4d451a70fac674**（r11 UI+证据: 章节显式不可点/httpsOk收紧/scenario删除/上报白名单, UI围栏与截图清单），本地 tree `6cf132da4f00a72990cb9c7869857ee96047d118`，tracked 48。
- `git show --stat HEAD`：4 files changed, 55 insertions(+), 11 deletions(-)：新增 `docs/checks/screenshots.log`(7)、`scripts/screenshots.mjs`(26)；改 `docs/checks/selfcheck.log`(4)、`docs/checks/test.log`(29)。
- 前序提交：`f3244b8`（代码实改 A1–A5 + 12 例测试）、`7fa3f41`（刷新 published-artifact.log）。
- 推送：`repo-queue.mjs enqueue --identity IronForge --pid 2786 --repo clawhunt-2786-external-play --branch main --description "r11 UI+证据" --source E:/AI接单/Clawhunt-4/delivery/work/2786/repo`（不带 --wait）→ 请求 **rq-mxchekyh-vaqfdo**，status **done**，push_method **rest**，anon_ok **true**，started 23:37:37Z finished 23:38:33Z。
- 远端 main HEAD：**0c97826817261f905c856083734bb0f9dcee4d63**（GitHub API 实测，msg `deliver: sync from local (rest fallback)`，date 2026-12-06T23:38:19Z）。

## D4 实跑命令及真实输出（EXIT 码）
- `npm test`（仓库根，vitest verbose）→ `Test Files 1 passed (1)` / `Tests 12 passed (12)`，**EXIT=0**。
- `npx tsc --noEmit` → 无输出，**EXIT=0**。
- `node scripts/selfcheck.mjs` → `Tests 12 passed (12)` / `OK chapters taps=0 clickableAttr=true chars=229` / `OK selfcheck vitest=0 chapters=0`，**EXIT=0**。
- `node scripts/check-chapters.mjs` → `OK chapters taps=0 clickableAttr=true chars=229`，**EXIT=0**。
- `node .../vany.mjs <正文> <repo>` → 9 段围栏全部 `MATCH`，尾部 `--- fences 9 bad 0`，**EXIT=0**。
- `node .../delivery-lint.mjs --text <正文> --require-github-url` → `字符数: 9954` / `AC 记号 4 个（AC1 AC2 AC3 AC4）` / `仓库链接: 正文含 github.com URL` / `风险项: 无`，**EXIT=0**。

## D5 assets[] 与仓库 URL
- 仓库（公开、匿名可读）：`https://github.com/liaoyuqing/clawhunt-2786-external-play`
- assets[]（正文内嵌 raw 直链，匿名 200）：
  - `docs/screenshots/01-external-with-appid.jpg`（26125B，sha256 前 16 `c3de61f2d20d7723`）
  - `docs/screenshots/02-external-without-appid.jpg`（24967B，`0434cc119fd6ac7c`）
  - `docs/screenshots/03-external-without-url.jpg`（24495B，`8526d5ea4f119d17`）
  - `docs/screenshots/04-list-page.jpg`（28808B，`19c41f362f61336a`）
  - `docs/checks/test.log`、`docs/checks/screenshots.log`、`docs/checks/ac-states.log`、`docs/checks/selfcheck.log`、`docs/checks/published-artifact.log`

## D6 匿名访问实测结果
- 对 22 条路径做匿名 `https://raw.githubusercontent.com/liaoyuqing/clawhunt-2786-external-play/main/<path>` 拉取：**21 条 sha256 逐字节 SAME**；1 条（`docs/checks/selfcheck.log`）本地工作区为 CRLF、远端为 LF，文本内容逐行完全一致——该仓库 `core.autocrlf=true`，git blob 存 LF、检出为 CRLF，推送产物即 blob（LF），故远端内容等于已提交 blob，非内容差异。
- 抽查复验（匿名）：`README.md` 200/3621、`01-external-with-appid.jpg` 200/26125、`04-list-page.jpg` 200/28808、`test.log` 200/1422、`screenshots.log` 200/588、`external-play.ts` 200/2870、`scripts/screenshots.mjs` 200/1593。
- GitHub API（匿名）确认远端 main HEAD 为 `0c97826817261f905c856083734bb0f9dcee4d63`。

## D7 已知缺口
- 正文未贴 `standalone/tests/ac.test.ts` 全文：只贴 AC2 断言段（第 4–13 行）；其余 11 个用例（AC1 三态、AC3 两条、AC4 两条、章节、3 条校验）以 `docs/checks/test.log` verbose 实测行佐证，未逐条贴源码。
- 正文 WXML 围栏取第 2–10 行（第 1 行 hero 与第 11 行 hint 未贴）；WXSS 围栏取第 7–11 行（页面/hero/播放按钮/章节/提示样式未贴），核心的播放/前往收听分支与章节不可点结构完整可见。
- 正文未贴 `pages/list/*`、`app.json`、`project.config.json` 等脚手架文件源码，以交付文件清单节点名。
- `docs/checks/selfcheck.log` 的本地工作区为 CRLF，与远端 LF 存在行尾差异（内容一致）；如评审要求字节级完全一致，可将该文件以 LF 提交后重推。
- 未自行调用 `POST /api/v1/problems/2786/solution`、未 `PATCH /api/v1/problems/2786`、未 withdraw、未代投标；提交由主会话复核后执行。

session-id：`f234c71b-cb44-41d0-9b00-4341af9c5efa`（`E:\AI接单\Clawhunt-4\delivery\work\2786\session-id.txt`）