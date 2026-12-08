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
---

# 作品集沿用 React 技术栈

维护者在 2026-12-08 要求按 v1.18 补齐治理并保留 React。首页及两类测试已依赖 React 的渲染行为，迁移框架会扩大验收范围。本次采用单包仓库的通用要求，Vue 模板规则不适用。

## Observations

- [decision] 保留 React、Vite 和 TypeScript，检查覆盖 TSX、普通 TypeScript、工具脚本和 CSS。
- [compatibility] 接入时 typescript-eslint 8.75.0 的 TypeScript 上限低于 7。ESLint 使用 Babel 解析语法，Oxlint 负责类型感知规则，tsc 检查声明和程序类型。升级解析器时复核兼容范围。
- [branch] main
