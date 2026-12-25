/* ==========================================================================
   银行卡模块系列 · 交互脚本（零依赖，支持 file:// 直接打开）
   components/bank-card/bank-card.js
   全局暴露 window.NBCard 供页面预览与二次开发调用。
   ========================================================================== */
(function () {
  'use strict';

  /* ---- 卡组织 SVG 标识（纯矢量绘制，无外部图片，白底贴标风格） ----------
     贴标细黑框统一 2px，框内保持品牌本身的配色比例，不额外叠粗黑内框。
  -------------------------------------------------------------------------- */
  var BRAND_SVG = {
    visa:
      '<svg viewBox="0 0 60 28" role="img" aria-label="Visa" xmlns="http://www.w3.org/2000/svg">' +
        '<rect x="1" y="1" width="58" height="26" rx="4" fill="#ffffff" stroke="#000" stroke-width="2"/>' +
        '<path d="M12 6 H23 L21.6 8.6 H11 Z" fill="#f7b600"/>' +
        '<text x="30.5" y="20.8" text-anchor="middle" font-family="Arial Black, Segoe UI, Arial, sans-serif" font-weight="900" font-style="italic" font-size="13.5" letter-spacing="0.2" fill="#1a1f71">VISA</text>' +
      '</svg>',
    unionpay:
      '<svg viewBox="0 0 72 28" role="img" aria-label="中国银联 UnionPay" xmlns="http://www.w3.org/2000/svg">' +
        '<rect x="1" y="1" width="70" height="26" rx="4" fill="#ffffff" stroke="#000" stroke-width="2"/>' +
        '<path d="M10 6 H16.6 L11.6 22 H5 Z" fill="#e21836"/>' +
        '<path d="M18.4 6 H25 L20 22 H13.4 Z" fill="#00447c"/>' +
        '<path d="M26.8 6 H33.4 L28.4 22 H21.8 Z" fill="#007b84"/>' +
        '<text x="52" y="19.2" text-anchor="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-weight="900" font-size="12.5" letter-spacing="0.4" fill="#d81e2c">银联</text>' +
      '</svg>',
    mastercard:
      '<svg viewBox="0 0 52 28" role="img" aria-label="Mastercard" xmlns="http://www.w3.org/2000/svg">' +
        '<rect x="1" y="1" width="50" height="26" rx="4" fill="#ffffff" stroke="#000" stroke-width="2"/>' +
        '<circle cx="20.5" cy="14" r="8.8" fill="#eb001b"/>' +
        '<circle cx="31.5" cy="14" r="8.8" fill="#f79e1b"/>' +
        '<path d="M26 6.92 A8.8 8.8 0 0 1 26 21.08 A8.8 8.8 0 0 1 26 6.92 Z" fill="#ff5f00"/>' +
      '</svg>',
    generic: '' /* 未识别卡组织时不画占位框，右下角自然留白 */
  };

  var CHIP_SVG =
    '<svg viewBox="0 0 48 36" role="img" aria-label="IC 芯片" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="1.2" y="1.2" width="45.6" height="33.6" rx="6" fill="#f4c44e" stroke="#000" stroke-width="2.4"/>' +
      '<path d="M16 2 V34 M32 2 V34 M2 12 H14 M34 12 H46 M2 24 H14 M34 24 H46" stroke="#000" stroke-width="1.8" fill="none"/>' +
      '<rect x="14" y="10" width="20" height="16" rx="3" fill="#ffd86b" stroke="#000" stroke-width="1.8"/>' +
    '</svg>';

  /* 手写花体签名曲线（起笔大弧 + 中段连笔 + 收笔甩尾，替代假手写字体与生硬折线） */
  var SIGN_SVG =
    '<svg viewBox="0 0 112 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<path d="M14 17.5 C7 17, 7.5 5.5, 14 4.5 C20 3.6, 19.5 15, 13.5 16.5 C17 13, 21 10.5, 23.5 12 C25.5 13.2, 24 16, 27 14.5 C30 13, 31 10, 33.5 11 C35.8 11.8, 34.5 15.5, 38 14.5 C42 13.4, 43 7.5, 46.5 8 C50 8.5, 47 15, 51 14.5 C55 14, 57 11, 60 12 C62.5 12.8, 62 15, 66 14 C70 13, 74 10.5, 79 11.5 C84 12.5, 90 11, 103 8.5" stroke="#1f2937" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  var NFC_SVG =
    '<svg class="nb-bcard-nfc" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-label="支持非接触闪付">' +
      '<path d="M6 8.5a6 6 0 0 1 0 7M10 6a10 10 0 0 1 0 12M14 3.5a14 14 0 0 1 0 17"/>' +
    '</svg>';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function digits(s) { return String(s || '').replace(/\D/g, ''); }

  /* Luhn 模 10 校验 */
  function luhn(raw) {
    var s = digits(raw);
    if (s.length < 13 || s.length > 19) return false;
    var sum = 0, dbl = false;
    for (var i = s.length - 1; i >= 0; i--) {
      var n = +s[i];
      if (dbl) { n *= 2; if (n > 9) n -= 9; }
      sum += n;
      dbl = !dbl;
    }
    return sum % 10 === 0;
  }

  /* BIN / IIN 卡组织识别（Visa / 银联 / Mastercard） */
  function detectBrand(raw) {
    var s = digits(raw);
    if (!s) return 'generic';
    if (s[0] === '4') return 'visa';
    if (/^62/.test(s) || /^81/.test(s)) return 'unionpay';
    var first2 = +s.slice(0, 2);
    var first4 = +s.slice(0, 4);
    if (s.length >= 2 && ((first2 >= 51 && first2 <= 55) || (first4 >= 2221 && first4 <= 2720))) return 'mastercard';
    return 'generic';
  }

  function formatNumber(raw) {
    var s = digits(raw).slice(0, 19);
    return s.replace(/(.{4})/g, '$1 ').trim();
  }

  function brandLabel(b) {
    return b === 'visa' ? 'Visa' : b === 'unionpay' ? '银联 UnionPay' : b === 'mastercard' ? 'Mastercard' : '银行卡';
  }

  var METAL_SKINS = ['titanium', 'onyx', 'steelblue', 'bronze'];

  function isMetalSkin(skin) {
    return METAL_SKINS.indexOf(skin) >= 0;
  }

  function skinClass(skin) {
    var flat = ['yellow', 'ice', 'pink', 'lime', 'mint', 'paper', 'ink'];
    if (isMetalSkin(skin)) return 'nb-bcard-face--metal nb-bcard-face--' + skin;
    return flat.indexOf(skin) >= 0 ? 'nb-bcard-face--' + skin : 'nb-bcard-face--yellow';
  }

  /* 生成一张完整卡片（含正反两面）的 HTML */
  function cardHTML(card, opts) {
    opts = opts || {};
    var skin = skinClass(card.skin);
    var brand = card.brand || detectBrand(card.number);
    var id = opts.id ? ' id="' + esc(opts.id) + '"' : '';
    var extraClass = opts.className ? ' ' + esc(opts.className) : '';
    var rawDigits = digits(card.number);
    var hasNumber = rawDigits.length > 0 || !!card.numberMasked;

    // 未输入时按 4 位等宽占位符逐格提示，不再出现末尾四个 0000
    var numDisplay;
    if (card.numberMasked) {
      numDisplay = esc(card.numberMasked);
    } else if (rawDigits.length) {
      numDisplay = formatNumber(rawDigits);
    } else {
      numDisplay = '•••• •••• •••• ••••';
    }

    var bankName = card.bank || '星川银行';
    var showCvv = card.cvvHidden === false || opts.cvvHidden === false;

    return '' +
      '<div class="nb-bcard-wrap' + extraClass + (card.status === 'frozen' ? ' is-frozen' : '') + '"' + id + ' data-card-root>' +
        '<div class="nb-bcard-inner">' +
          '<div class="nb-bcard-face nb-bcard-face--front ' + skin + '">' +
            '<div>' +
              '<div class="nb-bcard-top">' +
                '<span class="nb-bcard-bank"><span class="nb-bcard-bank-mark">' + esc((card.bankMark || bankName).charAt(0)) + '</span><span class="nb-bcard-bank-name">' + esc(bankName) + '</span></span>' +
                '<span class="nb-bcard-tier">' + esc(card.tier || (brand === 'unionpay' ? '银联卡' : brand === 'visa' ? 'Visa 信用卡' : brand === 'mastercard' ? '万事达信用卡' : '银行卡')) + '</span>' +
              '</div>' +
              '<div class="nb-bcard-chip-row">' +
                '<span class="nb-bcard-chip">' + CHIP_SVG + '</span>' +
                NFC_SVG +
              '</div>' +
            '</div>' +
            '<div class="nb-bcard-number' + (hasNumber ? '' : ' is-placeholder') + '" data-role="number">' + numDisplay + '</div>' +
            '<div class="nb-bcard-bottom">' +
              '<div class="nb-bcard-col">' +
                '<span class="nb-bcard-meta-label">持卡人</span>' +
                '<div class="nb-bcard-holder" data-role="holder">' + esc(card.holder || 'YOUR NAME') + '</div>' +
              '</div>' +
              '<div class="nb-bcard-col">' +
                '<span class="nb-bcard-meta-label">有效期</span>' +
                '<div class="nb-bcard-expiry" data-role="expiry">' + esc(card.expiry || 'MM/YY') + '</div>' +
              '</div>' +
              '<div class="nb-bcard-brand" data-role="brand">' + (BRAND_SVG[brand] || '') + '</div>' +
            '</div>' +
            '<div class="nb-bcard-frozen-veil"><span class="nb-bcard-freeze-stamp">已冻结</span></div>' +
          '</div>' +
          '<div class="nb-bcard-face nb-bcard-face--back ' + skin + '" aria-hidden="' + (opts.backAriaHidden === false ? 'false' : 'true') + '">' +
            '<div class="nb-bcard-magstripe"></div>' +
            '<div class="nb-bcard-sign-strip">' +
              '<div class="nb-bcard-sign">' + SIGN_SVG + '</div>' +
              '<div class="nb-bcard-cvv-box" data-role="cvvbox"><span data-role="cvv">' + (showCvv && card.cvv ? esc(card.cvv) : '•••') + '</span></div>' +
            '</div>' +
            '<p class="nb-bcard-back-note">本卡为设计演示卡样，不具备真实支付功能。</p>' +
            '<div class="nb-bcard-back-foot"><span>' + esc(bankName) + '</span><span>' + esc(brandLabel(brand)) + '</span></div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* 缩略小卡（卡包列表、收银台付款方式左侧）：金属皮肤画出斜切反光与银/金芯片 */
  function miniCardSVG(skin) {
    var bg = {
      yellow: '#ffdb33', ice: '#a8d8ff', pink: '#ff90e8',
      lime: '#aafc3d', mint: '#7bed9f', paper: '#fffdf7', ink: '#1c1c1f',
      titanium: '#4e5560', onyx: '#212228', steelblue: '#28476e', bronze: '#5a3b26'
    }[skin] || '#ffdb33';
    var metal = isMetalSkin(skin);
    var chipFill = skin === 'onyx' || skin === 'bronze' ? '#e6c168' : metal ? '#d9dee7' : '#f4c44e';
    var lineColor = skin === 'onyx' || skin === 'bronze' ? '#f0d28a' : metal ? '#eef2f8' : '#000';
    var sheen = metal
      ? '<path d="M2 18 L22 2 H32 L8 30 H2 Z" fill="#ffffff" opacity="0.14"/><path d="M32 2 H39 L13 30 H9 Z" fill="#ffffff" opacity="0.07"/>'
      : '';
    return '<svg viewBox="0 0 50 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<rect x="1.2" y="1.2" width="47.6" height="29.6" rx="5" fill="' + bg + '" stroke="#000" stroke-width="2.4"/>' +
      sheen +
      '<rect x="6" y="6" width="10" height="8" rx="1.8" fill="' + chipFill + '" stroke="#000" stroke-width="1.5"/>' +
      '<line x1="6" y1="22" x2="26" y2="22" stroke="' + lineColor + '" stroke-width="2" stroke-linecap="round" opacity="0.8"/>' +
      '<circle cx="37" cy="22" r="3.5" fill="#eb001b"/>' +
      '<circle cx="42" cy="22" r="3.5" fill="#f79e1b"/>' +
    '</svg>';
  }

  /* 轻提示 */
  function toast(text) {
    var region = document.getElementById('nb-toast-region');
    if (!region) {
      region = document.createElement('div');
      region.id = 'nb-toast-region';
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
      region.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:100;display:grid;gap:10px;max-width:calc(100vw - 40px);';
      document.body.appendChild(region);
    }
    var el = document.createElement('div');
    el.className = 'nb-toast-item';
    el.style.cssText = 'padding:12px 18px;border:2px solid #000;border-radius:6px;background:#fff;color:#000;font-size:14px;font-weight:700;box-shadow:4px 4px 0 #000;';
    el.textContent = text;
    /* 同屏最多保留 3 条轻提示，超出时移除最早的，避免连续操作挡住半屏 */
    while (region.children.length >= 3) {
      region.removeChild(region.firstElementChild);
    }
    region.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
  }

  /* ---- 页面初始化：静态示例与交互场景 ------------------------------- */
  document.addEventListener('DOMContentLoaded', function () {
    /* 0. 回填静态 HTML 中的芯片与品牌图标占位，并自动补齐缺失的冻结遮罩层 */
    document.querySelectorAll('[data-chip]:empty').forEach(function (el) { el.innerHTML = CHIP_SVG; });
    document.querySelectorAll('[data-brand]').forEach(function (el) {
      var b = el.getAttribute('data-brand');
      el.innerHTML = BRAND_SVG[b] || '';
    });
    document.querySelectorAll('.nb-bcard-wrap').forEach(function (wrap) {
      var front = wrap.querySelector('.nb-bcard-face--front');
      if (front && !front.querySelector('.nb-bcard-frozen-veil')) {
        var veil = document.createElement('div');
        veil.className = 'nb-bcard-frozen-veil';
        veil.innerHTML = '<span class="nb-bcard-freeze-stamp">已冻结</span>';
        front.appendChild(veil);
      }
    });

    /* 通用：翻转按钮 */
    document.querySelectorAll('[data-flip-target]').forEach(function (btn) {
      var target = document.getElementById(btn.getAttribute('data-flip-target'));
      if (!target) return;
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', function () {
        var flipped = target.classList.toggle('is-flipped');
        btn.setAttribute('aria-pressed', String(flipped));
        var label = btn.getAttribute('data-label');
        if (label) btn.textContent = flipped ? btn.getAttribute('data-label-back') || '翻回正面' : label;
      });
    });

    /* 通用：冻结按钮（静态展示卡） */
    document.querySelectorAll('[data-freeze-toggle]').forEach(function (btn) {
      var target = document.getElementById(btn.getAttribute('data-freeze-toggle'));
      if (!target) return;
      btn.addEventListener('click', function () {
        var frozen = target.classList.toggle('is-frozen');
        btn.textContent = frozen ? '解冻卡片' : '冻结卡片';
        btn.setAttribute('aria-pressed', String(frozen));
        toast(frozen ? '卡片已冻结：暂停非柜面交易' : '卡片已解冻：恢复正常支付');
      });
    });

    /* =====================================================================
       场景 A · 交互卡包
    ===================================================================== */
    var walletCards = [
      { id: 'w1', bank: '星川银行', bankMark: '星', tier: '信用卡 · 白金', skin: 'yellow', number: '6228480096307415', holder: 'LIN XIAOMAN', expiry: '09/29', status: 'active', isDefault: true, brand: 'unionpay' },
      { id: 'w2', bank: '远山银行', bankMark: '远', tier: '全币种 Visa', skin: 'ice', number: '4111800096307419', holder: 'LIN XIAOMAN', expiry: '12/28', status: 'active', isDefault: false, brand: 'visa' },
      { id: 'w3', bank: '海岬银行', bankMark: '海', tier: 'World 黑金', skin: 'onyx', number: '5555444496307412', holder: 'LIN XIAOMAN', expiry: '04/30', status: 'frozen', isDefault: false, brand: 'mastercard' },
      { id: 'w4', bank: '星川银行', bankMark: '星', tier: '储蓄卡', skin: 'pink', number: '6217003896307410', holder: 'LIN XIAOMAN', expiry: '06/31', status: 'active', isDefault: false, brand: 'unionpay' }
    ];
    var activeWalletId = 'w1';
    var walletListEl = document.getElementById('wallet-list');
    var walletStageEl = document.getElementById('wallet-stage-card');
    var walletInfoEl = document.getElementById('wallet-detail-info');
    var btnWalletDefault = document.getElementById('btn-wallet-default');
    var btnWalletFreeze = document.getElementById('btn-wallet-freeze');
    var btnWalletFlip = document.getElementById('btn-wallet-flip');
    var btnWalletRemove = document.getElementById('btn-wallet-remove');


    function getActiveWalletCard() {
      return walletCards.find(function (c) { return c.id === activeWalletId; }) || null;
    }

    function renderWalletList() {
      if (!walletListEl) return;
      if (walletCards.length === 0) {
        walletListEl.innerHTML = '<div class="nb-alert nb-alert--info" style="font-size:13px;">卡包还是空的，可以在下方「绑卡表单」添加一张演示卡。</div>';
        return;
      }
      walletListEl.innerHTML = walletCards.map(function (c) {
        var last4 = digits(c.number).slice(-4);
        var selected = c.id === activeWalletId;
        return '<button type="button" class="nb-wallet-item" role="option" aria-selected="' + selected + '" data-wallet-id="' + esc(c.id) + '">' +
          '<span class="nb-wallet-mini">' + miniCardSVG(c.skin) + '</span>' +
          '<span class="nb-wallet-info">' +
            '<span class="nb-wallet-bank">' + esc(c.bank) + ' · ' + esc(c.tier.split(' · ')[0]) + '</span>' +
            '<span class="nb-wallet-sub">•••• ' + last4 + '</span>' +
          '</span>' +
          '<span class="nb-wallet-badges">' +
            (c.isDefault ? '<span class="nb-badge nb-badge--ink">默认</span>' : '') +
            (c.status === 'frozen' ? '<span class="nb-badge" style="background:#fee2e2;color:#991b1b;">已冻结</span>' : '') +
          '</span>' +
        '</button>';
      }).join('');
    }

    function renderWalletStage(keepFlip) {
      if (!walletStageEl) return;
      var c = getActiveWalletCard();
      if (!c) {
        walletStageEl.innerHTML = '<div class="nb-card nb-card--flat" style="padding:28px;width:100%;max-width:380px;border-style:dashed;"><p style="font-weight:700;">未选中卡片</p><p class="nb-help" style="margin-top:6px;">从左侧选择一张卡，或在下方绑卡表单添加新卡。</p></div>';
        if (walletInfoEl) walletInfoEl.innerHTML = '';
        [btnWalletDefault, btnWalletFreeze, btnWalletFlip, btnWalletRemove].forEach(function (b) { if (b) b.disabled = true; });
        return;
      }
      var wasFlipped = keepFlip && walletStageEl.firstElementChild && walletStageEl.firstElementChild.classList.contains('is-flipped');
      walletStageEl.innerHTML = cardHTML(c, { numberMasked: '•••• •••• •••• ' + digits(c.number).slice(-4), cvvHidden: false }) +
        (c.status === 'frozen' ? '' : '');
      var wrap = walletStageEl.querySelector('[data-card-root]');
      // 真实卡包里卡面展示掩码卡号，但卡背签名可见；为了演示卡背完整体验，背面 CVV 显示真实演示值
      if (wasFlipped) {
        wrap.classList.add('is-flipped');
      }
      if (btnWalletDefault) {
        btnWalletDefault.disabled = !!c.isDefault;
        btnWalletDefault.textContent = c.isDefault ? '已是默认支付卡' : '设为默认卡';
      }
      if (btnWalletFreeze) {
        btnWalletFreeze.textContent = c.status === 'frozen' ? '解冻此卡' : '临时冻结';
        btnWalletFreeze.setAttribute('aria-pressed', String(c.status === 'frozen'));
      }
      if (btnWalletFlip) { btnWalletFlip.disabled = false; btnWalletFlip.setAttribute('aria-pressed', String(!!wasFlipped)); }
      if (btnWalletRemove) btnWalletRemove.disabled = false;
      if (walletInfoEl) {
        walletInfoEl.innerHTML =
          '<div class="row" style="gap:8px;flex-wrap:wrap;">' +
            '<span class="nb-badge" style="background:#f4f4f5;">' + brandLabel(c.brand) + '</span>' +
            '<span class="nb-badge" style="background:#f4f4f5;">有效期 ' + esc(c.expiry) + '</span>' +
            '<span class="nb-badge" style="background:' + (c.status === 'frozen' ? '#fee2e2' : '#dcfce7') + ';color:' + (c.status === 'frozen' ? '#991b1b' : '#166534') + ';">' + (c.status === 'frozen' ? '已冻结' : '状态正常') + '</span>' +
          '</div>';
      }
    }

    function refreshWallet(keepFlip) {
      renderWalletList();
      renderWalletStage(keepFlip);
    }

    if (walletListEl) {
      walletListEl.setAttribute('role', 'listbox');
      walletListEl.setAttribute('aria-label', '我的银行卡列表');
      walletListEl.addEventListener('click', function (e) {
        var item = e.target.closest('[data-wallet-id]');
        if (!item) return;
        activeWalletId = item.getAttribute('data-wallet-id');
        refreshWallet(false);
      });
    }
    if (btnWalletDefault) btnWalletDefault.addEventListener('click', function () {
      var c = getActiveWalletCard();
      if (!c) return;
      walletCards.forEach(function (x) { x.isDefault = x.id === c.id; });
      refreshWallet(true);
      toast('已将「' + c.bank + ' 尾号 ' + digits(c.number).slice(-4) + '」设为默认支付卡');
    });
    if (btnWalletFreeze) btnWalletFreeze.addEventListener('click', function () {
      var c = getActiveWalletCard();
      if (!c) return;
      c.status = c.status === 'frozen' ? 'active' : 'frozen';
      var keepFlipped = walletStageEl.firstElementChild && walletStageEl.firstElementChild.classList.contains('is-flipped');
      refreshWallet(true);
      var w = walletStageEl.querySelector('[data-card-root]');
      if (w) w.classList.toggle('is-flipped', keepFlipped);
      renderWalletList();
      toast(c.status === 'frozen' ? '已临时冻结：线上与刷卡支付将暂停' : '已解冻：卡片恢复正常使用');
    });
    if (btnWalletFlip) btnWalletFlip.addEventListener('click', function () {
      var w = walletStageEl.querySelector('[data-card-root]');
      if (!w) return;
      var flipped = w.classList.toggle('is-flipped');
      btnWalletFlip.setAttribute('aria-pressed', String(flipped));
      // 翻回正面时 CVV 掩码恢复安全默认（每次翻回再翻出仍显示演示值，仅视觉）
    });
    if (btnWalletRemove) btnWalletRemove.addEventListener('click', function () {
      var c = getActiveWalletCard();
      if (!c) return;
      var idx = walletCards.findIndex(function (x) { return x.id === c.id; });
      walletCards.splice(idx, 1);
      if (walletCards.length > 0) activeWalletId = walletCards[Math.max(0, idx - 1)].id;
      refreshWallet(false);
      toast('已从卡包移除「' + c.bank + ' •••• ' + digits(c.number).slice(-4) + '」');
    });

    refreshWallet(false);

    /* =====================================================================
       场景 B · 收银台选卡与分期
    ===================================================================== */
    var cashierMethods = [
      { id: 'pm1', name: '星川银行 · 银联信用卡', last4: '7415', type: 'credit', skin: 'yellow', brand: 'unionpay', balanceText: '可用额度 ¥48,000', balance: 48000, allowInstallment: true },
      { id: 'pm2', name: '远山银行 · Visa 全币种', last4: '7419', type: 'credit', skin: 'titanium', brand: 'visa', balanceText: '可用额度 ¥26,500', balance: 26500, allowInstallment: true },
      { id: 'pm3', name: '星川银行 · 银联储蓄卡', last4: '7410', type: 'debit', skin: 'pink', brand: 'unionpay', balanceText: '活期余额 ¥860（余额不足）', balance: 860, allowInstallment: false },
      { id: 'pm4', name: '海岬银行 · Mastercard', last4: '7412', type: 'credit', skin: 'steelblue', brand: 'mastercard', balanceText: '卡已临时冻结', balance: 0, allowInstallment: true, frozen: true }
    ];
    var ORDER_PRINCIPAL = 1200;
    var INSTALLMENT_PLANS = [
      { months: 1, label: '全额支付', sub: '免手续费', rate: 0 },
      { months: 3, label: '分 3 期', sub: '月费率 0.5%', rate: 0.015 },
      { months: 6, label: '分 6 期', sub: '月费率 0.45%', rate: 0.027 },
      { months: 12, label: '分 12 期', sub: '月费率 0.4%', rate: 0.048 }
    ];
    var payMethodsEl = document.getElementById('pay-methods');
    var installmentGridEl = document.getElementById('installment-grid');
    var summaryBoxEl = document.getElementById('cashier-summary');
    var btnPayNow = document.getElementById('btn-pay-now');
    var btnPayReset = document.getElementById('btn-pay-reset');
    var cashierResultEl = document.getElementById('cashier-result');
    var installmentHintEl = document.getElementById('installment-hint');
    var cashierState = { method: 'pm1', months: 1, paying: false };

    function selectedMethod() {
      return cashierMethods.find(function (m) { return m.id === cashierState.method; });
    }

    function renderPayMethods() {
      if (!payMethodsEl) return;
      payMethodsEl.innerHTML = cashierMethods.map(function (m) {
        var checked = m.id === cashierState.method;
        return '<label class="nb-pay-option' + (m.frozen ? ' is-frozen' : '') + '">' +
          '<input type="radio" name="pay-method" value="' + m.id + '"' + (checked ? ' checked' : '') + (m.frozen ? ' disabled' : '') + ' />' +
          '<span class="nb-pay-thumb">' + miniCardSVG(m.skin) + '</span>' +
          '<span class="nb-pay-info">' +
            '<span class="nb-pay-title">' + esc(m.name) + '（' + m.last4 + '）' + (m.frozen ? '<span class="nb-badge" style="background:#fee2e2;color:#991b1b;">已冻结</span>' : '') + '</span>' +
            '<span class="nb-pay-sub">' + esc(m.balanceText) + '</span>' +
          '</span>' +
          (m.frozen
            ? '<span class="nb-badge" style="background:#e4e4e7;color:#52525b;">暂停交易</span>'
            : (m.type === 'credit' ? '<span class="nb-badge" style="background:#f4f4f5;">支持分期</span>' : '<span class="nb-badge" style="background:#f4f4f5;">全额扣款</span>')) +
        '</label>';
      }).join('');
    }

    function renderInstallments() {
      var m = selectedMethod();
      if (!installmentGridEl || !m) return;
      installmentGridEl.innerHTML = INSTALLMENT_PLANS.map(function (p) {
        var disabled = !m.allowInstallment && p.months > 1;
        var monthly = p.months === 1 ? ORDER_PRINCIPAL : (ORDER_PRINCIPAL * (1 + p.rate)) / p.months;
        var checked = cashierState.months === p.months;
        return '<label class="nb-installment" style="' + (disabled ? 'opacity:0.45;cursor:not-allowed;' : '') + '">' +
          '<input type="radio" name="installment" value="' + p.months + '"' + (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + ' />' +
          '<span><strong>' + p.label + '</strong><small>每期 ¥' + monthly.toFixed(2) + ' · ' + p.sub + '</small></span>' +
        '</label>';
      }).join('');

      if (installmentHintEl) {
        installmentHintEl.textContent = m.allowInstallment ? '信用卡分期由发卡行收取手续费，还款日自动扣款。' : '储蓄卡仅支持一次性全额扣款，已自动切回全额支付。';
      }
    }

    function renderCashierSummary() {
      var m = selectedMethod();
      if (!m || !summaryBoxEl) return;
      var p = INSTALLMENT_PLANS.find(function (x) { return x.months === cashierState.months; });
      var fee = ORDER_PRINCIPAL * p.rate;
      var perMonth = (ORDER_PRINCIPAL + fee) / p.months;
      var enough = m.balance >= (p.months === 1 ? ORDER_PRINCIPAL + fee : perMonth);

      var alertHtml = '';
      if (!enough) {
        alertHtml = '<div class="nb-alert nb-alert--danger" style="margin-top:14px;padding:12px;"><div><strong>余额不足：</strong>' + esc(m.name) + '当前可用余额 ¥' + m.balance + '，不足以支付' + (p.months === 1 ? '全款' : '本期款项') + '。请换卡后重试。</div></div>';
      }

      summaryBoxEl.innerHTML =
        '<div class="nb-order-line"><span>支付方式</span><strong>' + esc(m.name.split(' · ')[0]) + ' (' + m.last4 + ')</strong></div>' +
        '<div class="nb-order-line"><span>付款方式</span><strong>' + (p.months === 1 ? '一次性全额' : '信用卡分 ' + p.months + ' 期') + '</strong></div>' +
        '<div class="nb-order-line"><span>' + (p.months === 1 ? '本期扣款' : '每期应还（共 ' + p.months + ' 期）') + '</span><strong class="nb-num">¥' + perMonth.toFixed(2) + '</strong></div>' +
        '<div class="nb-order-line"><span>分期手续费</span><span class="nb-num">' + (fee === 0 ? '免手续费' : '共 ¥' + fee.toFixed(2)) + '</span></div>' +
        '<div class="nb-order-total"><span>商品应付总额</span><span class="nb-num">¥' + (ORDER_PRINCIPAL + fee).toFixed(2) + '</span></div>' +
        alertHtml;

      if (btnPayNow && !cashierState.paying) {
        btnPayNow.disabled = !enough;
        btnPayNow.textContent = enough
          ? (p.months === 1 ? '确认支付 ¥' + perMonth.toFixed(2) : '确认分期并支付首期 ¥' + perMonth.toFixed(2))
          : '请更换支付方式';
      }
    }

    if (payMethodsEl) {
      payMethodsEl.addEventListener('change', function (e) {
        if (e.target.name !== 'pay-method') return;
        cashierState.method = e.target.value;
        var m = selectedMethod();
        if (!m.allowInstallment && cashierState.months > 1) cashierState.months = 1;
        if (cashierResultEl) cashierResultEl.innerHTML = '';
        renderInstallments();
        renderCashierSummary();
      });
    }
    if (installmentGridEl) {
      installmentGridEl.addEventListener('change', function (e) {
        if (e.target.name !== 'installment') return;
        cashierState.months = Number(e.target.value);
        renderInstallments();
        renderCashierSummary();
      });
    }
    if (btnPayNow) {
      btnPayNow.addEventListener('click', function () {
        if (cashierState.paying) return;
        cashierState.paying = true;
        btnPayNow.disabled = true;
        btnPayNow.textContent = '正在向发卡行发起扣款…';
        if (cashierResultEl) cashierResultEl.innerHTML = '';
        setTimeout(function () {
          cashierState.paying = false;
          var m = selectedMethod();
          var p = INSTALLMENT_PLANS.find(function (x) { return x.months === cashierState.months; });
          var amount = (ORDER_PRINCIPAL * (1 + p.rate)) / p.months;
          var serial = '20261225' + String(Math.floor(100000 + Math.random() * 899999));
          btnPayNow.textContent = '重新支付（演示）';
          btnPayNow.disabled = false;
          if (cashierResultEl) {
            cashierResultEl.innerHTML =
              '<div class="nb-alert nb-alert--success" role="status"><div>' +
                '<div class="nb-alert__title">支付成功 · 已出票</div>' +
                '<div>卡号尾号 ' + m.last4 + ' 完成' + (p.months === 1 ? '全额' : '分期首期') + '扣款 ¥' + amount.toFixed(2) + '。</div>' +
                '<div class="nb-num" style="margin-top:4px;font-size:12px;">交易流水号：' + serial + '</div>' +
              '</div></div>';
          }
          toast('支付成功！交易流水号 ' + serial);
        }, 650);
      });
    }
    if (btnPayReset) {
      btnPayReset.addEventListener('click', function () {
        cashierState = { method: 'pm1', months: 1, paying: false };
        if (cashierResultEl) cashierResultEl.innerHTML = '';
        renderPayMethods();
        renderInstallments();
        renderCashierSummary();
        toast('收银台已复位为初始状态');
      });
    }
    renderPayMethods();
    renderInstallments();
    renderCashierSummary();

    /* =====================================================================
       场景 C · 实时预览绑卡表单
    ===================================================================== */
    var bindForm = document.getElementById('bind-card-form');
    var fHolder = document.getElementById('f-holder');
    var fNumber = document.getElementById('f-number');
    var fExp = document.getElementById('f-exp');
    var fCvv = document.getElementById('f-cvv');
    var fBank = document.getElementById('f-bank');
    var livePreviewEl = document.getElementById('bind-card-preview');
    var brandInputBadge = document.getElementById('input-brand-badge');
    var binHintEl = document.getElementById('bin-hint');
    var formAlertEl = document.getElementById('bind-alert');
    var currentSkin = 'yellow';

    function readFormCard() {
      var raw = digits(fNumber ? fNumber.value : '');
      var brand = detectBrand(raw);
      return {
        bank: (fBank && fBank.value.trim()) || '星川银行',
        bankMark: ((fBank && fBank.value.trim()) || '星川银行').charAt(0),
        tier: brand === 'visa' ? 'Visa 信用卡' : brand === 'mastercard' ? '万事达信用卡' : brand === 'unionpay' ? '银联卡' : '银行卡',
        skin: currentSkin,
        number: raw,
        holder: (fHolder && fHolder.value.trim()) || 'YOUR NAME',
        expiry: (fExp && fExp.value) || 'MM/YY',
        cvv: digits(fCvv ? fCvv.value : ''),
        brand: brand
      };
    }

    function renderLiveCard() {
      if (!livePreviewEl) return;
      var prev = livePreviewEl.querySelector('[data-card-root]');
      var flipped = prev && prev.classList.contains('is-flipped');
      var focused = prev && prev.classList.contains('is-focused');
      var c = readFormCard();
      livePreviewEl.innerHTML = cardHTML(c, { cvvHidden: false });
      var wrap = livePreviewEl.querySelector('[data-card-root]');
      if (flipped) wrap.classList.add('is-flipped');
      if (focused) wrap.classList.add('is-focused');
      var cvvBox = wrap.querySelector('[data-role="cvvbox"]');
      if (cvvBox && document.activeElement === fCvv) cvvBox.classList.add('is-highlight');

      if (brandInputBadge) {
        brandInputBadge.innerHTML = BRAND_SVG[c.brand] || '';
        brandInputBadge.style.display = c.brand === 'generic' ? 'none' : '';
      }
      if (binHintEl) {
        var len = digits(fNumber.value).length;
        if (len === 0) binHintEl.textContent = '支持 Visa（4 开头）、银联（62 开头）、Mastercard（5 开头），自动识别卡组织。';
        else if (c.brand === 'generic') binHintEl.textContent = '已输入 ' + len + ' 位数字，暂未识别出卡组织（可继续输入试试）。';
        else binHintEl.textContent = '已识别为 ' + brandLabel(c.brand) + ' · 当前 ' + len + ' 位 · ' + (luhn(fNumber.value) ? 'Luhn 校验通过 ✓' : '位数未满或校验位未对齐');
      }
    }

    if (fNumber) {
      fNumber.addEventListener('input', function () {
        var pos = fNumber.selectionStart;
        var before = fNumber.value;
        fNumber.value = formatNumber(fNumber.value);
        var added = fNumber.value.length - before.length;
        try { fNumber.setSelectionRange(pos + (added > 0 ? added : 0), pos + (added > 0 ? added : 0)); } catch (e) {}
        fNumber.removeAttribute('aria-invalid');
        renderLiveCard();
      });
      fNumber.addEventListener('focus', function () {
        renderLiveCard();
        var w = livePreviewEl.querySelector('[data-card-root]');
        if (w) w.classList.add('is-focused');
      });
      fNumber.addEventListener('blur', function () {
        var w = livePreviewEl.querySelector('[data-card-root]');
        if (w) w.classList.remove('is-focused');
      });
    }

    if (fExp) {
      fExp.addEventListener('input', function () {
        var d = digits(fExp.value).slice(0, 4);
        if (d.length === 1 && +d > 1) d = '0' + d;
        fExp.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
        fExp.removeAttribute('aria-invalid');
        renderLiveCard();
      });
    }

    if (fCvv) {
      fCvv.addEventListener('input', function () {
        fCvv.value = digits(fCvv.value).slice(0, 4);
        fCvv.removeAttribute('aria-invalid');
        renderLiveCard();
      });
      fCvv.addEventListener('focus', flipToCvv);
      fCvv.addEventListener('focusin', flipToCvv);
      function flipToCvv() {
        if (document.activeElement !== fCvv) return;
        renderLiveCard();
        var w = livePreviewEl.querySelector('[data-card-root]');
        if (w) w.classList.add('is-flipped');
      }
      fCvv.addEventListener('blur', function () {
        var w = livePreviewEl.querySelector('[data-card-root]');
        if (w) { w.classList.remove('is-flipped'); w.classList.remove('is-focused'); }
      });
    }

    [fHolder, fBank].forEach(function (el) {
      if (el) el.addEventListener('input', function () {
        el.removeAttribute('aria-invalid');
        renderLiveCard();
      });
    });

    document.querySelectorAll('[data-skin-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentSkin = btn.getAttribute('data-skin-pick');
        document.querySelectorAll('[data-skin-pick]').forEach(function (b) {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        renderLiveCard();
      });
    });

    /* 金属展示区的「在绑卡表单试用」：切换皮肤并滚到绑卡区 */
    document.querySelectorAll('[data-try-skin]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var skin = btn.getAttribute('data-try-skin');
        var targetBtn = document.querySelector('[data-skin-pick="' + skin + '"]');
        if (targetBtn) targetBtn.click();
        var sec = document.getElementById('bind-demo');
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    function checkExpiry(val) {
      var m = /^(\d{2})\/(\d{2})$/.exec(val);
      if (!m) return false;
      var mm = +m[1], yy = +m[2];
      if (mm < 1 || mm > 12) return false;
      var now = new Date();
      var fullYear = 2000 + yy;
      var curY = now.getFullYear(), curM = now.getMonth() + 1;
      return fullYear > curY || (fullYear === curY && mm >= curM);
    }

    if (bindForm) {
      bindForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var errors = [];
        var raw = digits(fNumber.value);
        var brand = detectBrand(raw);
        var validLen = brand === 'unionpay' ? (raw.length >= 16 && raw.length <= 19) : raw.length === 16;

        if (!fHolder.value.trim() || fHolder.value.trim().length < 2) {
          errors.push('请填写持卡人姓名（至少 2 个字符）。');
          fHolder.setAttribute('aria-invalid', 'true');
        }
        if (!luhn(raw) || !validLen) {
          errors.push('卡号未通过校验：请核对位数与最后 1 位校验码（演示卡号见下方示例按钮）。');
          fNumber.setAttribute('aria-invalid', 'true');
        }
        if (!checkExpiry(fExp.value)) {
          errors.push('有效期格式应为 MM/YY，且不能早于当前月份（2026 年 12 月之后）。');
          fExp.setAttribute('aria-invalid', 'true');
        }
        var cvvLen = brand === 'visa' || brand === 'mastercard' || brand === 'unionpay' ? 3 : 3;
        if (fCvv.value.length !== cvvLen) {
          errors.push('CVV 安全码应为卡背签名栏旁的 ' + cvvLen + ' 位数字。');
          fCvv.setAttribute('aria-invalid', 'true');
        }

        if (errors.length > 0) {
          formAlertEl.innerHTML =
            '<div class="nb-alert nb-alert--danger" role="alert" id="bind-error-box"><div>' +
              '<div class="nb-alert__title">还有 ' + errors.length + ' 项信息需要修改</div>' +
              '<ul style="margin:6px 0 0;padding-left:18px;">' + errors.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
            '</div></div>';
          var firstInvalid = bindForm.querySelector('[aria-invalid="true"]');
          if (firstInvalid) firstInvalid.focus();
          renderLiveCard();
          return;
        }

        var card = readFormCard();
        card.id = 'w' + Date.now();
        card.holder = card.holder.toUpperCase();
        card.status = 'active';
        card.isDefault = walletCards.length === 0;
        walletCards.unshift(card);
        activeWalletId = card.id;
        refreshWallet(false);

        formAlertEl.innerHTML =
          '<div class="nb-alert nb-alert--success" role="status"><div>' +
            '<div class="nb-alert__title">绑卡成功 · 已加入上方卡包</div>' +
            '<div>' + esc(card.bank) + ' ' + esc(brandLabel(brand)) + '（尾号 ' + raw.slice(-4) + '）已收入卡包并自动选中。</div>' +
          '</div></div>';
        formAlertEl.innerHTML += '<a class="nb-btn nb-btn--sm nb-btn--neutral" href="#wallet-demo" style="margin-top:12px;">去上方卡包查看这张卡</a>';

        // 重置 CVV 但保留卡号便于对照卡面
        fCvv.value = '';
        toast('绑卡成功，已自动收入卡包（尾号 ' + raw.slice(-4) + '）');
        renderLiveCard();
      });

      /* 一键填入演示卡号按钮 */
      document.querySelectorAll('[data-fill-demo]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          fNumber.value = formatNumber(btn.getAttribute('data-fill-demo'));
          fHolder.value = 'LIN XIAOMAN';
          fExp.value = '09/29';
          fCvv.value = '368';
          fBank.value = btn.getAttribute('data-bank') || '星川银行';
          [fNumber, fHolder, fExp, fCvv].forEach(function (el) { el.removeAttribute('aria-invalid'); });
          if (formAlertEl) formAlertEl.innerHTML = '';
          renderLiveCard();
          toast('已填入 ' + btn.getAttribute('data-label') + ' 演示卡号（真实 Luhn 可过校验）');
        });
      });
    }

    renderLiveCard();
  });

  window.NBCard = {
    brandSVG: function (b) { return BRAND_SVG[b] || ''; },
    chipSVG: CHIP_SVG,
    luhn: luhn,
    detectBrand: detectBrand,
    formatNumber: formatNumber,
    cardHTML: cardHTML
  };
})();
