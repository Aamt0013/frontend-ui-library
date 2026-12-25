/**
 * 无头 Edge 截图与交互自检脚本（零 npm 依赖，需本机安装 Edge 或 Chrome，Node >= 22）
 * 用法：node scripts/shot.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IMG_DIR = path.join(ROOT, 'docs', 'images');
fs.mkdirSync(IMG_DIR, { recursive: true });

const EDGE_CANDIDATES = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean);

const browserPath = EDGE_CANDIDATES.find((p) => fs.existsSync(p));
if (!browserPath) {
  console.error('未找到 Edge / Chrome。可通过环境变量 EDGE_PATH 指定浏览器路径。');
  process.exit(1);
}

const PORT = 9333 + Math.floor(Math.random() * 400);
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-edge-'));

const proc = spawn(
  browserPath,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--no-first-run',
    '--no-default-browser-check',
    '--allow-file-access-from-files',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1440,1000',
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getTargetWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error('Edge CDP 端口未就绪');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('页面脚本异常: ' + JSON.stringify(r.exceptionDetails));
    return r.result.value;
  }
  close() { this.ws.close(); }
}

let failures = 0;
const pass = (name, detail = '') => console.log(`  ✔ ${name}${detail ? ' — ' + detail : ''}`);
const fail = (name, detail = '') => { failures++; console.error(`  ✘ ${name}${detail ? ' — ' + detail : ''}`); };

async function setViewport(cdp, width, height, mobile = false) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile,
  });
}

async function goto(cdp, relPath) {
  const url = pathToFileURL(path.join(ROOT, relPath)).href;
  await cdp.send('Page.navigate', { url });
  await sleep(650);
}

async function screenshot(cdp, filename, fullPage = true) {
  const params = { format: 'png' };
  if (fullPage) params.captureBeyondViewport = true;
  const { data } = await cdp.send('Page.captureScreenshot', params);
  const out = path.join(IMG_DIR, filename);
  fs.writeFileSync(out, Buffer.from(data, 'base64'));
  console.log(`  [截图] docs/images/${filename}`);
}

async function checkPage(cdp, rel, opts = {}) {
  console.log(`\n▶ 检查 ${rel}`);
  await setViewport(cdp, 1440, 960);
  await goto(cdp, rel);

  const base = await cdp.eval(`(() => {
    const btn = document.querySelector('.nb-btn:not(.bad-demo .nb-btn)');
    const cs = btn ? getComputedStyle(btn) : null;
    const badBlur = [...document.querySelectorAll('.nb-btn')].filter((el) => !el.closest('.bad-demo')).map((el) => {
      const s = getComputedStyle(el).boxShadow;
      if (s === 'none') return null;
      const clean = s.replace(/rgba?\\([^)]*\\)/g, '').trim().split(/\\s+/);
      return clean[2] === '0px' || clean[2] === '0' ? null : s;
    }).filter(Boolean);
    return {
      title: document.title,
      sheets: document.styleSheets.length,
      btnBorder: cs ? cs.borderTopWidth : null,
      btnShadow: cs ? cs.boxShadow : null,
      badBlur,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  })()`);
  base.sheets >= 2 ? pass('样式表已加载', `${base.sheets} 个`) : fail('样式表未加载');
  if (base.btnBorder) {
    base.btnBorder === '2px' ? pass('按钮描边 2px') : fail('按钮描边异常', base.btnBorder);
    base.badBlur.length === 0 ? pass('所有按钮投影均为零模糊硬投影', base.btnShadow) : fail('部分按钮投影存在模糊', base.badBlur.join(' | '));
  }
  base.overflow <= 0 ? pass('桌面宽度无横向溢出') : fail('桌面横向溢出', `${base.overflow}px`);

  await setViewport(cdp, 375, 812, true);
  await sleep(300);
  const narrowOverflow = await cdp.eval('document.documentElement.scrollWidth - 375');
  narrowOverflow <= 1 ? pass('375px 手机端无横向溢出') : fail('手机端横向溢出', `${narrowOverflow}px`);
  await setViewport(cdp, 1440, 960);

  if (opts.shotName) await screenshot(cdp, opts.shotName);
}

try {
  const wsUrl = await getTargetWs();
  const cdp = new CDP(wsUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  await checkPage(cdp, 'index.html', { shotName: 'home.png' });

  // 首页主题切换测试
  await cdp.eval(`document.querySelector('#theme-seg [data-t="pink"]').click()`);
  const pinkMain = await cdp.eval(`getComputedStyle(document.documentElement).getPropertyValue('--main').trim()`);
  pinkMain === '#ff90e8' ? pass('主题切换 data-theme="pink" 生效', pinkMain) : fail('主题切换未生效', pinkMain);
  await cdp.eval(`document.querySelector('#theme-seg [data-t="yellow"]').click()`);

  // 首屏活动报名样板真实提交测试
  await cdp.eval(`(() => {
    document.getElementById('reg-email').value = 'lin@example.com';
    document.getElementById('reg-form').requestSubmit();
  })()`);
  const regCount = await cdp.eval(`document.getElementById('reg-count').textContent`);
  regCount === '19' ? pass('首屏样板报名提交计数正确', '18 → 19 人') : fail('首屏报名计数异常', regCount);

  // 首页弹窗打开并截图
  await cdp.eval(`document.querySelector('[data-open-modal="home-modal"]').click()`);
  await sleep(200);
  const modalOpen = await cdp.eval(`document.getElementById('home-modal').open`);
  modalOpen ? pass('首页弹窗可打开') : fail('首页弹窗打不开');
  await cdp.send('Page.captureScreenshot', { format: 'png' }).then(({ data }) => {
    fs.writeFileSync(path.join(IMG_DIR, 'modal.png'), Buffer.from(data, 'base64'));
  });
  // Esc 关闭
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(150);
  const modalClosed = await cdp.eval(`!document.getElementById('home-modal').open`);
  modalClosed ? pass('Esc 可关闭弹窗') : fail('Esc 无法关闭弹窗');

  // 组件页
  await checkPage(cdp, 'components/button/index.html', { shotName: 'component-button.png' });
  await checkPage(cdp, 'components/card/index.html', { shotName: 'component-card.png' });
  await checkPage(cdp, 'components/input/index.html');
  await checkPage(cdp, 'components/badge-alert/index.html');
  await checkPage(cdp, 'components/modal-tabs/index.html');

  // 标签页键盘切换测试
  await cdp.eval(`document.getElementById('tab-1').focus()`);
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await sleep(120);
  const tab2Selected = await cdp.eval(`document.getElementById('tab-2').getAttribute('aria-selected') === 'true' && !document.getElementById('panel-2').hidden`);
  tab2Selected ? pass('Tabs 支持方向键切换') : fail('Tabs 键盘切换失效');

  // 商店模板
  await checkPage(cdp, 'templates/candy-store/index.html', { shotName: 'store.png' });
  await cdp.eval(`document.querySelector('[data-add="海盐焦糖太妃"]').click(); document.querySelector('[data-add="海盐焦糖太妃"]').click(); document.querySelector('[data-add="海盐焦糖太妃"]').click();`);
  const cartTotal = await cdp.eval(`document.getElementById('cart-total').textContent`);
  cartTotal === '96' ? pass('商店购物袋金额计算正确', '¥' + cartTotal) : fail('购物袋金额异常', cartTotal);
  await cdp.eval(`document.getElementById('open-checkout-bottom').click()`);
  await sleep(150);
  const freeShip = await cdp.eval(`document.getElementById('ck-body').textContent.includes('¥104')`);
  freeShip ? pass('结算弹窗正确提示未满包邮并加运费（合计 ¥104）') : fail('结算弹窗金额提示异常', await cdp.eval(`document.getElementById('ck-body').textContent`));
  // 测试加号增加数量达到包邮阈值（再加一份 ¥32 → ¥128 免运费）
  await cdp.eval(`document.querySelector('[data-inc="海盐焦糖太妃"]').click()`);
  const afterInc = await cdp.eval(`document.getElementById('ck-body').textContent`);
  afterInc.includes('¥128') && afterInc.includes('免运费（已满 ¥99）')
    ? pass('弹窗内加购增减联动与包邮阈值判断正确', '4 件 = ¥128 免运费')
    : fail('弹窗数量联动异常', afterInc);
  await setViewport(cdp, 1440, 960);
  await cdp.send('Page.captureScreenshot', { format: 'png' }).then(({ data }) => {
    fs.writeFileSync(path.join(IMG_DIR, 'store-checkout.png'), Buffer.from(data, 'base64'));
  });

  cdp.close();
} catch (err) {
  failures++;
  console.error('自检脚本执行异常：', err);
} finally {
  proc.kill();
  try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
}

console.log(`\n${failures === 0 ? '全部通过 ✔' : failures + ' 项检查失败 ✘'}`);
process.exit(failures === 0 ? 0 : 1);
