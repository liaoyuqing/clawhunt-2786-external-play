#!/usr/bin/env node
// selfcheck：纯离线、确定性自检。无网络；wx API 全是注入的假实现，EPISODES 只是虚构桩数据。
// 1) 用仓库内已安装的 vitest 跑全部用例；2) 跑 scripts/check-chapters.mjs 校验章节不可点。
// 两者输出原样写 docs/checks/selfcheck.log；任一失败即退出码 1。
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
const run = (file, args) => {
  const r = spawnSync(process.execPath, [file, ...args], {
    cwd: root, stdio: 'pipe', encoding: 'utf8',
    env: { ...process.env, CI: '1', NO_COLOR: '1', FORCE_COLOR: '0' },
  });
  return { status: r.status, out: ((r.stdout || '') + (r.stderr || '')).replace(/\u001b\[[0-9;]*m/g, '') };
};

const t = run(vitest, ['run', '--reporter=verbose']);
const c = run(path.join(root, 'scripts', 'check-chapters.mjs'), []);
const log = t.out + '\n--- chapters ---\n' + c.out;
mkdirSync(path.join(root, 'docs', 'checks'), { recursive: true });
writeFileSync(path.join(root, 'docs', 'checks', 'selfcheck.log'), log, 'utf8');

const files = (log.match(/Test Files\s+(.+)/) || [])[1] || '';
const tests = (log.match(/Tests\s+(.+)/) || [])[1] || '';
const passed = (s) => /passed/.test(s) && !/failed/.test(s);
const ok = t.status === 0 && c.status === 0 && passed(files) && passed(tests);
console.log('Test Files  ' + files.trim());
console.log('Tests  ' + tests.trim());
console.log(c.out.trim());
console.log((ok ? 'OK' : 'FAIL') + ' selfcheck vitest=' + t.status + ' chapters=' + c.status);
process.exit(ok ? 0 : 1);
