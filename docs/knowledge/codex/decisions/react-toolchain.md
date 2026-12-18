---
title: 作品集沿用 React 技术栈
type: decision
status: accepted
project: portfolio
permalink: portfolio/codex/decisions/react-toolchain
sources:
  - README.md
  - package.json
  - eslint.config.mjs
  - vite.config.ts
  - astro.config.ts
---

# 作品集沿用 React 技术栈

维护者在 2026-12-08 要求按 v1.18 补齐治理并保留 React。首页及两类测试已依赖 React 的渲染行为，迁移框架会扩大验收范围。本次采用单包仓库的通用要求，Vue 模板规则不适用。

## Observations

- [decision] 保留 React、Vite 和 TypeScript，检查覆盖 TSX、普通 TypeScript、工具脚本和 CSS。
- [compatibility] 初次接入时 typescript-eslint 8.75.0 的 TypeScript 上限低于 7，曾用 Babel 解析语法。Astro 接入后，ESLint 通过 TypeScript 6 API 解析语法，Oxlint 负责类型感知规则，默认 tsc 仍为 7。
- [branch] main

## Relations

- relates_to [[Astro 接入采用双编译器并限定声明检查例外]]
