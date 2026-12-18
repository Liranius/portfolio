---
title: Astro 接入采用双编译器并限定声明检查例外
type: decision
permalink: portfolio/codex/decisions/astro-接入采用双编译器并限定声明检查例外
status: accepted
project: portfolio
decided: "2026-12-16"
sources:
  - package.json
  - pnpm-lock.yaml
  - tsconfig.base.json
  - tsconfig.app.json
  - tsconfig.tools.json
  - tsconfig.site.json
  - eslint.config.mjs
  - tests/astro-foundation.test.mjs
  - README.md
---

# Astro 接入采用双编译器并限定声明检查例外

维护者在 Astro + React 验证后要求保留 TypeScript 7，并将声明检查例外限定在 Astro 集成层。当前工具的兼容约束来自两个地方。Astro 模板检查器要求旧版 TypeScript 的 JavaScript API，Astro 生成的内容声明又与框架内置声明重复定义了 `CollectionKey` 等符号。在根目录执行 `pnpm typecheck` 可复查完整检查链。

## Observations

- [decision] 用 `typescript7` 别名提供默认的 `tsc`。通过微软的 `@typescript/typescript6` 兼容包提供 `typescript` API 和 `tsc6`，供 Astro 检查器与 ESLint 解析器使用。保留严格同伴依赖检查。
- [rationale] `@astrojs/check` 0.9.12 仅接受 TypeScript 5 或 6。以 `@typescript/native` 作为 7.0.2 的安装名还会命中 typescript-eslint 的可选同伴依赖，导致严格安装失败。
- [decision] 只有 `tsconfig.site.json` 设置 `skipLibCheck: true`。所有项目使用 strict。应用组件和通用逻辑留在普通 TS 项目，Astro 专属适配代码置于 `src/site/`，避免例外扩散。
- [alternative] 全局退回 TypeScript 6 会放弃已有的原生检查链。只跑 TypeScript 7 或静态构建无法覆盖 Astro 模板诊断。全局跳过声明检查会掩盖无关的应用错误。
- [consequence] 升级时分别复验声明冲突和工具兼容性。前者消失即可收回 site 例外，后者解决后再合并编译器。故障和恢复样例见 [工程回归测试](../../../../tests/astro-foundation.test.mjs)。

## Relations

- relates_to [[栈间采用 Astro 静态生成与 React 局部交互]]
- relates_to [[作品集沿用 React 技术栈]]
