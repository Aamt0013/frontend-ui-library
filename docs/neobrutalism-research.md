# 新粗野主义（Neobrutalism）UI 设计调研报告

> 调研日期：2026-12-25
> 方法：GitHub API 检索高星仓库 + 拉取一手 `tokens` / `globals.css` / 组件源码 + 行业设计评论文章交叉比对。所有数值均来自源码实测，不凭印象。

---

## 一、它到底是什么？

### 1. 词源与三层概念
- **Brutalism（粗野主义建筑）**：词根来自法语 *béton brut*（清水混凝土，未加修饰的混凝土），因勒·柯布西耶等建筑师在 20 世纪中期使用而流行。诚实暴露材料、结构与体块，不遮丑、不贴皮。注意：brutal 不是英文 brutal（残忍），而是法语 brut（原始的、未加工的）。
- **Brutalist Web Design（粗野主义网页，2010s）**：早期反商业、反模板的网页实践——默认蓝色下划线链接、裸露的系统默认按钮、Times New Roman、不加修饰的表格排版，刻意追求"网页还没有被设计公司美化过"的原生感（参考 *HTML Energy*、 brutalistwebsites.com 一类社区）。
- **Neobrutalism / Neubrutalism（新粗野主义，约 2021 年起流行）**：两种拼写指的是同一趋势（neubrutalism 在欧洲与 Medium 文章中更常见，neobrutalism 在开源组件库圈更常用）。它**不是**真的让网页变丑难用，而是**用粗野主义的外壳（粗描边、硬投影、高对比色块），包裹现代可用性内核（清晰网格、易读字体、现代动效、无障碍）**。Hype4 的 Michal Malewicz 将其概括为 *"chaotic visuals with good typography"*（看似混乱的视觉 + 好 typography）。

### 2. 为什么流行？——对"柔和 SaaS 同质化"的反叛
Envato/Tuts+ 与 Hype4 的设计评论都指出同一背景：2016–2020 年 Material Design 和 Dribbble 风潮把互联网变成了**圆角 + 彩色软阴影 + 粉彩渐变 + 毛玻璃**的统一模板，用户约 6–7 年就会审美疲劳。新粗野主义靠三样东西制造差异：
1. **物理触感**：把界面画得像剪下来的纸、铁皮标牌或贴纸，能摸得到厚度。
2. **图形张力**：粗黑线与高饱和色块在小屏和社媒缩略图里极其抓眼。
3. **品牌性格**：Gumroad、The Verge（2022 改版）、Figma 活动页、Mozilla、MongoDB、Panda CSS、Snowball 等品牌用它在"科技公司蓝紫渐变"里跳出来。

---

## 二、GitHub 生态版图（2026-12 实测 star 数）

