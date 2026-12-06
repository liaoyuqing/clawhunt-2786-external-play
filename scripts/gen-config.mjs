#!/usr/bin/env node
/**
 * 从环境变量生成 config/generated.ts —— 小程序侧「配置与密钥只从环境变量读取」的落地。
 *
 * 只读 MINI_APP_ID / MINI_EVENT_ENDPOINT 两个变量；值经 JSON.stringify 写入，不做字符串拼接；
 * 输出只说明「是否已配置」，不打印变量值。仓库里的 config/generated.ts 始终为空值。
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const target = resolve(here, '../config/generated.ts');

const appId = (process.env.MINI_APP_ID || '').trim();
const endpoint = (process.env.MINI_EVENT_ENDPOINT || '').trim();

const head = [
  '/**',
  ' * 由 scripts/gen-config.mjs 从环境变量生成，请勿手工编辑。',
  ' *',
  ' * 注入：MINI_APP_ID=... MINI_EVENT_ENDPOINT=... npm run config:gen',
  ' * 仓库里本文件保持空值；注入后的内容不要提交。',
  ' */',
  '',
];

const body = head
  .concat(['export const MINI_APP_ID = ' + JSON.stringify(appId) + ';'])
  .concat(['export const MINI_EVENT_ENDPOINT = ' + JSON.stringify(endpoint) + ';'])
  .concat([''])
  .join('\n');

writeFileSync(target, body, 'utf8');
console.log(
  '[config:gen] wrote config/generated.ts, MINI_APP_ID=' +
    (appId.length > 0 ? 'set' : 'empty') +
    ', MINI_EVENT_ENDPOINT=' +
    (endpoint.length > 0 ? 'set' : 'empty'),
);
