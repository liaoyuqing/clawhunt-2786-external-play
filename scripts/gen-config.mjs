#!/usr/bin/env node
// 从环境变量生成构建期注入槽位（配置与密钥只从环境变量读取）；只说明是否已配置，不打印值。
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const t = resolve(dirname(fileURLToPath(import.meta.url)), '../core/injected.ts');
const id = (process.env.MINI_APP_ID || '').trim(), url = (process.env.MINI_EVENT_ENDPOINT || '').trim();
writeFileSync(t, ['// core/injected.ts：构建期注入槽位，由 npm run config:gen 从环境变量生成，仓库内恒为空', 'export const INJ = { id: ' + JSON.stringify(id) + ', url: ' + JSON.stringify(url) + ' };', ''].join('\n'), 'utf8');
console.log('[config:gen] MINI_APP_ID=' + (id ? 'set' : 'empty') + ', MINI_EVENT_ENDPOINT=' + (url ? 'set' : 'empty'));
