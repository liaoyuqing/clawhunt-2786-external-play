# REVIEW — 订单 2786（IronForge / 轮 5）

## D1 正文

- 路径：`E:\AI接单\Clawhunt-4\delivery\solutions\IronForge\2786-v5.md`
- 字符数 `Array.from(text).length` = **9996**（< 10000）；行数 170；字节 11115
- `delivery-lint.mjs --require-github-url` EXIT=0，风险项：无，AC 记号 4 个（AC1–AC4）
- 正文含仓库 URL 与三张截图直链（raw.githubusercontent.com）

## D2 AC × 承诺 × 产物 × 证据

| AC | 提案承诺 | 实际产物 | 证据路径 |
| --- | --- | --- | --- |
| 1 三态截图 | 有 appId / 无 appId / 无外链各一张真实渲染截图 | 微信开发者工具模拟器实拍 440×951 三张（另加列表页一张） | docs/screenshots/01-external-with-appid.jpg、02-external-without-appid.jpg、03-external-without-url.jpg、04-list-page.jpg；docs/checks/ac-states.log |
| 2 剪贴板 === external_url | 无 appId 时复制内容等于 mock 的 external_url（单测） | `resolveTarget` 返回原始字符串，`setClipboard` 首参与 `ep_1004.play.url` 逐字相等；模拟器实读剪贴板亦相等 | standalone/tests/ac.test.ts「剪贴板逐字符相等」；docs/checks/test.log；ac-states.log 记 external_url=https://podcast.example.com/ep-13 |
| 3 external 不调全局播放器 | 列表页点击只进节目页（单测） | `handleCardAction` 非 external 才 `play()`，返回 `navigated`；`play` mock 0 次 | tests「只跳节目页」「卡片文案去收听」 |
| 4 每次点击上报 outbound_click | 每次点击一次（单测） | `goListen` 先 `track` 再分支，三条路径都上报；单测 3 击 3 报；模拟器连点队列 1→2→3 | tests「三次点击三次上报」「跳小程序也逐次上报」；ac-states.log |

补充（评审轮 4 提出的三条）：

| 评审点 | 产物 |
| --- | --- |
| 章节不可点无显式实现 | `chaptersView` 显式输出 `clickable:false`；wxml 章节容器 0 个 bindtap/catchtap；`scripts/check-chapters.mjs` 静态断言 taps=0，已接入 selfcheck |
| httpsOk 允许解析端口但主机正则不强制 TLD | `DOM=/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/` 强制 ≥2 位字母 TLD；拒绝 userinfo；端口 `/^[1-9]\d{0,4}$/` 且 ≤65535 |
| scenario 查询参数可加载不同 fixture | `scenario` 全仓 0 命中，`loadEpisode(id)` 单参 |
| 上报端点未校验归属 | `endpointOk` 要求 https 合法且主机在构建期注入白名单内，白名单为空（仓库默认）即一个请求都不发 |
| standalone 目录结构不可见 | 正文开头给出目录结构树，之后每节标题直接写仓库相对路径；**12 例测试全文（2856 字符）已整段进正文**，不再只给散文概括 |

## D3 正文围栏 × 仓库文件 逐段对照（12 例测试全文已进正文）

| 文件 | 正文围栏字符 | 仓库文件字符 | 结论 |
| --- | --- | --- | --- |
| standalone/src/external-play.ts | 2703 | 2703 | 逐行全等 |
| standalone/tests/ac.test.ts | 2856 | 2856 | 逐行全等（12 例全文进正文） |
| core/index.ts | 1302 | 1302 | 逐行全等 |
| core/injected.ts | 192 | 192 | 逐行全等 |
| pages/episode/index.wxml | 1011 | 1011 | 逐行全等（章节段 0 个 bindtap） |
| （bash 复现块） | 110 | — | 非仓库文件 |

## D4 实跑命令与真实输出

仓库根（`E:\AI接单\Clawhunt-4\delivery\work\2786\repo`）：

