# 第三方材料

## 作品展示

Smart Cooking 的应用图标（`src/assets/smart-cooking/icon.png`）以 [Lucide](https://github.com/lucide-icons/lucide/tree/0.468.0) 的 ChefHat 为基础，调整了尺寸、线宽和配色。界面截图和合成封面中也有 Lucide 图标。保留取材版本 lucide-react 0.468.0 的[完整 ISC 声明](licenses/lucide-0.468.0.txt)，另附 [Feather 的 MIT 声明](licenses/feather.txt)（[上游原文](https://github.com/feathericons/feather/blob/v4.29.2/LICENSE)）。

中英文“来源与许可”页直接使用上述许可文件。发布这些素材时请一并保留声明。本站代码的许可不涵盖第三方图标、平台标识、小游戏码或所引史料。史料的作者、篇名、版本及出处见[展示说明](src/pages/[lang]/credits.astro)。

## 工程配置与项目知识工具

工程门禁参考 Liranius/vue-baseline 的 `b8564ebb949a4412e67cba5e643eb52c16c452e8`。知识脚本、对应测试、项目维护技能和绑定配置来自该项目的 `2f7f126fff06416afec23e4d064a3d6269055ffd`，经 basic-memory-setup 于 2026-12-07 扩展复核、状态检索和替代关系检查。以上材料适用 [MIT 许可](LICENSE)，版权归 2026 Liranius。

2026-12-08 为本项目适配 React、工作树绑定、缓存、测试与排序。Basic Memory 0.24.1 在本地单独安装，不随网站分发。

## Basic Machines / Basic Memory

上游为 [Basic Memory 的 Codex 插件](https://github.com/basicmachines-co/basic-memory/tree/1d0e09b6f4876c3f339c30e8dbfcf66e59e2c356/plugins/codex)，固定提交 `1d0e09b6f4876c3f339c30e8dbfcf66e59e2c356`。下列文件均适用 AGPL-3.0-or-later，各自保留许可。

- `.agents/skills/` 下的 bm-checkpoint、bm-decide、bm-orient、bm-remember、bm-writing 来自 engineering-standards 1.0.0 随附的官方快照，含原文、元数据、图标及各目录的 LICENSE。为保留上游内容，仅这五个目录免于格式重写，升级时重新核对来源和许可。
- [三个 schema 与许可](docs/knowledge/schemas/LICENSE)来自同一提交的 schemas，经 vue-baseline 增补项目标识、来源说明和格式。2026-12-08 将 permalink 改为 portfolio 前缀，保留原有语义。逐文件记录见各模板头部。
