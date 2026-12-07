# REVIEW-v4 · 2786 第四轮（correctness / reproducibility / safety 三条）

## D1 正文
- 路径：`E:\AI接单\Clawhunt-4\delivery\solutions\IronForge\2786-v4.md`
- 字符数 **9797**（硬上限 9900）· 行数 **191** · 字节 **10533**
- 结构：抬头（仓库 URL + 8 passed）/ AC 四行表（AC1 行内联三条 blob 截图直链）/ 一句剪贴板与校验说明 / 二 external-play.ts / 三 fixtures.ts / 四 ac.test.ts（8 例）/ 五 standalone 配置 / 六 core（index.ts + injected.ts 两个围栏）/ 七 页面（episode、list 两段 ts）/ 八 复现。
- delivery-lint：`EXIT=0`，`字符数: 9797（平台限制 50–10000）行数: 191`，`AC 记号 4 个（AC1 AC2 AC3 AC4）`，`风险项: 无`。
- 卫生：40 位 sha 0 处 / `localhost` 0 / `127.0.0.1` 0 / `placeholder|占位|TODO|xxx` 0 / 裸 IP 0。

## D2 围栏逐行全等（正文块 vs 仓库整文件，去行尾空白与尾部换行后 `===`）
| 文件 | 正文 | 仓库 | 全等 |
| --- | --- | --- | --- |
| standalone/src/external-play.ts | 2226 字符 / 33 行 | 2226 / 33 | ✅ |
| standalone/src/fixtures.ts | 886 / 12 | 886 / 12 | ✅ |
| standalone/tests/ac.test.ts | 2423 / 42 | 2423 / 42 | ✅ |
| standalone/package.json | 187 / 7 | 187 / 7 | ✅ |
| core/index.ts | 1261 / 21 | 1261 / 21 | ✅ |
| core/injected.ts | 103 / 2 | 103 / 2 | ✅ |
| pages/episode/index.ts | 1032 / 14 | 1032 / 14 | ✅ |
| pages/list/index.ts | 472 / 9 | 472 / 9 | ✅ |

八段源码围栏 + 一段 `sh` 复现围栏，无一省略号、无一切片。

## D3 实跑
- standalone 独立目录（`E:\Temp\solo2786v4`，只拷 6 个文件，无小程序依赖）：`npm install` EXIT=0；`npm test` EXIT=0 → `✓ tests/ac.test.ts (8 tests) 14ms` / `Test Files 1 passed (1)` / `Tests 8 passed (8)`。
- 仓库根：`npm ci` EXIT=0（added 47 packages）、`npm test` EXIT=0（1 file / 8 tests）、`npx tsc --noEmit` EXIT=0（无输出）、`node scripts/selfcheck.mjs` EXIT=0（末行 `OK selfcheck files=1 tests=8`）。
- 用例数 **8**，每 AC 两条：AC1 用例 1、2；AC2 用例 3、4；AC3 用例 5、6；AC4 用例 7、8。

## D4 safety 三条的自证
- 剪贴板内容：`resolveTarget` 里 `const u = s(p.url)` 只用于校验，`{ kind: 'clipboard', url: p.url ?? '' }` 返回**原始字符串**；`goListen` 里 `d.setClipboard(t.url!)`。用例 3 第二条断言 `x.setClipboard.mock.calls[1][0] === ' https://podcast.example.com/ep-a '`（含首尾空格原样）。
- 主机名：`const DOM = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/`，要求至少一个点、仅 ASCII 字母数字与连字符 → `https:///x`、`https://a`、`https://例子.com/a` 全部 false。
- 端口：`if (i >= 0 && (!/^[1-9]\d{0,4}$/.test(a.slice(i + 1)) || +a.slice(i + 1) > 65535)) return false;` → `:70000` false，且不允许前导 0。
- 全文 `HOST` 0 命中、`trim` 0 命中、`&#x27;`/`&gt;`/`&amp;` 各 0 命中。

## D5 提交
- 仓库 `E:\AI接单\Clawhunt-4\delivery\work\2786\repo`，HEAD `5413604770f78ba9d572826be17ecb18ee84a39c`，tree `3272451eb873ccd35ba94c385c921f58f5d643c4`，tracked **47**，`git status --porcelain` 空。
- 提交信息：`fix(safety): raw external_url to clipboard, ASCII host whitelist, port range; trim+0 HOST proof`，4 files changed +14/−42。

## D6 推送与匿名核验
（推送请求 `rq-mxc7l5nr-kbxl3e`，source `E:/AI接单/Clawhunt-4/delivery/work/2786/repo////`，`--prune`，不带 `--wait`）
- 请求 `rq-mxc7l5nr-kbxl3e`：`status=done`，`attempts=1`，`push_method=rest`，`created=false`，`anon_ok=true`，`finished_at 2026-12-06T19:04:01Z`。
- 远端 main `97ac3a9627e3bfbdab04e055fe048552155ede1e`，tree `3272451eb873ccd35ba94c385c921f58f5d643c4` —— **与本地 tree 完全相等**（本地 HEAD `5413604770f78ba9d572826be17ecb18ee84a39c`，提交内容一致、sha 因推送方式不同）。
- GitHub trees API `?recursive=1`：`entries=60`、`blobs=47`、`truncated=false`（远端 blob 数 = 本地 tracked 47）。
- 匿名 raw 实测 13 条全 200：`standalone/src/external-play.ts` 2289B、`standalone/src/fixtures.ts` 1033B、`standalone/tests/ac.test.ts` 2600B、`standalone/package.json` 188B、`core/index.ts` 1262B、`core/injected.ts` 152B、`pages/episode/index.ts` 1033B、`pages/list/index.ts` 473B、`README.md` 3226B、`docs/screenshots/01-external-with-appid.jpg` 17262B、`02` 16920B、`03` 17277B、`docs/checks/test.log` 388B。

## D7 已知缺口
- `standalone/vitest.config.ts` 与 `standalone/tsconfig.json` 因 9900 字符预算未整文件内嵌，正文只说明两文件各 3 行 / 2 行且字段（test.include、strict、noEmit）与用例一致；两文件在仓库中可匿名访问。
- `standalone/src/external-play.ts` 中 `DOM` 正则未做 punycode 处理：非 ASCII 域名一律判非法（属预期，测试用 `https://例子.com/a` 断言 none）。
- 微信开发者工具截图沿用 01/02/03 三张（本轮只改纯逻辑与注释），UI 未发生可见变化；04–06 三张仍在仓库 `docs/screenshots/`。
