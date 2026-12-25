/**
 * 零依赖静态检查（CI 与本地均可运行，不需要浏览器）
 * 1. 所有 HTML 内的本地 href / src 链接必须指向真实存在的文件
 * 2. 所有使用的 nb-* 类名必须在 CSS 中有定义（防拼写错误）
 * 用法：node scripts/check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let errors = 0;

function walk(dir, ext, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, ext, out);
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

const htmlFiles = walk(ROOT, '.html');
const cssFiles = walk(ROOT, '.css');
const allCss = cssFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const definedClasses = new Set();
for (const m of allCss.matchAll(/\.([a-zA-Z_-][\w-]*)/g)) definedClasses.add(m[1]);

console.log(`检查 ${htmlFiles.length} 个 HTML 文件，${cssFiles.length} 个 CSS 文件…`);

for (const file of htmlFiles) {
  const rel = path.relative(ROOT, file);
  const html = fs.readFileSync(file, 'utf8');

  // 1. 本地链接检查
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = m[1];
    if (/^(https?:|mailto:|tel:|data:|javascript:|#)/.test(url)) continue;
    const target = url.split('#')[0].split('?')[0];
    if (!target) continue;
    const resolved = path.resolve(path.dirname(file), decodeURIComponent(target));
    if (!fs.existsSync(resolved)) {
      errors++;
      console.error(`  ✘ [断链] ${rel}: ${url}`);
    }
  }

  // 2. 页面内部锚点检查
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/href="#([^"]+)"/g)) {
    if (!ids.has(m[1])) {
      errors++;
      console.error(`  ✘ [锚点不存在] ${rel}: #${m[1]}`);
    }
  }

  // 3. nb-* 类名拼写检查
  const inlineStyles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
  for (const m of inlineStyles.matchAll(/\.([a-zA-Z_-][\w-]*)/g)) definedClasses.add(m[1]);

  for (const m of html.matchAll(/class="([^"]+)"/g)) {
    for (const cls of m[1].split(/\s+/).filter(Boolean)) {
      if (cls.startsWith('nb-') && !definedClasses.has(cls)) {
        errors++;
        console.error(`  ✘ [未定义的样式类] ${rel}: .${cls}`);
      }
    }
  }
}

if (errors === 0) {
  console.log('全部静态检查通过 ✔');
} else {
  console.error(`发现 ${errors} 个问题 ✘`);
  process.exit(1);
}