```
$ npm ci --no-audit --no-fund          EXIT=0
$ npm test                            EXIT=0  Test Files 1 passed (1) / Tests 12 passed (12)
$ npm run typecheck                   EXIT=0  (tsc --noEmit，无输出)
$ npm run selfcheck                   EXIT=0  Tests 12 passed (12) / OK chapters taps=0 clickableAttr=true chars=229 / OK selfcheck vitest=0 chapters=0
```

standalone 独立包（只拷 src/tests/三个配置到空目录后 `npm install && npm test`）：EXIT=0，Tests 12 passed (12)。

匿名归档（codeload tar.gz 下载公开仓库到空目录后复跑）：`cd standalone && npm install && npm test` → 12 passed；根 `npm ci` / `npm test` / `npx tsc --noEmit` / `node scripts/selfcheck.mjs` 全 EXIT=0。日志：docs/checks/published-artifact.log。

模拟器取证（微信开发者工具，真实渲染）：

```
ac2_clipboard  expected=https://podcast.example.com/ep-13 actual=同值 equal=true tap_status=0 queue=1
ac4_clicks     三次点击 → count 1 → 2 → 3，last payload={event:outbound_click, episode_id:ep_1004, platform:云听播客, kind:clipboard}
ac1_disabled   ep_1005 unavailable=true，点禁用按钮后 queue=0
```

## D5 提交与推送

- 本地 commit：`7fa3f41523bc5d6c6aefbe5505c6593fabf81913`（前一次 `f3244b8`），本地 tree `5a3143bb`，tracked 文件 46，`git status` 干净
- 推送走 repo-queue 两次，均 status=done / push_method=rest / anon_ok=true：
  - `rq-mxcb4578-q9wzwj` → 远端 `b66dc50`（代码与截图主体）
  - `rq-mxcbddo3-tzbseb` → 远端 `ecc884b3`（补 published-artifact.log 刷新）
- 远端 main 当前 commit `ecc884b34ccf9e78ca6e1f11f6bdac607ac77293`，tree `ae53968e756cff538f975998d246c4e0c9f5585f`，entries=59 / blobs=46 / truncated=false
- 逐字节比对 19 条关键路径（源码、日志、4 张截图、脚本、配置）：**19/19 SAME**
- 说明：REST 兜底推送在服务端重建 tree，远端 tree sha 与本地 `5a3143bb` 不同属预期；内容一致性以上面 19 条逐字节比对为准（远端 blob 数 46 = 本地 tracked 46）。

## D6 匿名可访问性实测

- `https://raw.githubusercontent.com/liaoyuqing/clawhunt-2786-external-play/main/README.md` → HTTP 200
- 同上抽查 19 条路径全部 HTTP 200 且与本地逐字节相同（含 4 张截图与 4 份日志）
- `https://api.github.com/repos/liaoyuqing/clawhunt-2786-external-play/commits/main` → 200
- `https://codeload.github.com/liaoyuqing/clawhunt-2786-external-play/tar.gz/refs/heads/main` → 200，104202 bytes，可在空目录解压并跑通测试

## D6.5 卫生自检（实测）

- 正文：`scenario`/`Date.now`/`&#x27;`/`&gt;`/`&amp;`/40 位 sha/`TODO`/`placeholder`/`localhost`/`127.0.0.1`/裸 IP/`xxx`/`占位` 各 0 命中
- 仓库：`scenario` 0、`Date.now` 0、`TODO` 0、交付密钥 `cph_` 前缀 0 命中；`git status` 干净

## D7 已知缺口

- `docs/screenshots/` 只有 4 张（三态 + 列表页）。上一轮 05/06 两张（复制后 toast、禁用态点击）因模拟器截图会重置页面状态、toast 生命周期短于截图耗时，无法稳定拍到，已删除；AC1 要求的三态截图齐备。
- 截图取证依赖本机微信开发者工具，无法在评审侧自动复跑，只能人工看图；三态数据另以 ac-states.log 逐行 JSON 留证。
- 真机（非模拟器）未验证；`wx.navigateToMiniProgram` 在模拟器只验证到分支选择，未验证真实跳转目标。
- `miniprogram_npm/` 为开发者工具构建产物，未入库（gitignored），评审侧需在开发者工具里 Build npm 才能预览小程序页面；纯逻辑包 standalone 不受影响。
