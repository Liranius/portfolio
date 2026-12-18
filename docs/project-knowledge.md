# 项目知识

本地项目 `portfolio` 绑定 `Liranius/portfolio`。README 维护开发与验收命令，AGENTS.md 维护协作入口。Git 只收录经过公开性审查的知识、背景和可公开核对的来源。公开仓库不得收录凭据、私有项目细节或会话原文。

## 本地与公开范围

交互原型、设计归档和引用原型的独立实验只在本机保存。公开决策引用站点源码和回归测试。提交检查会拦截强制加入索引的归档文件。

- 项目交接放在 `docs/handoffs/`。Basic Memory 的历史和新会话快照分别保留在 `docs/knowledge/codex/checkpoints/` 与 `docs/knowledge/codex/portfolio/`。新增私有笔记放在 `docs/knowledge/codex/private/`。这些目录仅在本机保留，克隆仓库不会恢复其中的材料。
- 已有依赖私有来源的笔记保留原路径，由根目录 `.gitignore` 单独排除。确有公开价值时，另写可独立核实的摘要，移除会话标识、机器信息和指向本地材料的引用，再按普通决策审查。
- 提交前和测试时检查 Git 索引，防止强制添加本地材料。误暂存时先检查 `git diff --cached --name-only`，用 `git restore --staged -- <文件>` 取消对应文件的暂存，保留本地原件。

## 初始化与加载

1. 准备项目指定的 Node、pnpm 和 [uv](https://docs.astral.sh/uv/)。将 uv 加入 PATH，或放在本项目缓存的 `bin/` 下。
2. 在根目录执行 `pnpm knowledge:setup`。脚本在用户缓存安装独立 Python 3.12 和 Basic Memory 0.24.1，索引知识并运行诊断。Python 传递依赖在安装时解析。首次下载模型需要网络和磁盘空间。日常命令不会自动安装或升级。
3. 执行 `pnpm knowledge:doctor`，核对项目名、知识目录、工作树缓存、MCP 和 SessionStart 上下文。新工作树重复初始化。首次索引后检查 Git 差异，确认自动补充的标识没有改变历史含义。
4. 在新 Codex 会话核对项目技能和 Basic Memory 工具，读取 `portfolio/codex/decisions/react-toolchain`。审阅 `.codex/hooks.json` 与 `scripts/knowledge.mjs` 后，由用户决定是否信任 SessionStart 和 PreCompact。命令行诊断不代替宿主的信任确认。

`.codex/basic-memory.json` 声明项目身份。`.codex/config.toml`、钩子和 `pnpm knowledge:cli` 都调用当前工作树的 `scripts/knowledge.mjs`。默认缓存为 `~/.cache/portfolio-memory`，可统一设置 `PORTFOLIO_MEMORY_CACHE` 到仓库外短路径。运行时和模型可复用，数据库及绑定保存在 `worktrees/<真实根路径的哈希>/`。不要复制其他工作树的数据库或绑定。遇到过期绑定先核对路径，保留未知配置并排查，不自动覆盖。

## 检索与维护

- 先用 MCP `search_notes` 指定项目 `portfolio`，每次查少量候选，再按标识 `read_note`。结果为空或只有旧规则时换词复查，再用 `pnpm knowledge:find 作品集 React --limit 5` 进行本地字面查询。多个词取并集，不扩展近义词。默认查现行记录，`--scope pending` 核对提议或冲突，`--scope history` 追溯历史。
- 任务开始记下 HEAD，结束执行 `pnpm knowledge:check --since <起始提交>`。起始提交必须是 HEAD 或其祖先。基点失效时改用已复核的祖先，无法确认时执行 `pnpm knowledge:check --all` 并记录历史覆盖限制。省略基点只检查工作区。检查器依赖项目内 js-yaml，独立于 Python 运行时。来源使用精确的仓库相对文件路径，外部依据另在正文保留链接。
- Liranius 每季度或在重要规则变化时执行 `pnpm knowledge:check --all`。按 `nextOffset` 用 `--offset` 补读各页，逐项复查外部依据、未关联笔记、状态和替代链。检查命令只读，零告警不能证明内容有效。只有已完成语义复核的范围可以推进基点，遗留项保留原基点。
- 旧决策被正式替代后同步维护两端关系。合并重复笔记前核对并迁移入链，保留历史快照，未经授权不删除原件。具体步骤见[项目维护技能](../.agents/skills/project-knowledge/SKILL.md)，版本和第三方范围见[许可说明](../THIRD_PARTY_NOTICES.md)。

## 复核记录

2026-12-08 首次接入，以 `392ab3b` 为改动前基点。核对了维护者保留 React 的决定及 README、依赖、ESLint 和 Vite 配置。现行决策一条，合入后再确定下一次增量复核的起点。

Windows 上的 Basic Memory 0.24.1 通过 MCP 握手及 SessionStart 组件检查。独立 Codex 诊断会话发现 6 个项目技能、27 个 MCP 工具，并读取到 React 决策。在临时 Git 仓库中，两个工作树能读取共同历史，各自写入同名探针，新进程读回各自内容，未串写。Vitest 覆盖缺失运行时、错误绑定、目录链接、来源变化、分页、历史范围及替代关系异常。

全库和增量检查均返回一条候选，未关联项和告警均为零。以提议状态筛选“作品集”时 MCP 返回空结果，使用 `pnpm knowledge:find 作品集 --limit 5` 找到现行决定，确认其状态为已接受。此验收只覆盖受控空结果下的字面回退。

2026-12-08 用户完成信任后，独立 Codex 会话通过 `hooks/list` 确认 SessionStart 和 PreCompact 均为 `trusted` 且已启用，配置错误为零。手动压缩临时会话时，宿主报告 PreCompact 执行完成，本项目收件箱记录了 `compaction_imminent`。按项目配置分别向 SessionStart 传入 `startup` 和 `compact` 事件，两次均返回 portfolio 上下文，后者还包含带会话标识的 `bm-checkpoint` 提示。

本次未在真实业务对话中触发自动压缩。多轮业务变更下的主动收录、替代决策和误收录清理仍待持续验证。下次在合入后或季度复查时核对上述遗留项。