| 仓库 | Star | 定位 | 技术栈 |
| --- | ---: | --- | --- |
| [ekmas/neobrutalism-components](https://github.com/ekmas/neobrutalism-components) | 5,709 | 最有代表性的「糖果派」组件集（neobrutalism.dev 的源码） | React + Tailwind v4 + Base UI |
| [neobrutalism/neobrutalism](https://github.com/neobrutalism/neobrutalism) | 1,649 | 另一套同名大型库（RetroUI 系主题配置），多主题/暗色模式完整 | React + Tailwind v4 + shadcn |
| [marieooq/neo-brutalism-ui-library](https://github.com/marieooq/neo-brutalism-ui-library) | 540 | Storybook 驱动的 React 组件库，糖果色阶齐全 | React + Tailwind |
| [ElianCodes/brutal](https://github.com/ElianCodes/brutal) | 475 | 新粗野主义博客/个人站主题，偏编辑纸墨派 | Astro + Tailwind |
| [ComradeAERGO/Awesome-Neobrutalism](https://github.com/ComradeAERGO/Awesome-Neobrutalism) | 264 | 资源汇总清单（生产案例、Figma UI Kit、Fractal 设计系统、文章） | Awesome List |
| [matifandy8/NeoBrutalismCSS](https://github.com/matifandy8/NeoBrutalismCSS) | 190 | 极简纯 CSS 类库 | SCSS |
| [rational-kunal/NeoBrutalism](https://github.com/rational-kunal/NeoBrutalism) | 150 | iOS 原生实现，说明该风格可跨端 | SwiftUI |
| [ANIBIT14/boldkit](https://github.com/ANIBIT14/boldkit) | 144 | shadcn/ui 变体 | React / Vue |
| [khangtrannn/ng-brutalism](https://github.com/khangtrannn/ng-brutalism) | 116 | Angular 版本 | Angular + Tailwind v4 |
| [olegpolin/neobrutalism-svelte](https://github.com/olegpolin/neobrutalism-svelte) | 80 | Svelte 版本 | shadcn-svelte |

**关键观察**：
1. 生态主力是 **React + Tailwind CSS v4 + shadcn/ui（copy-and-own 代码分发）** 模式；组件不再是 npm 黑盒，而是把源码拷进项目改 CSS 变量。
2. **纯 HTML + CSS 路线完全可行且极有差异化**：新粗野主义的视觉几乎全部靠 CSS 变量（`border`、`box-shadow`、平涂色、硬切网点）实现，不依赖任何 JS 运行时或动画库。本仓库坚持零框架，开箱双击 `index.html` 就能看。

---

## 三、两大流派对照（一手源码实测）

新粗野主义不是一个单一配方，实测源码清晰分成两派：

| 维度 | 糖果派 Candy（本仓库采用） | 纸墨锐利派 Editorial / Sharp（你线上 `brutalist-ui-kit` 属于此派） |
| --- | --- | --- |
| 代表 | [neobrutalism.dev](https://neobrutalism.dev/)、[Gumroad](https://gumroad.com/)、[Snowball](https://www.snowball.xyz/)、[The Verge](https://www.theverge.com/) | [Panda CSS](https://panda-css.com/)、[Brutal 主题](https://github.com/ElianCodes/brutal)、印刷票据/海报风 |
| 圆角 | `5px` 左右微圆角（ekmas 默认 `--border-radius: 5px`；neobrutalism/neobrutalism 可选 `0` 或 `0.5rem`） | `0px`，绝不用圆角 |
| 描边 | `2px` 纯黑 `#000`（弹窗等重点处 3px） | `3px` 为主，`2px` 为辅，绝不用 1px 灰边 |
| 投影 | `4px 4px 0 0 #000`，小元件 2px，大横幅 6–12px | 同样 0 模糊，位移更大胆（`7px 7px`、`12px 12px`），常 45° 统一右下 |
| 底色 | 淡糖果画布（冰蓝/奶油/浅粉）+ 纯白卡片 `#fff` | 纸色/米白（`#fffdf7`、`#f7f1e4`）+ 网点或素底 |
| 强调色 | 画布主色 + 主按钮色 + 辅助糖果色共存（黄、粉、青柠、紫、天蓝），但**单个按钮内只一个色** | 「墨 + 纸 + 一个强调色」的铁律，克制收敛 |
| 字族 | 几何无衬线粗标题（DM Sans、Space Grotesk、Archivo）+ 正文 500 字重 | 粗黑展示体 + 等宽字体（标签/票据数字） |
| 字体字重 | `--base-font-weight: 500; --heading-font-weight: 700`（ekmas globals.css 实测） | 标题极粗（800/900），正文 400–500 |

> **为什么本仓库选糖果派**：糖果派在按钮、输入框、定价卡、仪表盘等通用产品 UI 上更亲和、可读性更好、跨题材复用门槛低；同时我们把 `data-radius="0"` 做成了内置开关，需要锐利感时一条属性即可切换。

---

## 四、核心视觉要素拆解（附源码出处）

### 1. 硬投影（Hard Shadow）：不是"阴影"，是"厚度"
所有主流库都把投影变量命名为 `x y blur spread color`，关键在 **`blur = 0`**：

来自 [ekmas/neobrutalism-components](https://github.com/ekmas/neobrutalism-components/blob/main/src/styling/globals.css)：
```css
:root {
  --border-radius: 5px;
  --box-shadow-x: 4px;
  --box-shadow-y: 4px;
  --shadow: var(--box-shadow-x) var(--box-shadow-y) 0px 0px var(--border); /* 4px 4px 0px 0px #000 */
}
```

来自 [neobrutalism/neobrutalism](https://github.com/neobrutalism/neobrutalism/blob/main/app/global.css) 的分级体系（最完整的影子尺度）：
```css
--shadow-xs: 1px 1px 0 0 var(--border);
--shadow-sm: 2px 2px 0 0 var(--border);
--shadow:    3px 3px 0 0 var(--border);
--shadow-md: 4px 4px 0 0 var(--border);
--shadow-lg: 6px 6px 0 0 var(--border);
--shadow-xl: 10px 10px 0 1px var(--border);   /* 大Hero横幅专用，可加 1px spread 加强边缘 */
--shadow-2xl: 16px 16px 0 1px var(--border);
```

### 2. 按压反馈的三种范式（来自组件源码实测）
对比 ekmas 的 [button.tsx](https://github.com/ekmas/neobrutalism-components/blob/main/src/components/ui/button.tsx)，同一个按钮有三种截然不同的运动方向：

| 范式 | 静止态 | Hover | Active | 源码类名逻辑 |
| --- | --- | --- | --- | --- |
| **A. 按压下沉（Candy 默认）** | `shadow: 4px 4px 0 #000` | 颜色加深一档（`--main-hover`），投影不动 | `translate(4px, 4px)` + `shadow: none` | 模拟手指按实体键，最符合直觉 |
| **B. 悬停吃影（ekmas default）** | `shadow: 4px 4px 0 #000` | `hover:translate-x-4px hover:translate-y-4px hover:shadow-none` | 同 hover | 一碰鼠标就像已经按下去，工具感强 |
| **C. 反向生长（ekmas reverse）** | 无投影（`noShadow`） | `translate(-4px, -4px)` + 长出 `shadow` | 收回平贴 | 适合卡片按钮，悬浮感强 |

**注意**：不要在同一页面混用 A、B、C 三种主按钮手感，会造成"有的按钮往下沉、有的往上飘"的混乱。本仓库默认用 A（`data-radius` 旁的说明与 `styles/base.css` 中的 `--press-hover` / `--reverse` 修饰类）。

### 3. 颜色系统：糖果色 + 纯黑字是灵魂
来自 [ekmas `src/data/colors.ts`](https://github.com/ekmas/neobrutalism-components/blob/main/src/data/colors.ts) 的调色板结构非常有讲究——**主色 `main` 饱和度高（亮度 L ≈ 42%–76%），而页面画布 `bg` 是同一色相的高亮浅色（L ≈ 88%–95%）**：

| 主题 | 主色 main（HSL） | 画布 bg（HSL） | 气质 |
| --- | --- | --- | --- |
| red | `hsl(359, 100%, 69%)` | `hsl(0, 100%, 94%)` | 热烈、促销、零售 |
| blue（其默认） | `hsl(217, 100%, 66%)` | `hsl(214, 95%, 93%)` | 科技、工具、可信赖 |
| yellow | `hsl(49, 100%, 49%)` | `hsl(54, 92%, 88%)` | 警告、活力、街头 |
| pink | `hsl(332, 96%, 69%)` | `hsl(327, 73%, 95%)` | 年轻、创意、消费品 |
| lime | `hsl(84, 100%, 45%)` | `hsl(84, 71%, 89%)` | 酸性、极客、Web3 |

另外 [marieooq/neo-brutalism-ui-library](https://github.com/marieooq/neo-brutalism-ui-library) 提供了一整套过去色阶：紫 `#A8A6FF`、粉 `#FFA6F6`、红 `#FF9F9F`、橙 `#FFC29F`、黄 `#FFF066`、绿 `#B8FF9F` 等。Gumroad 的招牌粉正是 `#FF90E8`。

**对比度铁律**：
- 糖果色上**只放黑字**（`#000` 或 `#0f0f0d`）。拿 `#FFE500` 配白字对比度只有 **1.37:1**（WCAG 不及格），配黑字则达 **15.3:1**。
- 红色底不要配黑小字（中明度红 `#EA435F` 上黑字只有约 4.6:1、白字约 4.5:1 踩线）：糖果红建议用偏亮的珊瑚粉 `#FF6B6B` + 黑字，或者用深红底 `#D00000` + 纯白大字。
- 错误提示文字不要直接放在白底上用亮红 `#FF6B6B`（对比度仅 2.8:1），改用深红 `#D00000`（对比度 5.9:1）。

### 4. 暗色模式怎么做？——不要简单反色！
从 [neobrutalism/neobrutalism 的 `app/global.css`](https://github.com/neobrutalism/neobrutalism/blob/main/app/global.css) 看到一个极易被忽略的细节：

```css
.dark {
  --background: #1a1a1a;
  --card: #242424;
  --border: #5c5c5c;      /* 边框不继续用 #000，否则在 #1a1a1a 上看不见 */
}
```
如果暗色模式边框还是纯黑，描边和硬投影会**全部隐形**，新粗野主义立刻散架。暗色下应该：
- 把描边和投影色抬到可见的浅灰（如 `#5c5c5c` 甚至 `#e5e5e5`），或者用彩色硬投影（`4px 4px 0 var(--main)`）替代黑投影；
- 主色保持亮糖果色（`#ffdb33`、`#aafc3d`），上面的文字依然是**黑字**。
（本库 v0.1 先交付浅色糖果系统并把暗色规则写进规范，暗色令牌将在下一版补充。）

### 5. 字体、图形与版式
- **标题**：几何无衬线 / 怪诞无衬线（Grotesque），字重 700，收紧字距 `-0.02em ~ -0.04em`。ekmas 用 DM Sans，neobrutalism.dev 新版也提供多款 Google Font 切换。
- **正文**：字重 500（比 400 更挺，配得上粗黑边线），行高 1.5–1.6。
- **等宽字体**：只用于编号、价格数字（配 `tabular-nums`）、代码、票据元信息。不要把整段说明文字都写成等宽。
- **图形语言**：硬边星芒/爆炸贴（可用 CSS `clip-path: polygon(...)` 画 12 角星）、粗线框几何插画、复古 90s 笑脸、贴纸（`rotate(-4deg)` 配硬投影）、网点纸纹或方格纸背景、无限横向跑马灯 Marquee。
- **布局**：依然要有清晰的网格和留白。"刻意笨拙"只放在**装饰层**（贴纸歪 5°、星芒探出卡片外），**功能层**（导航、表单标签、按钮组、对齐基线）必须严格对齐。叠加大元素做不对称可以，但正文行长控制在 60–75 字符以内。

---

## 五、常见翻车点（来自 Envato/Tuts+ 评论与源码分析）

1. **为了"怪"牺牲可读性**：文章点名批评 Christou 1910 Days「彩色块上压白粗体字」极难阅读，Pizza Pizza「纯红撞纯黑」眼睛刺痛。高对比度不等于刺眼撞色——用"淡彩画布 + 白色卡片 + 一处高饱和强调色"最安全。
2. **所有元素一样响**：全是荧光色卡、全是旋转贴纸、满屏跑马灯，用户找不到主按钮。规则是**一页一个主视觉重心（Hero 或主按钮组），其余黑白灰让位**。
3. **把 Material 的圆角阴影只改一半**：只加了 `4px 4px 0` 投影却留着 24px 大圆角、没加 2px 黑描边，或者加了描边却留着 `box-shadow: 0 10px 30px rgba(0,0,0,.15)` ——两套语言打架比平庸更糟。
4. **忽视键盘焦点与减少动态**：粗黑边框下很多浏览器默认细蓝 `outline` 反而看不清，需显式 `:focus-visible { outline: 3px solid ...; outline-offset: 3px }`；跑马灯、摇晃贴纸必须响应 `prefers-reduced-motion`。
5. **hover 位移引发布局抖动**：位移用 `transform: translate(...)`，绝不用 `top/left/margin` 位移；阴影用 `box-shadow` 不影响文档流，配合 `transition` 110–160ms 即可。

---

## 六、设计灵感与生产案例参考

- **生产案例**（来自 Awesome-Neobrutalism）：Gumroad、The Verge、Figma（About/活动页）、MongoDB 部分落地页、Mozilla Family Tech Agreement、Panda CSS、Snowball、Shine、Gandi.net、Bite Sized Design。
- **设计系统深度案例**：Snowball 的 [Fractal 设计系统](https://fractal.snowball.xyz/?path=/docs/fractal--documentation)（附 Figma UI Kit）——金融场景如何做新粗野主义而不显廉价。
- **文章**：
  - [Neubrutalism is taking over web — Hype4 / Michał Malewicz](https://hype4.academy/articles/design/neubrutalism-is-taking-over-web)
  - [What is the Neubrutalism Web Design Trend? — Envato/Tuts+](https://elements.envato.com/learn/what-is-the-neubrutalism-web-design-trend)
  - [Neubrutalism in web design, Embracing the ugly — SVGator](https://www.svgator.com/blog/neubrutalism-in-web-design-embracing-the-ugly/)
- **Figma 资源**：Awesome 清单收录的 [Muhamad Digdaya UI Kit](https://www.figma.com/community/file/1209478811951634271/neo-brutalism-ui-kit)、[Snowball Fractal](https://www.figma.com/community/file/1281271374017743876)。

---

## 七、本仓库的取舍结论

1. 主基调走 **neobrutalism.dev 糖果风**：`2px` 黑边、`4px` 硬影、`5px` 圆角、浅色画布 + 白卡 + 黑字。
2. 内置 6 套主题（yellow/blue/pink/lime/violet/coral），全部从 ekmas `colors.ts` 与 neobrutalism/neobrutalism `theme.ts` 的真实色值提炼并做对比度校准。
3. 同时保留 `data-radius="0"` 锐利开关与三种按钮动效类，方便未来向编辑纸墨风延展，但**同一组件集内默认保持统一**。
4. 零框架交付：CSS 变量令牌 + BEM 风格 `.nb-*` 类名 + 原生 `<dialog>`，既可直接双击预览，也方便以后封装成 React/Vue/Svelte 组件或 Tailwind preset。
