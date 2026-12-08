# 仓库操作约定

- 从根目录工作。先核对当前分支、已有改动和任务范围；保留他人的修改。
- 若根目录存在 `.codegraph/`，定位或理解代码时先使用 `codegraph_explore` 或 `codegraph explore`。没有索引时直接使用常规检索，是否建立索引由维护者决定。
- 工具版本以 `.node-version`、`package.json` 和锁文件为准。使用[开发与验收命令](README.md#开发与验收)核对改动，涉及提交或 CI 时也检查失败与恢复路径。
- 配置例外就近说明原因、影响和解除条件；保留的技术债以 `TODO:` 记录。交付说明列出实际验证的命令、结果和仍未覆盖的范围。
- 实质开发先记下 HEAD，按[项目知识维护技能](.agents/skills/project-knowledge/SKILL.md)检索相关决定并核对来源。收尾运行 `pnpm knowledge:check --since <起始提交>`，仅维护有长期价值的知识。只读问答不写笔记。初始化与季度复核见[项目知识](docs/project-knowledge.md)。
