# 模块系列 02 · 银行卡 UI（Bank Card Kit）

一套零依赖的银行卡前端模块：包含 ISO ID-1 真实比例卡面/卡背、Visa / 中国银联 UnionPay / Mastercard 纯 SVG 标识、BIN 自动识别、真实 Luhn 校验、3D 翻卡、冻结印章、交互卡包、收银台选卡分期与绑卡实时预览表单。

## 快速使用

在 HTML 中引入（顺序不能错：`tokens` → `base.css` → `bank-card.css`，脚本放 `</body>` 前）：

```html
<link rel="stylesheet" href="tokens/candy.css" />
<link rel="stylesheet" href="styles/base.css" />
<link rel="stylesheet" href="components/bank-card/bank-card.css" />

<!-- 把 id 填在 nb-bcard-wrap 上，JS 会自动渲染芯片与品牌图标 -->
<script src="components/bank-card/bank-card.js"></script>
```

## 文件说明

| 文件 | 作用 | 是否必须 |
| --- | --- | --- |
| `bank-card.css` | 卡片本体 `.nb-bcard-*`、卡包 `.nb-wallet-*`、收银台 `.nb-pay-*`、绑卡表单布局样式 | 必须 |
| `bank-card.js` | 卡组织 SVG、芯片 SVG、Luhn/BIN 校验、翻转、冻结、卡包、收银台、绑卡表单逻辑 | 动态交互必须 |
| `index.html` | 完整预览页（基础卡面、深色金属卡面、色板、卡包、收银台、绑卡 6 个演示区块），双击即可打开 | 仅演示 |

预览页特有的样式（卡片陈列纸纹底板 `.skin-card` 等）写在 `index.html` 的 `<style>` 里，不属于组件本体。

## 卡片 DOM 结构

一张卡的最小结构（`style` 皮肤类任选其一，卡组织放在 `data-brand` 或 JS 里自动渲染）：

```html
<div class="nb-bcard-wrap" id="my-card">
  <div class="nb-bcard-inner">
    <div class="nb-bcard-face nb-bcard-face--front nb-bcard-face--yellow">
      <div>
        <div class="nb-bcard-top">
          <span class="nb-bcard-bank"><span class="nb-bcard-bank-mark">星</span>星川银行</span>
          <span class="nb-bcard-tier">白金信用卡</span>
        </div>
        <div class="nb-bcard-chip-row">
          <span class="nb-bcard-chip" data-chip></span>
          <!-- 可选：NFC 闪付波纹 SVG -->
        </div>
      </div>
      <div class="nb-bcard-number">6228 4800 9630 7415</div>
      <div class="nb-bcard-bottom">
        <div class="nb-bcard-col">
          <span class="nb-bcard-meta-label">持卡人</span>
          <div class="nb-bcard-holder">LIN XIAOMAN</div>
        </div>
        <div class="nb-bcard-col">
          <span class="nb-bcard-meta-label">有效期</span>
          <div class="nb-bcard-expiry">09/29</div>
        </div>
        <div class="nb-bcard-brand" data-brand="unionpay"></div>
      </div>
      <!-- 冻结遮罩：给外层 .nb-bcard-wrap 加 is-frozen 即可显示 -->
      <div class="nb-bcard-frozen-veil"><span class="nb-bcard-freeze-stamp">已冻结</span></div>
    </div>

    <div class="nb-bcard-face nb-bcard-face--back nb-bcard-face--yellow" aria-hidden="true">
      <div class="nb-bcard-magstripe"></div>
      <div class="nb-bcard-sign-strip">
        <div class="nb-bcard-sign"><!-- 签名曲线 SVG --></div>
        <div class="nb-bcard-cvv-box"><span>368</span></div>
      </div>
      <p class="nb-bcard-back-note">本卡为设计演示卡样，不具备真实支付功能。</p>
      <div class="nb-bcard-back-foot"><span>星川银行</span><span>银联 UnionPay</span></div>
    </div>
  </div>
</div>
```

> **更省事的方式**：直接调用 `NBCard.cardHTML(cardObj)` 生成完整卡片 HTML 字符串插入 DOM 即可，所有字段（银行名、卡号、持卡人、有效期、CVV、皮肤、冻结状态）都由数据驱动。

## 数据驱动的卡片字段（`NBCard.cardHTML(data)`）

