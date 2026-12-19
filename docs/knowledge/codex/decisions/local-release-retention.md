---
title: 发布主机保留健康前版并复用静态资源
type: decision
status: accepted
project: portfolio
permalink: portfolio/codex/decisions/local-release-retention
sources:
  - deploy/README.md
  - deploy/controller.py
  - deploy/test_deploy.py
  - .github/workflows/deploy.yml
  - deploy/release.py
  - deploy/history.py
  - deploy/test_history.py
---

# 发布主机保留健康前版并复用静态资源

维护者在首次部署准备阶段确认，紧急回退必须能直接使用发布主机上的文件。首次上线后，维护者确认用 GitHub Releases 独立保存历史版本。操作步骤与兼容期参数见[发布手册](../../../../deploy/README.md)。

## Observations

- [decision] 主机保留当前版本和上一个通过复验的健康版本。清理时保护切换与恢复流程仍在引用的版本，旧页面使用的指纹资源另留兼容期。
- [decision] 只归档已通过生产复验的原始验收包。生产任务固定质量流程运行号、尝试次数、产物 ID 与 ZIP 摘要。补档和历史恢复均用独立保存的发布记录核对这些字段与完整版本号。
- [rationale] 重跑会改变最新一次尝试，归档可能在后续主线提交才完成。把生产来源固定在清单中，归档提交留在正式说明和标签上，才能跨提交复用匹配的草稿附件。
- [rationale] 同一源码重新构建可能生成不同的压缩包。把提交和包摘要一起作为身份，才能在 CI 产物过期后复现当时上线的字节。
- [consequence] 内容切换和归档各有结果。归档失败时保留已经验收的站点，先确认状态再补档，避免重复切换。
- [rationale] 故障时重新取包依赖网络和产物可用期。保留健康前版缩短了恢复路径，资源硬链接则减少了跨版本的大文件副本。
- [rationale] 版本目录和共享目录指向同一物理文件，两边读到相同内容无法证明文件完好。健康判定依赖入库时独立保存的摘要，清理也要确认到期路径仍对应原始内容。
- [consequence] 回退或修复已切到健康目标后，最终状态写入失败不能成为重新上线故障版本的理由。中断恢复需结合操作阶段、实际指针和重新验证的结果。
- [alternative] 按目录时间保留最近两版可能误删仍在恢复流程中的版本，也可能留下刚被判定异常的版本。
- [consequence] 版本和资源目录需支持同一文件系统上的硬链接。相同指纹路径必须对应相同内容，不能就地改写。长期历史归档不参与紧急回退。
