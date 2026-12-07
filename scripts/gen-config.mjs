#!/usr/bin/env node
// 从环境变量生成构建期注入槽位（配置与密钥只从环境变量读取）；只说明是否已配置，不打印值。
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const t = resolve(dirname(fileURLToPath(import.meta.url)), '../core/injected.ts');
const v = (k) => (process.env[k] || '').trim();
const id = v('MINI_APP_ID'), url = v('MINI_EVENT_ENDPOINT');
const hosts = v('MINI_EVENT_ENDPOINT_HOSTS').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
const src = ['// core/injected.ts：构建期注入槽位，由 npm run config:gen 从 MINI_APP_ID /', '// MINI_EVENT_ENDPOINT / MINI_EVENT_ENDPOINT_HOSTS 生成；仓库内恒为空（hosts 为空即不上报）',
  'export const INJ = { id: ' + JSON.stringify(id) + ', url: ' + JSON.stringify(url) + ', hosts: ' + JSON.stringify(hosts) + ' as string[] };', ''].join('\n');
writeFileSync(t, src, 'utf8');
console.log('[config:gen] MINI_APP_ID=' + (id ? 'set' : 'empty') + ', MINI_EVENT_ENDPOINT=' + (url ? 'set' : 'empty') + ', MINI_EVENT_ENDPOINT_HOSTS=' + hosts.length);
