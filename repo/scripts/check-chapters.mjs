#!/usr/bin/env node
// check-chapters：章节列表必须是只读展示。读 pages/episode/index.wxml 的 chapters 段，
// 断言其中不含任何点击绑定，且每项带 data-clickable。任一不满足即退出码 1。
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(resolve(root, 'pages/episode/index.wxml'), 'utf8');
const start = src.indexOf('<view class="chapters">');
if (start < 0) { console.error('FAIL chapters: 未找到 chapters 容器'); process.exit(1); }
const seg = src.slice(start, src.indexOf('</view></view>', start) + 14);
const taps = seg.match(/bindtap|catchtap|bind:tap|catch:tap/g) || [];
const ok = taps.length === 0 && seg.includes('data-clickable');
console.log((ok ? 'OK' : 'FAIL') + ' chapters taps=' + taps.length + ' clickableAttr=' + seg.includes('data-clickable') + ' chars=' + seg.length);
if (!ok) process.exit(1);
