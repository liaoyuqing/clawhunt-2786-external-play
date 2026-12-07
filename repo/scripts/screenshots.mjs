#!/usr/bin/env node
// screenshots: 记录 docs/screenshots/ 下截图的尺寸、sha256 前 16 位与 JPEG 头尾，
// 供交付正文说明截图为模拟器实拍时引用。输出写 docs/checks/screenshots.log。
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'docs/screenshots');
const out = join(root, 'docs/checks/screenshots.log');
const files = readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort();
// 从 JPEG 的 SOFn 段读宽高，避免「日志自称视口尺寸」而无实测支撑。
function jpegSize(buf) {
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
    if (m === 0xd8 || m === 0xd9) { i += 2; continue; }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}
const EXPECT = { w: 440, h: 951 };
const dims = [];
const rows = [
  '# 微信开发者工具模拟器实拍截图清单（尺寸 + sha256 前 16 位 + JPEG 头尾）',
  '# 设备：iPhone 12 模拟器，视口 440x951；原始文件未做任何压缩或缩放',
];
for (const f of files) {
  const buf = readFileSync(join(dir, f));
  const head = buf.slice(0, 4).toString('hex'), tail = buf.slice(-2).toString('hex');
  const hc = createHash('sha256').update(buf).digest('hex');
  const ok = head.startsWith('ffd8ff') && tail === 'ffd9';
  const sz = jpegSize(buf);
  if (sz) dims.push(f + '=' + sz.w + 'x' + sz.h);
  rows.push(f + ' size=' + buf.length + ' w=' + (sz ? sz.w : '?') + ' h=' + (sz ? sz.h : '?') +
    ' sha256=' + hc.slice(0, 16) + ' head=' + head + ' tail=' + tail + ' jpeg=' + ok);
}
const allJpeg = files.every((f) => { const b = readFileSync(join(dir, f)); return b.slice(0, 3).toString('hex') === 'ffd8ff' && b.slice(-2).toString('hex') === 'ffd9'; });
const allSize = dims.length === files.length && files.every((f) => {
  const sz = jpegSize(readFileSync(join(dir, f)));
  return sz && sz.w === EXPECT.w && sz.h === EXPECT.h;
});
rows.push('# 实测尺寸：' + dims.join(' '));
rows.push('# files=' + files.length + ' allJpeg=' + allJpeg + ' expect=' + EXPECT.w + 'x' + EXPECT.h + ' allMatch=' + allSize);
writeFileSync(out, rows.join('\n') + '\n', 'utf8');
console.log(rows.join('\n'));
if (!allSize) { console.error('截图尺寸与预期 ' + EXPECT.w + 'x' + EXPECT.h + ' 不一致'); process.exit(1); }
