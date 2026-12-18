# 栈间发布与回退

简历使用 `liranius.com`。站点的规范地址为 `https://www.liranius.com/`。应用部署只替换静态文件，不运行包中的脚本，不改 Nginx，也不重启服务。主机初始化、入口配置和实际发布分开操作。

## 本地演练

在仓库根目录按[工程说明](../README.md#开发与验收)安装依赖。构建需要系统 tar。模拟器需要普通 Linux 用户、支持 SHA-256 仓库的 Git、Python 3.10+、Nginx、OpenSSL、OpenSSH 客户端和服务端。使用有私有主目录的 Linux 用户，避免 OpenSSH 拒绝不安全的上级目录。无需启动系统服务或提供真实凭据。

```sh
pnpm check
pnpm build:release
pnpm test:deploy
pnpm exec playwright test
```

Windows 可在本机运行构建和浏览器测试，再在同一目录运行 `wsl.exe -d Ubuntu -- python3 -B deploy/test_deploy.py`。如果工作树由 Git for Windows 创建，且 `.git` 文件指向 Windows 盘符路径，演练会通过 WSL 调用 `git.exe` 读取提交号。若 Nginx 来自解压的软件包，给测试脚本传入 `--nginx /path/to/nginx --mime /path/to/mime.types`。OpenSSH 服务端默认位于 `/usr/sbin/sshd`。

- [构建脚本](../scripts/build-release.mjs)将正式域名写入双语页面，检查公开范围、站内链接和 SEO，再将 `dist/` 的内容写入 `.cache/release/portfolio.tar.gz` 及同名 `.sha256` 文件。构建失败时不要使用残留旧包。
- [模拟器](test_deploy.py)只绑定回环地址。用临时证书、主机密钥、受限公钥和独立版本目录，启动 Nginx 与 sshd，退出时清理本次临时目录。GitHub API 由测试数据替代，同域应用由保留原跳转行为的本地响应代替。模拟器不创建系统用户，不复用本机 SSH 配置。
- 首次模拟发布使用当前工作树的完整 `HEAD`。CI 另核对 `GITHUB_SHA`。演练覆盖从客户端到控制器的四种手动操作，验证短提交号、错误长度的摘要和只差最后一位的提交号均会被拒绝。
- 正向路径包括实际 HTTP 和 TLS 请求、首次发布、升级、保留旧资源与手动回退。反向路径涵盖非主线或失败构建、过期产物、包或摘要不匹配、未知主机密钥、非法操作、路径越界、软链接、资源冲突、陈旧基线、并发锁、切换后 404、中断和恢复失败。
- 故障演练用临时 Nginx 同时模拟主页 500 与同域入口 503，检查手动回退、修复发布、自动恢复和中断恢复。另模拟切换时新增的 503，核对原版本健康与异常时的处理差异。
- `pnpm exec playwright test` 复用当前正式构建并另启编辑预览。浏览器测试和模拟器均依赖这次构建，期间不要用普通构建覆盖它。

## 域名和共享入口

先比对完整虚拟主机，保留所有已存在的站点、证书、验证路径、限流和安全头。共享站点的 `location /`、默认 root、其他应用的路径和错误处理都保持原样。以下 include 由运维人员在实际接入时安装，文件名和目录须与主机一致。

1. 在端口 80 和 443 **两个**处理 `liranius.com`、`www.liranius.com` 的 server 中，各放一份 `include /etc/nginx/snippets/portfolio-canonical.conf;`。放在原有 host 判断或 return 前面，避免 HTTP 裸域名先绕到 HTTPS 裸域名。[域名规则](portfolio-canonical.conf)用规范化路径划定范围，用原始 `$request_uri` 保留编码与查询参数，跳转目的域名固定为 www。片段只放入这两个站点，不放到默认站点。
2. 在同一个 443 server 中放入 `include /etc/nginx/snippets/portfolio.nginx.conf;`，排在通用正则 location 之前。核对已有精确匹配与更长前缀。[静态资源规则](portfolio.nginx.conf)使用 `/srv/portfolio/current` 和 `/srv/portfolio/shared`。HTML 与 JSON 每次重验证，有指纹的资源缓存一年。站内缺页返回双语 404，缺失的脚本和其他应用的错误由各自规则处理。
3. 接入前复查根文件的所有权。若已有站点地图或全域爬虫策略，应先合并并调整对应路由。当前发布包的 robots 允许抓取并指向 www 的站点地图。
4. 首次变更前保存原有配置和根入口，记录同域应用基准响应。先检查候选配置 `nginx -t`，通过后由运维人员在获准窗口平滑加载。确认初始首页、域名跳转和同域应用均正常后，再执行首次发布。配置变更引发异常时还原原配置、重新检查并平滑加载。控制器只能回退站点内容。

| 请求                                                                                                | 预期                                           |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `http://liranius.com/?from=cv`                                                                      | 308 直达 `https://www.liranius.com/?from=cv`   |
| `https://liranius.com/zh/practice/?v=a%2Fb`                                                         | 308 到相同路径、相同查询的 HTTPS www 地址      |
| 裸域名下的 `/zh`、`/en`、`/articles`、`/_astro` 及各自子路径                                        | 308 到 HTTPS www，包含搜索 JSON                |
| 裸域名下的 `/index.html`、`/404.html`、`/articles.json`、`/mark.svg`、`/sitemap.xml`、`/robots.txt` | 308 到 HTTPS www。404 文件仅供内部错误处理     |
| `/finevent/`、`/minesweeper/`、`/bubble-star-game/`、`/enough/` 和其他未认领路径                    | 沿用该应用或共享站点的规则，包括财事既有的 308 |

## 首次准备发布身份

以下为获准上线后由运维人员完成的步骤。本地演练只使用 `--render-key`，不执行主机初始化。

1. 为本站生成独立 Ed25519 发布密钥。保管私钥，在受保护的渠道单独核验主机公钥。运维交互密钥和其他项目的 CI 密钥都不参与本站发布。
2. 从已审核的提交取出 [初始化脚本](prepare-host.sh) 和 [固定控制器](controller.py)。在空白目标上由管理员执行 `bash deploy/prepare-host.sh --initialize /path/to/portfolio.pub /path/to/current-public-index.html`。第二个文件是已确认公开的原首页，只复制这一个文件作为 `initial`。脚本发现同名身份、目录或部分初始化时停止，需先人工核对。脚本不会安装 Nginx 片段。
3. 脚本创建无 sudo 授权的独立系统账号 `portfolio-deploy`。家目录、公钥和控制器归 root，发布身份仅维护本站数据目录。公钥使用 [OpenSSH 受限命令](https://man.openbsd.org/sshd.8#AUTHORIZED_KEYS_FILE_FORMAT)执行 `/usr/bin/python3 -I -B /usr/local/lib/portfolio/controller.py`。核实主机策略允许该账号仅使用指定公钥，不允许密码、其他授权密钥、通用命令或转发。先在新会话验证 status，并确认任意其他命令被拒绝。保留独立运维登录。
4. 需要 Python 3.10+、可用的系统 CA、Nginx 从本机回环 443 提供正确域名的证书，以及同文件系统的版本目录与共享资源目录。升级控制器时先审核差异并由运维身份另行安装，发布包不能替换它。
5. 在 GitHub 创建受保护的 [production 环境](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)，只允许受保护的 main，按项目权限设置审批。环境密钥仅在手动工作流的发布步骤注入。保护分支、工作流与控制器变更。

| 环境 Secret             | 内容                                                              |
| ----------------------- | ----------------------------------------------------------------- |
| `PORTFOLIO_SSH_HOST`    | 已核验的主机名或 IPv4 地址，不含账号、协议和端口                  |
| `PORTFOLIO_SSH_PORT`    | 可选，默认 22                                                     |
| `PORTFOLIO_KNOWN_HOSTS` | 从可信入口核验的该主机 SSH 公钥记录，非默认端口使用 `[host]:port` |
| `PORTFOLIO_DEPLOY_KEY`  | 本站专用自动化私钥，对应初始化公钥。非交互执行，保留完整换行      |

## 手动发布与恢复

[质量流程](../.github/workflows/quality.yml)负责构建、隔离部署演练和浏览器验收。仅主线推送保存两个文件，保留 14 天。记录通过检查的运行 ID、提交、操作前版本和结果。推送、PR、重新运行 CI 均不会自动上线。

在 [Portfolio release](../.github/workflows/deploy.yml) 选择 main。先单独执行 `status`，核对当前版本与上次成功记录。默认串行执行，服务端还有独占锁。不要在进行中的操作上重发请求。

| operation  | ci_run                                             | expected                           | 作用                                                                                |
| ---------- | -------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------- |
| `status`   | 空                                                 | 空                                 | 返回当前指针 current、最后验证版本 verified、可回退版本 previous 和中断目标 pending |
| `publish`  | 同一 main 提交成功的 Portfolio quality 推送运行 ID | 刚确认的 current，首次为 `initial` | 上传已验证的静态包，成功后仅将通过复验的原版本设为 previous                         |
| `rollback` | 空                                                 | 刚确认的 current                   | 只回退至 previous。通过后清空 previous，避免重复回退重新上线问题版本                |
| `recover`  | 空                                                 | 经核对的 pending                   | 仅在有中断记录时切回 verified，复验通过才解除阻断                                   |

[发布客户端](release.py)核对分支、工作流、来源仓库、CI 结果、重跑次数、提交和[产物摘要](https://docs.github.com/en/rest/actions/artifacts)。校验外层 ZIP、内部 SHA-256 和 main 最新提交后，只发送静态归档。产物过期或缺少本次重跑的包时，应对最新 main 完整重跑质量流程。

1. 控制器核对版本、摘要、文件类型、路径、体积及内容。除初始版本 `initial` 外，版本 ID 为 `<完整 Git 提交号>-<发布包 SHA-256 摘要>`。本站仓库使用 SHA-256，两段各为 64 位小写十六进制字符。回退和恢复时复制状态查询返回的完整 ID，不能使用缩写。解包后先增量挂接带指纹的资源，不覆盖同名异内容文件。旧资源和发布目录保持可用，清理时另行核对磁盘空间、引用与回退期限。
2. 发布前复验当前主页。若出现 `baseline-unhealthy`，允许用新包修复，成功后保留更早的 previous。没有更早版本或它与目标相同时清空 previous，避免回到已知故障版本。版本比对、独占锁和 pending 检查仍然生效。
3. 记录待处理目标并原子替换 `current` 链接。切换后的本站必须通过 TLS 回环检查，覆盖根入口、双语页面、搜索、文章、错误响应、缓存、视频分段请求和域名跳转。无文章或视频时跳过对应项。初始欢迎页只检查根入口和域名跳转。
4. 对比财事、扫雷和气泡星星入口在切换前后是否返回 200。持续异常会报告 `sibling-existing`。若原主页健康，正常发布后新增的同域异常触发自动回退。修复发布、手动回退和中断恢复遇到新增异常时报告 `sibling-new`，保留已通过检查的主页。看到同域告警后，另行核实受影响应用的入口、业务和共享配置。
5. 切换后本站检查失败会自动恢复切换前的版本并复验。自动恢复只检查本站。恢复失败保留 pending。初次回退恢复原欢迎页内容，撤销域名与 Nginx 配置仍由运维人员完成。若连接中断，先查状态，锁仍被占用时等待当前动作结束。确认 pending 后再执行 recover。发现指针与记录不符，或无法通过恢复复验时，应暂停操作并由运维人员核实。
6. 上线前补验 iPhone Safari、VoiceOver、素材许可、微信入口及简历自述。上线后核对公网 TLS、代理缓存、旧标签页、分享链接、同域应用关键业务和错误率。观察异常时按上表处理，保留操作证据。主机变更记录与发布记录分别维护。
