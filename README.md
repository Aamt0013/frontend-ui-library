# 糖果粗野主义 · 新粗野主义前端素材库

> Candy Neobrutalism UI Kit —— 2px 黑描边 · 4px 零模糊硬投影 · 5px 微圆角 · 糖果色底配黑字。
> 纯 HTML + CSS + 原生 JS，零框架、零依赖、零构建，**双击 `index.html` 就能打开看**。

基于对 [neobrutalism.dev](https://neobrutalism.dev/)、[ekmas/neobrutalism-components](https://github.com/ekmas/neobrutalism-components)、[neobrutalism/neobrutalism](https://github.com/neobrutalism/neobrutalism) 等开源库一手源码的调研提炼而成。

## 快速开始

直接双击打开本目录下的 `index.html`（设计画廊总览），或在目录里起一个本地静态服务：

```powershell
python -m http.server 8080
# 浏览器访问 http://localhost:8080/
```

在你的项目里引用样式：

```html
<link rel="stylesheet" href="tokens/candy.css" />
<link rel="stylesheet" href="styles/base.css" />

<html data-theme="blue"> <!-- 可选：yellow(默认) / blue / pink / lime / violet / coral -->
<html data-radius="0">   <!-- 可选：默认 5px，0 锐利派，8 圆润派 -->
```

按钮直接用类名：

```html
<button class="nb-btn nb-btn--primary">立即购买</button>
<button class="nb-btn nb-btn--neutral">加入收藏</button>
<button class="nb-btn nb-btn--press-hover nb-btn--accent">悬停吃影</button>
```

## 目录结构

```
前端素材库/
├─ index.html                  总览设计画廊（令牌实验室 + 组件货架 + 对错对照）
├─ tokens/
│  └─ candy.css                设计令牌（色板 / 描边 / 硬投影 / 圆角 / 字阶 / 6套主题）
├─ styles/
│  └─ base.css                 通用原语样式（按钮 / 卡 / 表单 / 徽章 / 提示 / Tabs / Modal / 跑马灯）
├─ components/
│  ├─ _shared/                 预览页外壳样式与交互（切主题 / dialog / 键盘 Tabs）
│  ├─ button/index.html        基础 01 · 按钮（三种交互范式实测）
│  ├─ card/index.html          基础 02 · 卡片（白卡 / 色头卡 / 定价组合）
│  ├─ input/index.html         基础 03 · 表单输入（校验态 / 组合输入框 / 选择卡）
│  ├─ badge-alert/index.html   基础 04 · 徽章、贴纸、提示条、跑马灯
│  ├─ modal-tabs/index.html    基础 05 · 原生 <dialog> 弹窗与无障碍 Tabs
│  └─ bank-card/               模块系列 02 · 银行卡 UI（Visa / 银联 / Mastercard）
│     ├─ index.html            总预览页：卡面卡背 / 卡包 / 收银台分期 / 绑卡表单
│     ├─ bank-card.css         卡片本体（ISO 比例 / IC 芯片 / 卡背 / 冻结印章）与场景样式
│     ├─ bank-card.js          BIN 识别、真实 Luhn 校验、3D 翻转、卡包、收银台与绑卡逻辑
│     └─ README.md             模块接口文档与演示卡号
├─ templates/
│  └─ candy-store/index.html   完整页面模板：星期六糖果铺（含真实可用购物袋与结算弹窗）
├─ docs/
│  ├─ neobrutalism-research.md 新粗野主义深度调研报告（历史 / 生态 / 两大流派 / 实测源码数据）
│  ├─ design-guidelines.md     设计规范与新增组件自检清单
│  └─ images/                  README 预览截图
├─ scripts/
│  ├─ serve.mjs               零依赖本地静态服务器（预览本地 JS 模块用）
│  ├─ check.mjs               零依赖静态检查（本地链接 / 锚点 / 类名拼写）
│  └─ shot.mjs                无头 Edge 截图与交互自检脚本（无需安装依赖）
└─ .github/                   PR 模板（注：Actions workflow 需 token 具备 workflow 权限后添加）
```

## 预览截图

| 总览设计画廊 | 银行卡模块系列 |
| --- | --- |
| ![总览设计画廊](docs/images/home.png) | ![银行卡模块](docs/images/bank-cards.png) |

## 模块系列 02 · 银行卡 UI 预览

银行卡模块包含较多本地 JS 交互（翻转、卡包、收银台、绑卡表单）。直接双击 `components/bank-card/index.html` 在浏览器中可完整运行；在编辑器内置预览面板中建议起本地服务器预览：

```powershell
node scripts/serve.mjs 8080
# 然后打开 http://localhost:8080/components/bank-card/
```

## 设计铁律（速查）

1. **2px 纯黑描边**（弹窗 3px），不用灰边。
2. **0 模糊右下硬投影**，层级用位移量区分（2 / 4 / 6 / 8px）。
3. **5px 微圆角**（可调 0 / 8px），不混用 20px 大圆角。
4. **彩底一律压黑字**（WCAG AA ≥ 4.5:1），白字只留在纯黑块上。
5. **平涂色块**，不叠色彩渐变，不用毛玻璃模糊。

## 自检

```powershell
node scripts/shot.mjs
```

脚本会调用本机 Edge（headless + CDP）打开总览页、5 个组件页和页面模板，检查：样式表加载、计算样式中的描边宽度与投影模糊半径、375px 窄屏横向溢出、弹窗开合与焦点归还、标签页键盘切换，并把展示图输出到 `docs/images/`。

## License

[MIT](LICENSE)
