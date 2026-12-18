---
title: 栈间采用 Astro 静态生成与 React 局部交互
type: decision
permalink: portfolio/codex/decisions/栈间采用-astro-静态生成与-react-局部交互
project: portfolio
status: accepted
decided: "2026-12-16"
sources:
  - astro.config.ts
  - src/pages/index.astro
  - src/components/SiteLayout.astro
  - src/site/navigation.ts
  - src/shell/routes.ts
  - e2e/home.spec.ts
  - src/components/WorkHome.astro
  - src/App.tsx
  - src/work/catalog.ts
  - e2e/work.spec.ts
  - src/components/PracticeCase.astro
  - src/practice/kit.ts
  - src/practice/labs.ts
  - src/practice/index.ts
  - e2e/practice.spec.ts
  - src/about/content.ts
  - src/about/index.ts
  - src/about/road.ts
  - src/about/scene.ts
  - src/about/project.tsx
  - e2e/about.spec.ts
  - src/site/library.ts
  - e2e/articles.spec.ts
  - tests/astro-foundation.test.mjs
---

# 栈间采用 Astro 静态生成与 React 局部交互

2026-12-16，维护者在首轮技术验证后选定 Astro + React。沿用已确认的文章生产方式，由 Astro 接管页面组织和静态构建，保留 React、TypeScript 和 Vite 生态。页面生成和交互边界可在[首页](../../../../src/pages/index.astro)与[站点布局](../../../../src/components/SiteLayout.astro)中核对。

## Observations

- [decision] 全站采用 Astro + React。页面和可读正文在构建时生成，按需激活 React 交互。保留原生浏览器 API 处理适合独立运行的轻量交互。
- [rationale] 普通 Markdown 和财事 MDX 在首屏均无需 React 客户端运行时。作品预览、筛选和详情可由同一 React 组件树协调，验证版也通过了跨页导航、双语续读和赛车绘制停止检查。
- [alternative] 比较过 Next.js 静态导出及 React + Vite 配合路由预渲染。前者会多引入一套构建体系，后者需自行组织更多内容基础设施。本轮只有 Astro 做了实际原型验证。
- [consequence] 根应用以作品为双语首页，三个栏目和文章共用 Astro 布局与 ClientRouter。搜索按语言加载索引，页面切换前释放旧监听并保存阅读位置。跨页导航、历史回退、焦点、禁用脚本和存储降级已有回归测试。作品页在构建时只传入当前语言的演示数据，通过同一棵 React 组件树协调首图、筛选、动态预览与详情。禁用脚本时可通过原生展开控件直接访问媒体。工程实践以 Astro 生成首图、目录与工具入口，原生交互处理案例、筛选和复验。独立工具页和抽屉都能直接链接，专题与文章共用内容集合。关于我在构建时生成双语正文与电路板，浏览器原生脚本处理章节跳转、案例图示和赛车。打开页尾作品时才加载 React 详情，切页前停止绘制并释放监听。

## Relations

- relates_to [[作品集沿用 React 技术栈]]
- relates_to [[Astro 接入采用双编译器并限定声明检查例外]]
- relates_to [[文章以 Markdown 和 MDX 存储并静态生成，交互按需加载]]
