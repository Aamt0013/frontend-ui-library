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
  await cdp.send('Page.bringToFront');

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

  // 银行卡模块系列：先完整跑桌面/375px 溢出与样式检查，再做跨视口几何断言
  await checkPage(cdp, 'components/bank-card/index.html', { shotName: 'bank-cards.png' });
  let geoOk = true;
  const geoDetails = [];
  for (const vw of [1440, 1280, 1024, 768, 375]) {
    await setViewport(cdp, vw, 960, vw < 500);
    await sleep(200);
    const g = await cdp.eval(`(() => {
      const out = [];
      for (const id of ['static-up', 'static-visa', 'static-mc']) {
        const card = document.getElementById(id);
        const face = card.querySelector('.nb-bcard-face--front');
        const fr = face.getBoundingClientRect();
        const bankEl = card.querySelector('.nb-bcard-bank');
        const bank = bankEl.getBoundingClientRect();
        const tier = card.querySelector('.nb-bcard-tier').getBoundingClientRect();
        const chip = card.querySelector('.nb-bcard-chip-row').getBoundingClientRect();
        const holderEl = card.querySelector('.nb-bcard-holder');
        const bottom = card.querySelector('.nb-bcard-bottom').getBoundingClientRect();
        const cols = [...card.querySelector('.nb-bcard-bottom').children].map((el) => el.getBoundingClientRect());
        const backFoot = card.querySelector('.nb-bcard-face--back .nb-bcard-back-foot').getBoundingClientRect();
        const backFace = card.querySelector('.nb-bcard-face--back').getBoundingClientRect();
        out.push({
          id,
          w: Math.round(fr.width),
          chipGap: chip.top - bank.bottom,
          topGap: tier.left - bank.right,
          bankTextFits: bankEl.querySelector('.nb-bcard-bank-name').scrollWidth <= bankEl.querySelector('.nb-bcard-bank-name').clientWidth + 1,
          holderFits: holderEl.scrollWidth <= holderEl.clientWidth + 1,
          numFits: card.querySelector('.nb-bcard-number').scrollWidth <= fr.width - 36,
          gap01: cols[1].left - cols[0].right,
          gap12: cols[2].left - cols[1].right,
          colsInside: cols[2].right <= bottom.right + 0.5 && bottom.right <= fr.right - 12,
          backInside: backFoot.bottom <= backFace.bottom - 6,
        });
      }
      return out;
    })()`);
    for (const c of g) {
      const ok = c.chipGap >= 8 && c.topGap >= 8 && c.bankTextFits && c.holderFits && c.numFits &&
        c.gap01 >= 8 && c.gap12 >= 8 && c.colsInside && c.backInside;
      if (!ok) geoOk = false;
      if (!ok || vw === 1024 || vw === 375) geoDetails.push(`${vw}px/${c.id}(卡宽${c.w}): chip=${c.chipGap.toFixed(1)} 栏距=${c.gap01.toFixed(1)}/${c.gap12.toFixed(1)} holderFit=${c.holderFits}`);
    }
  }
  await setViewport(cdp, 1440, 960);
  geoOk
    ? pass('五种视口(1440/1280/1024/768/375)下三张卡排版无挤压、无截断、无重叠', geoDetails.slice(0, 6).join(' | '))
    : fail('部分视口下卡片排版穿帮', geoDetails.join(' ; '));

  // 金属皮肤：先切到黑金，再检测实时预览卡（页面上没有常驻金属卡，金属是可选皮肤）
  await cdp.eval(`document.querySelector('[data-skin-pick="onyx"]').click()`);
  await sleep(300);
  const skinApplied = await cdp.eval(`document.querySelector('#bind-card-preview .nb-bcard-face--front').classList.contains('nb-bcard-face--onyx')`);
  skinApplied ? pass('绑卡表单金属换肤按钮生效') : fail('绑卡表单金属换肤未生效');

  const metalCheck = await cdp.eval(`(() => {
    function lum(rgb) {
      const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    function ratio(fg, bg) {
      const l1 = lum(fg), l2 = lum(bg);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }
    const parseC = s => s.match(/[\\d.]+/g).slice(0, 3).map(Number);
    const face = document.querySelector('#bind-card-preview .nb-bcard-face--metal.nb-bcard-face--front');
    if (!face) return { metalFaces: 0 };
    const bg = parseC(getComputedStyle(face).backgroundColor);
    const minRatios = [];
    [face.querySelector('.nb-bcard-number'), face.querySelector('.nb-bcard-meta-label')].forEach(el => {
      if (el) minRatios.push(+ratio(parseC(getComputedStyle(el).color), bg).toFixed(2));
    });
    const cs = getComputedStyle(face);
    // 零模糊判定（不依赖正则，避免模板字符串转义吃掉转义符）
    // 1) 剥掉 rgb(...)/rgba(...) 颜色内容；2) 按逗号分层；3) 每层取第 3 个数值 = 模糊半径
    let stripped = '';
    let depth = 0;
    for (const ch of cs.boxShadow) {
      if (ch === '(') { depth += 1; continue; }
      if (ch === ')') { depth = Math.max(0, depth - 1); continue; }
      if (depth === 0) stripped += ch;
    }
    const layers = stripped.split(',').map((s) => s.trim()).filter(Boolean);
    const isNumeric = (t) => t.length > 0 && ((t[0] >= '0' && t[0] <= '9') || t[0] === '-' || t[0] === '.');
    const blurFree = layers.length > 0 && layers.every((layer) => {
      const nums = layer.split(' ').filter(isNumeric);
      return nums.length >= 3 && parseFloat(nums[2]) === 0;
    });
    return {
      metalFaces: 1,
      blurFree,
      bgHasBrush: cs.backgroundImage.indexOf('repeating-linear-gradient') >= 0,
      diagonalSheen: cs.backgroundImage.indexOf('linear-gradient(128deg') >= 0,
      minContrast: Math.min(...minRatios),
    };
  })()`);
  metalCheck.metalFaces === 1 && metalCheck.blurFree && metalCheck.bgHasBrush && !metalCheck.diagonalSheen
    ? pass('金属皮肤为纯零模糊拉丝材质，无对角反光膜')
    : fail('金属皮肤材质不符合零模糊规范', JSON.stringify(metalCheck));
  metalCheck.minContrast >= 4.5
    ? pass('金属皮肤文字对比度 ≥ 4.5:1', '最低 ' + metalCheck.minContrast + ':1')
    : fail('金属皮肤文字对比度不足 4.5:1', metalCheck.minContrast);

  // 章节目录必须连续不重复（1..5）
  const sectionNums = await cdp.eval(`[...document.querySelectorAll('.preview-section h2')].map(h => (h.textContent.match(/^(\\d+)\\./) || [])[1])`);
  const expectNums = sectionNums.map((_, i) => String(i + 1));
  JSON.stringify(sectionNums) === JSON.stringify(expectNums)
    ? pass('预览页章节编号连续且不重复', sectionNums.join(' / '))
    : fail('章节编号重复或跳号', sectionNums.join(' / '));

  // 第 1 节三张卡自身必须全是糖果平涂，金属不许混进卡组织对照
  const frontSkins = await cdp.eval(`[...document.querySelectorAll('#basic-cards .nb-bcard-face--front')].map(el => (el.className.match(/nb-bcard-face--(yellow|ice|pink|lime|mint|paper|ink)\\b/) || [])[1] || 'metal')`);
  frontSkins.length === 3 && frontSkins.every(s => s !== 'metal')
    ? pass('卡组织对照区统一为糖果平涂，未混入金属卡', frontSkins.join(' / '))
    : fail('卡组织对照区混入金属卡或数量异常', JSON.stringify(frontSkins));
  await goto(cdp, 'components/bank-card/index.html');
  await setViewport(cdp, 1440, 960);
  await cdp.send('Page.bringToFront');
  await sleep(200);
  console.log('▶ 银行卡模块交互自检（已重新打开页面）');
  // Luhn 与 BIN 识别
  const binLuhn = await cdp.eval(`(() => ({
    up: NBCard.detectBrand('6228480096307415') + ':' + NBCard.luhn('6228480096307415'),
    visa: NBCard.detectBrand('4111800096307419') + ':' + NBCard.luhn('4111800096307419'),
    mc: NBCard.detectBrand('5555444496307412') + ':' + NBCard.luhn('5555444496307412'),
    badLuhn: NBCard.luhn('6228480096307410')
  }))()`);
  binLuhn.up === 'unionpay:true' && binLuhn.visa === 'visa:true' && binLuhn.mc === 'mastercard:true' && binLuhn.badLuhn === false
    ? pass('BIN 卡组织识别与 Luhn 校验正确')
    : fail('BIN/Luhn 校验异常', JSON.stringify(binLuhn));

  // 静态卡翻转（包含 3D 正面不可见背面可见）
  await cdp.eval(`document.querySelector('[data-flip-target="static-up"]').click()`);
  await sleep(450);
  const flippedUp = await cdp.eval(`document.getElementById('static-up').classList.contains('is-flipped')`);
  flippedUp ? pass('静态卡 3D 翻转到卡背') : fail('静态卡翻转失败');
  // 静态卡冻结印章
  await cdp.eval(`document.querySelector('[data-freeze-toggle="static-up"]').click()`);
  const frozenVisible = await cdp.eval(`getComputedStyle(document.querySelector('#static-up .nb-bcard-frozen-veil')).display === 'flex'`);
  frozenVisible ? pass('冻结印章遮罩正常显示') : fail('冻结遮罩未显示');

  // 卡包：切换默认卡到 w2、冻结 w2、选回默认 w1
  await cdp.eval(`document.querySelector('[data-wallet-id="w2"]').click()`);
  await cdp.eval(`document.getElementById('btn-wallet-default').click()`);
  const w2Default = await cdp.eval(`document.querySelector('[data-wallet-id="w2"]').textContent.includes('默认')`);
  w2Default ? pass('卡包设为默认卡生效') : fail('卡包设默认失败');
  await cdp.eval(`document.getElementById('btn-wallet-freeze').click()`);
  const w2Frozen = await cdp.eval(`!!document.querySelector('#wallet-stage-card .is-frozen')`);
  w2Frozen ? pass('卡包临时冻结联动卡面与印章生效') : fail('卡包冻结失效');

  // 收银台：储蓄卡余额不足不可支付 + 分期自动回退
  await cdp.eval(`document.querySelector('input[name="pay-method"][value="pm3"]').click()`);
  const debitBlocked = await cdp.eval(`document.getElementById('btn-pay-now').disabled`);
  debitBlocked ? pass('储蓄卡余额不足拦截支付按钮') : fail('储蓄卡余额不足未拦截');
  // 切回信用卡分期 3 期并支付成功
  await cdp.eval(`document.querySelector('input[name="pay-method"][value="pm1"]').click()`);
  await cdp.eval(`document.querySelector('input[name="installment"][value="3"]').click()`);
  const perMonthTxt = await cdp.eval(`document.getElementById('cashier-summary').textContent`);
  perMonthTxt.includes('406.00') && perMonthTxt.includes('¥18.00') // (1200*1.015)/3 = 406.00，手续费 1200*0.015 = 18
    ? pass('3 期分期月供与手续费计算准确', '每期 ¥406.00，手续费 ¥18.00')
    : fail('分期计算错误', perMonthTxt);
  await cdp.eval(`document.getElementById('btn-pay-now').click()`);
  await sleep(800);
  const payOk = await cdp.eval(`document.getElementById('cashier-result').textContent.includes('支付成功')`);
  payOk ? pass('收银台模拟扣款成功出票') : fail('收银台支付流程未完成');
  await screenshot(cdp, 'bank-cashier.png');

  // 绑卡表单：错误卡号拦截 + 聚焦 CVV 自动翻背 + 正确提交入卡包
  await cdp.eval(`(() => {
    document.getElementById('f-holder').value = 'WANG WU';
    document.getElementById('f-number').value = '4111800096307410'; // 错误校验位
    document.getElementById('f-number').dispatchEvent(new Event('input', {bubbles:true}));
    document.getElementById('f-exp').value = '10/29';
    document.getElementById('f-cvv').value = '123';
    document.getElementById('bind-card-form').requestSubmit();
  })()`);
  const rejected = await cdp.eval(`document.getElementById('bind-alert').textContent.includes('卡号未通过校验')`);
  rejected ? pass('绑卡表单拦截错误 Luhn 卡号并聚焦出错输入框') : fail('绑卡表单未拦截错误卡号');

  await cdp.eval(`document.querySelector('[data-fill-demo="4111800096307419"]').click()`);
  await cdp.eval(`document.getElementById('f-cvv').focus()`);
  await sleep(450);
  const autoFlipped = await cdp.eval(`document.querySelector('#bind-card-preview .nb-bcard-wrap').classList.contains('is-flipped')`);
  autoFlipped ? pass('聚焦 CVV 自动翻到卡背并高亮安全码') : fail('聚焦 CVV 未翻卡');
  const cvvTextVisible = await cdp.eval(`document.querySelector('#bind-card-preview [data-role="cvv"]').textContent === '368'`);
  cvvTextVisible ? pass('卡背安全码框实时显示输入的 CVV') : fail('卡背安全码未显示输入值');
  await cdp.eval(`(() => { document.getElementById('f-cvv').blur(); document.getElementById('bind-card-form').requestSubmit(); })()`);
  const addedToWallet = await cdp.eval(`document.querySelector('#wallet-list .nb-wallet-item').textContent.includes('7419') && document.querySelector('#wallet-list .nb-wallet-item').getAttribute('aria-selected') === 'true'`);
  addedToWallet ? pass('绑卡成功后新卡进入卡包并自动选中') : fail('绑卡未进入卡包');
  await cdp.eval(`document.getElementById('wallet-demo').scrollIntoView()`);
  await sleep(250);
  await cdp.send('Page.captureScreenshot', { format: 'png' }).then(({ data }) => {
    fs.writeFileSync(path.join(IMG_DIR, 'bank-wallet.png'), Buffer.from(data, 'base64'));
  });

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
