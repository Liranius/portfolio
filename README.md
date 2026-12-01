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
| `pnpm lint` / `pnpm lint:fix`       | 类型感知 Oxlint 检查 / 自动修复                     |
| `pnpm format:check` / `pnpm format` | Oxfmt 检查 / 写入统一格式                           |
| `pnpm test`                         | 单次运行 Vitest 首页组件测试                        |
| `pnpm check`                        | 依次检查格式、Lint、类型、单测，再生成生产构建      |
| `pnpm test:e2e`                     | 构建首页，在桌面及窄屏 Chromium 中检查生产页面      |

首次执行浏览器测试前运行 `pnpm exec playwright install chromium`。Linux CI 使用 `pnpm exec playwright install --with-deps chromium`。E2E 需要 4173 端口空闲，会独立启动并停止生产预览。失败时可在 `playwright-report/` 和 `test-results/` 查看报告及 trace。构建、检查和测试命令只写生成物或缓存。

## 提交与合并

从功能分支向 `main` 发起 PR。启动时显式安装的 Lefthook 在提交前按顺序修复暂存范围内的格式与 Lint 并重新暂存。部分暂存时保留未暂存的修改，修复后仍存在阻断错误则停止提交。修改检查配置后运行全量 `pnpm check`。Lint 的 error 阻断，warn 提示。

提交信息采用 Conventional Commits，例如 `feat: 添加作品首页`。本地 commit-msg 检查单条信息。CI 从事件中的目标和来源 SHA 检查将保留的全部非合并提交，覆盖中间提交、`fixup!` 等信息。在 PR 合并前整理提交。

GitHub Actions 在 PR 更新和 `main` 推送后运行。PR 必需检查为 `quality-gate`，要求验证任务实际成功。维护者可自行合入通过检查的 PR，采用 rebase merge，审批人数为 0，管理员遵守相同检查。

## 维护

依据 `ai-workflow-research`《全栈工程规范》v1.14 采用单包仓库治理、前端通用、Vite 与 React 适配。仓库维护者 Liranius 每季度复查依赖支持周期与配置例外，出现安全公告或兼容问题时提前复查。更新依赖时同步版本声明和锁文件，重新执行冻结安装和受影响的验收。TypeScript 开启 `skipLibCheck`，第三方声明文件内部的一致性不在本项目的检查范围。

当前浏览器验收覆盖桌面及窄屏 Chromium。应用入口与页面位于 `src/`，质量检查配置和命令位于仓库根目录，PR 与 Actions 记录保留每次变更的远端验证结果。
