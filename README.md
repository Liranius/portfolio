# Liranius 的作品集

个人网站首页。当前公开页面提供站名和简介，后续将在此展示同域作品、其他平台发布的作品和私有项目的公开介绍。

## 本地启动

在已初始化 fnm 的终端进入仓库根目录，执行以下命令。Windows 和 Linux 使用相同的项目命令。

```sh
fnm install
fnm use
npm install --global pnpm@12.4.2
pnpm install --frozen-lockfile
pnpm run hooks:install
pnpm dev
```

首页地址为 `http://127.0.0.1:5173/`。使用 Ctrl+C 停止服务。项目固定 Node 24.21.0 和 pnpm 12.4.2，无需环境变量或外部服务。pnpm 的安装策略放在根目录的 `pnpm-workspace.yaml`，应用和依赖均由根包管理。

## 开发与验收

| 命令                                | 用途                                                |
| ----------------------------------- | --------------------------------------------------- |
| `pnpm dev`                          | 启动本地开发服务                                    |
| `pnpm build` / `pnpm preview`       | 生成 `dist/` / 在 4173 端口预览已有产物             |
| `pnpm typecheck`                    | 使用 strict 检查应用、Node 工具配置、单元测试和 E2E |
| `pnpm lint` / `pnpm lint:fix`       | Oxlint、ESLint、Stylelint 依次检查 / 自动修复       |
| `pnpm format:check` / `pnpm format` | Oxfmt 检查 / 写入统一格式                           |
| `pnpm test`                         | 运行 Vitest 首页、CI 门禁与知识工具测试             |
| `pnpm check`                        | 依次检查格式、Lint、类型、单测，再生成生产构建      |
| `pnpm test:e2e`                     | 构建首页，在桌面及窄屏 Chromium 中检查生产页面      |

首次执行浏览器测试前运行 `pnpm exec playwright install chromium`。Linux CI 使用 `pnpm exec playwright install --with-deps chromium`。E2E 需要 4173 端口空闲，会独立启动并停止生产预览。失败时可在 `playwright-report/` 和 `test-results/` 查看报告及 trace。构建、检查和测试命令只写生成物或缓存。

## 提交与合并

从功能分支向 `main` 发起 PR。首次安装依赖后运行 `pnpm hooks:install`。如果已配置 `core.hooksPath`，先核对已有钩子职责再合并。提交前 Lefthook 按 Oxlint、ESLint、Stylelint、Oxfmt 的顺序处理匹配的暂存文件并重新暂存，保留部分暂存文件中的其他修改。修复后仍有 error 则阻断提交，warn 提示。首次接入或修改检查配置后运行全量 `pnpm check`。

提交信息采用 Conventional Commits，例如 `feat: 添加作品首页`。本地 commit-msg 检查单条信息。CI 从事件中的目标和来源 SHA 检查将保留的全部非合并提交，覆盖中间提交、`fixup!` 等信息。在 PR 合并前整理提交。

GitHub Actions 在面向 `main` 的 PR 更新和 `main` 推送后运行。[工作流](.github/workflows/quality.yml)逐项核对 12 个必需步骤的原始结果、签出提交与事件 SHA。PR 验证合并结果，独立的 `quality-gate` 再向 GitHub 核对来源分支最新提交。结果缺失、跳过、失败、取消或过期均不能通过。保持来源分支与目标分支同步，修复问题后推送新提交。基础设施故障可重跑最新提交的工作流。维护者可自行合入通过检查的 PR，仅允许 rebase merge，审批人数为 0，管理员遵守相同检查。

## 维护

仓库维护者 Liranius 每季度复查依赖支持周期、配置例外、平台规则和项目知识，出现安全公告或兼容问题时提前复查。依赖更新同步精确版本和锁文件，重新执行冻结安装和受影响的验收。新增配置例外需记录影响、替代措施、负责人和解除条件。应用当前无必填环境变量，Vite 暴露给客户端的值必须可公开。仅提交不含秘密的 `.env.example`。

当前浏览器验收覆盖桌面及窄屏 Chromium。应用入口与页面位于 `src/`，质量检查配置和命令位于仓库根目录，PR 与 Actions 记录保留每次变更的远端验证结果。

## 项目知识

在 PATH 中安装 uv 后运行 `pnpm knowledge:setup` 和 `pnpm knowledge:doctor`。新工作树需单独初始化。日常检索、来源维护、缓存和信任边界见[项目知识说明](docs/project-knowledge.md)，agent 入口见 [AGENTS.md](AGENTS.md)。日常构建和 CI 无需安装 Python 或 Basic Memory。

