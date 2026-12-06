#!/usr/bin/env node
// selfcheck：纯离线、确定性自检。无网络、无外部服务；wx API 全部是注入的假实现，
// mock/api.ts 只是 fixture 桩（MOCK_TRANSPORT='fixture-only'），本脚本不发起任何请求。
// 做法：直接用当前 node 跑仓库内已安装的 vitest（node_modules/vitest/vitest.mjs），
// 把 stdout+stderr 原样写 docs/checks/selfcheck.log，再解析 Test Files / Tests 两行打印；
// 任一用例失败或退出码非 0 则 process.exit(1)。
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vitest = path.join(root, 'node_modules', 'vitest', 'vitest.mjs');
if (!existsSync(vitest)) {
  console.error('FAIL selfcheck: 未找到 node_modules/vitest，请先 npm ci');
  process.exit(1);
}

const res = spawnSync(process.execPath, [vitest, 'run', '--reporter=verbose'], {
  cwd: root,
  stdio: 'pipe',
  encoding: 'utf8',
  env: { ...process.env, CI: '1', NO_COLOR: '1', FORCE_COLOR: '0' },
});
const raw = (res.stdout || '') + (res.stderr || '');
// 去掉 ANSI 颜色码，日志保持纯文本可读
const out = raw.replace(/\u001b\[[0-9;]*m/g, '');
const logDir = path.join(root, 'docs', 'checks');
mkdirSync(logDir, { recursive: true });
writeFileSync(path.join(logDir, 'selfcheck.log'), out, 'utf8');

const filesLine = out.match(/Test Files\s+(.+)/);
const testsLine = out.match(/Tests\s+(.+)/);
if (filesLine) console.log('Test Files  ' + filesLine[1].trim());
if (testsLine) console.log('Tests  ' + testsLine[1].trim());

const fTxt = filesLine ? filesLine[1] : '';
const tTxt = testsLine ? testsLine[1] : '';
const ok = res.status === 0 && /passed/.test(fTxt) && /passed/.test(tTxt) && !/failed/.test(fTxt + tTxt);
if (!ok) {
  console.error('FAIL selfcheck status=' + res.status);
  process.exit(1);
}
const nf = fTxt.match(/(\d+)\s+passed/);
const nt = tTxt.match(/(\d+)\s+passed/);
console.log('OK selfcheck files=' + (nf ? nf[1] : '?') + ' tests=' + (nt ? nt[1] : '?'));