| 字段 | 说明 | 示例 |
| --- | --- | --- |
| `bank` / `bankMark` | 银行名与方形小标里的字（默认取 `bank` 首字） | `"星川银行"` / `"星"` |
| `tier` | 右上角卡片等级标签 | `"白金信用卡"`、`"VISA 白金"`、`"借记卡"` |
| `skin` | 糖果平涂：`yellow`（默认）/ `ice` / `pink` / `lime` / `mint` / `paper` / `ink`；深色金属：`titanium` / `onyx` / `steelblue` / `bronze` | `"titanium"` |
| `number` | 卡号纯数字或带空格都行，渲染时自动 4 位分组 | `"6228480096307415"` |
| `numberMasked` | 若提供则优先显示该掩码（真实卡包列表推荐只展示后 4 位） | `"•••• •••• •••• 7415"` |
| `holder` | 持卡人（自动大写建议在上层处理） | `"LIN XIAOMAN"` |
| `expiry` | 有效期 `MM/YY` | `"09/29"` |
| `cvv` | CVV 安全码数字；默认卡背显示 `•••`，传第二参数 `{ cvvHidden: false }` 或 `cvvHidden: false` 时显示真实值 | — |
| `brand` | `'unionpay'` / `'visa'` / `'mastercard'` / `'generic'`（`generic` 时右下角不画占位框、自然留白）；不填则根据 `number` 自动识别 | `"unionpay"` |
| `status` | `'frozen'` 时卡面覆盖斜纹封条和「已冻结」红章 | `"active"` / `"frozen"` |

## 深色金属皮肤（`titanium` / `onyx` / `steelblue` / `bronze`）

手写 HTML 时给正反面同时加 `nb-bcard-face--metal` 基类和对应皮肤类即可（例如 `class="nb-bcard-face nb-bcard-face--front nb-bcard-face--metal nb-bcard-face--onyx"`）；用 `NBCard.cardHTML({ skin: 'onyx', ... })` 会自动带上这两个类。

- 质感由 **0 模糊硬切层叠**完成：水平拉丝硬丝 `repeating-linear-gradient`、斜切抛光反光色带、`inset 0 2px` 顶亮棱 / `inset 0 -2px` 底暗棱 CNC 倒角，外层仍保留 `4px 4px 0 #000` 硬投影与 2.5px 黑描边，无模糊光晕、无玻璃拟物。
- 文字为激光蚀刻效果：卡号色由 `--card-num` 控制（`onyx` 为香槟金 `#f0d28a`），带 1px 硬切痕阴影。
- 芯片配色跟随皮肤：`titanium` 配银铂芯片，`onyx` / `bronze` 配金芯片，`steelblue` 配银铂芯片；卡包列表和收银台的迷你缩略卡也会同步换成对应金属色和反光斜带。

## JS 工具 API（`window.NBCard`）

```js
NBCard.detectBrand('622848...');   // → 'unionpay'（4→visa，62/81→unionpay，51-55/2221-2720→mastercard）
NBCard.luhn('6228480096307415');   // → true（真实 Luhn mod-10 校验，13~19 位）
NBCard.formatNumber('6228480096307415'); // → '6228 4800 9630 7415'
NBCard.brandSVG('visa');           // 返回卡组织 SVG 字符串
NBCard.chipSVG;                    // 返回 IC 芯片 SVG 字符串
```

## 交互行为约定

- **3D 翻转**：给 `.nb-bcard-wrap` 切换 `.is-flipped` 类；翻转由 `transform: rotateY(180deg)` 完成，开启 `backface-visibility: hidden`，开启 `prefers-reduced-motion` 时过渡时长自动降为 0。
- **冻结**：给 `.nb-bcard-wrap` 切换 `.is-frozen` 类，显示斜纹封条 + 红章，不使用毛玻璃模糊。
- **聚焦反馈**：`.is-focused` 让卡片投影从 `4px` 扩到 `8px`；聚焦 CVV 输入框时预览页会自动翻到卡背并给 CVV 框加 `.is-highlight` 信号黄高亮。
- **卡包列表**：用 `role="listbox"` + `role="option"`（`aria-selected` 标记当前选中）；收银台付款方式用原生 `<input type="radio">`，天然支持键盘方向键与 `:has(input:checked)` 高亮。

## 演示卡号（均已验证通过 Luhn）

| 卡组织 | 卡号 | BIN 前缀 |
| --- | --- | --- |
| 中国银联 | `6228480096307415` | `622848` |
| Visa | `4111800096307419` | `411180` |
| Mastercard | `5555444496307412` | `555544` |

> 安全提醒：演示页不联网、不保存数据到 localStorage，提交表单时 CVV 会被立即清空。在任何真实业务中使用本组件时，请勿在前端打印、存储或上传完整 CVV。
