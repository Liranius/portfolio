---
title: 文章以 Markdown 和 MDX 存储并静态生成，交互按需加载
type: decision
permalink: portfolio/codex/decisions/文章以-markdown-和-mdx-存储并静态生成交互按需加载
status: accepted
decided: "2026-12-16"
project: portfolio
sources:
  - src/content.config.ts
  - src/articles/catalog.ts
  - src/articles/reader.ts
  - src/content/examples/articles/demo-colors/zh.md
  - src/site/library.ts
  - scripts/check-private-docs.mjs
  - src/content/articles/verify-checks/zh.mdx
  - src/components/CheckReplay.astro
  - tests/astro-foundation.test.mjs
  - e2e/articles.spec.ts
---

# 文章以 Markdown 和 MDX 存储并静态生成，交互按需加载

维护者于 2026-12-16 确认文章存储与渲染方案。普通文章应当只需写文档，财事一类的实验文章还要让读者动手复核结论。[文章目录](../../../../src/articles/catalog.ts)统一校验两种内容。

## Observations

- [decision] 经确认可公开的文章与站点同仓，按文章独立存放中英文正文、素材和实验数据，由 Git 管理版本。普通文章写 Markdown，需要在正文中嵌入组件时用 MDX。专题单独管理文章顺序或实践日期。
- [decision] 构建时校验内容并生成正文 HTML、目录和文章索引。站点统一提供续读、目录跟随、复制代码和图示放大。专属交互按需加载，脚本不可用时仍能读到关键证据和结论。
- [rationale] 实验记录随正文审阅和翻译，交互组件负责呈现与操作。改写文章无需改动阅读器，普通文章也不必加载其他文章的演示代码。
- [alternative] 逐篇编写页面会重复维护阅读体验。纯 Markdown 难以表达专属交互，自定义语法还要长期维护解析规则。初期采用 Git 发布流程，暂不引入数据库或 CMS。
- [consequence] 双语正文共享稳定的文章和章节标识。用章节标识和章内相对进度恢复阅读位置，避免依赖标题译文或章节序号。发布内容变更需要重新构建。
- [consequence] 专属组件先按实际案例实现，出现重复需求时再提取共性。后续框架选型确定由 Astro 生成页面，保留 React、Vite 和 TypeScript 基线。
- [decision] 公开源码只收录已审阅的完整文章、开放的专题及虚构的测试材料。私人写作在本地编辑模式加载。只过滤构建产物会让仓库历史继续暴露原稿和编排。

## 验证范围

根工程已用 [虚构的 Markdown 示例](../../../../src/content/examples/articles/demo-colors/zh.md)和[财事样文](../../../../src/content/articles/verify-checks/zh.mdx)接入两条路径。章节键由 Markdown 语法树读取。隔离构建测试验证只增添两份 Markdown 即可进入列表和索引，[浏览器测试](../../../../e2e/articles.spec.ts)检查切换语言续读、代码复制、图示放大、按需加载及无脚本三阶段对照。写作入口和校验范围见 [README](../../../../README.md#撰写与预览文章)。

## Relations

- relates_to [[作品集沿用 React 技术栈]]
- relates_to [[栈间采用 Astro 静态生成与 React 局部交互]]