## 工程规范接入记录 v1.18

2026-12-08 从 v1.14 升级。依据 `ai-workflow-research`《全栈工程规范》v1.18 和 engineering-standards 1.0.0，保留 React 单包架构。以下记录以 `392ab3b` 为改动前基点。复验由 Liranius 负责。

| 能力 / 条款     | 等级     | 适用事实            | 决定   | 完成条件                                  | 依据与例外                                                 |
| --------------- | -------- | ------------------- | ------ | ----------------------------------------- | ---------------------------------------------------------- |
| 环境与依赖      | 必选     | 单包、fnm           | 采用   | 版本不符或锁失配时拒绝执行                | 根清单、锁文件、pnpm-workspace.yaml                        |
| 应用与静态检查  | 必选     | React 19、TSX、Vite | 采用   | strict、声明检查、类型感知 Lint、生产构建 | Babel 只解析语法，兼容性复查条件见 eslint.config.mjs       |
| 样式            | 条件必选 | src 内独立 CSS      | 采用   | 非法属性值被阻断                          | stylelint-config-standard                                  |
| 提交治理        | 必选     | 本地 Git 与 PR      | 采用   | 只修暂存文件，拦截非法提交信息            | lefthook.yml 和 commitlint.config.mjs                      |
| CI 与合并       | 必选     | GitHub main         | 采用   | 必需步骤全部成功且结果对应最新提交        | 工作流、main 规则集                                        |
| 平台安全        | 条件必选 | GitHub 支持         | 采用   | 依赖图、漏洞告警、秘密扫描和推送保护开启  | 自动更新 PR 按需，保持关闭                                 |
| 项目知识        | 必选     | 本地知识和 Codex    | 采用   | 可检索、隔离、复核，实际加载钩子          | [来源和许可](THIRD_PARTY_NOTICES.md)，钩子信任由使用者管理 |
| Vue、工作区、Nx | 条件必选 | 无 Vue 和子包       | 不适用 | 引入时重新判断                            | pnpm-workspace.yaml 只管理安装策略                         |

### 验收记录

| 能力           | 工具和配置                                 | 接入状态 | 验证入口                                  | 结果与证据                                                                                | 待办与复验条件                                             |
| -------------- | ------------------------------------------ | -------- | ----------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 环境与依赖     | Node 24.21.0、pnpm 12.4.2                  | 已配置   | `pnpm install --frozen-lockfile`          | 隔离副本中锁失配被拒，Node 24.20.0 下安装、脚本和 exec 均被拒，恢复后通过                 | 升级工具链时重验                                           |
| 应用与静态检查 | TS 7、Oxlint 1、ESLint 10、Oxfmt、Vitest 5 | 已配置   | `pnpm check`                              | Promise 未处理、抛出字面量、单测断言失败均可阻断                                          | 工具变更时重验，Playwright 配置由含 DOM 的测试 TS 项目检查 |
| 样式           | Stylelint 17                               | 已配置   | `pnpm lint`                               | 非法颜色值在提交和全量检查均被拦截，修复后通过                                            | 新增样式目录时同步脚本和钩子                               |
| 提交治理       | Lefthook 2、commitlint 21                  | 已配置   | `pnpm hooks:install` 后在临时仓库真实提交 | 部分暂存、空格路径、改名、删除、无匹配、非法消息和恢复通过                                | 钩子调整后重验                                             |
| CI 与合并      | Actions、scripts/verify-ci.mjs             | 已配置   | `pnpm test`、隔离执行工作流命令           | 非末尾非法提交、缺失、跳过、失败、取消、过期和恢复已本地验证，最新 SHA 查询使用模拟响应   | 规则集已核实，远端结果以 PR 最新提交的检查为准             |
| 平台安全       | GitHub 仓库设置                            | 已配置   | GitHub API 读回                           | 依赖清单可读、告警接口 204，秘密扫描和推送保护均启用                                      | 按季度及告警复查                                           |
| 项目知识       | Basic Memory 0.24.1、.codex、.agents       | 已配置   | `pnpm knowledge:doctor` 和独立会话        | MCP、双工作树读写及两项钩子信任已验证，详见[复核记录](docs/project-knowledge.md#复核记录) | 多轮业务变更下的知识维护待持续验证                         |
| 生产冒烟与业务 | Playwright 1.65、Chromium                  | 已配置   | `pnpm test:e2e`                           | 桌面和窄屏首页标题、简介可见且无横向溢出，错误标题会失败，恢复后通过                      | 新增作品路径后补业务断言，其他浏览器未验                   |
