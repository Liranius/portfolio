# Liranius 的作品集

屏前幕后（Behind the Screen）是 Liranius 的个人网站，采用 Astro 静态生成和 React 局部交互。作品、工程实践和关于我均已迁入正式站，与双语文章共用站点导航。[来源与许可](src/pages/[lang]/credits.astro)说明演示数据、史料出处和第三方图标许可。

站名取自作品与幕后思考，作者署名为 Liranius。中英文站名由[导航文案](src/shell/routes.ts)统一维护，常规页面与 404 共用[叠窗站标](src/components/SiteBrand.astro)。保留原有的 `stack.*` 浏览器存储键，让老访客继续使用已有的语言、主题、筛选和阅读进度。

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

| 命令                                | 用途                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------ |
| `pnpm dev`                          | 启动 Astro 开发服务                                                                        |
| `pnpm build:release`                | 按正式域名构建、检查公开内容与站内链接、在 `.cache/release/` 打包                          |
| `pnpm test:deploy`                  | 在 Linux 回环地址演练正式包的发布、域名跳转、冒烟、失败与回退，先执行 `pnpm build:release` |
| `pnpm preview:editorial`            | 在 `127.0.0.1:4174` 预览含提要的独立构建                                                   |
| `pnpm build` / `pnpm preview`       | 生成 `dist/` / 在 4173 端口预览已有产物                                                    |
| `pnpm typecheck`                    | 生成 Astro 类型，检查 TS 项目和 Astro 模板                                                 |
| `pnpm lint` / `pnpm lint:fix`       | Oxlint、ESLint、Stylelint 依次检查 / 自动修复                                              |
| `pnpm format:check` / `pnpm format` | Oxfmt 检查 / 写入统一格式                                                                  |
| `pnpm test`                         | 运行首页、编译器和构建回归、CI 门禁与知识工具测试                                          |
| `pnpm check`                        | 依次检查格式、Lint、类型、单测，再生成生产构建                                             |
| `pnpm test:e2e`                     | 构建全站，在桌面及窄屏 Chromium 中分别检查公开站和编辑预览                                 |

首次执行浏览器测试前运行 `pnpm exec playwright install chromium`。Linux CI 使用 `pnpm exec playwright install --with-deps chromium`。E2E 独立启动并停止生产预览，默认占用 4173 端口。若已在预览，可用环境变量 `PORTFOLIO_E2E_PORT` 指定其他空闲端口。失败时可在 `playwright-report/` 和 `test-results/` 查看报告及 trace。构建、检查和测试命令只写生成物或缓存。

跨浏览器复验时，用 `pnpm exec playwright install webkit firefox` 安装对应内核。将环境变量 `PORTFOLIO_E2E_BROWSER` 设为 `webkit` 或 `firefox` 后运行 `pnpm test:e2e`，移除变量后恢复 Chromium。已有生产构建时，可运行 `pnpm exec playwright test e2e/home.spec.ts e2e/journeys.spec.ts` 复查导航和搜索。窄屏横滑在 Chromium 使用原生触摸输入，在 WebKit 和 Firefox 派发触摸指针事件。iOS Safari 的系统返回手势和滚动仍需真机验收。

## 全站导航与偏好

| 栏目     | 中文                                             | English                                           |
| -------- | ------------------------------------------------ | ------------------------------------------------- |
| 作品首页 | [作品集](http://127.0.0.1:5173/zh/)              | [Work](http://127.0.0.1:5173/en/)                 |
| 工程实践 | [文章与工具](http://127.0.0.1:5173/zh/practice/) | [Engineering](http://127.0.0.1:5173/en/practice/) |
| 关于我   | [个人介绍](http://127.0.0.1:5173/zh/about/)      | [About](http://127.0.0.1:5173/en/about/)          |

- `/` 和 `/articles/` 是自动选语言的入口。手动偏好优先，其次按浏览器语言选择，`zh` 和 `zh-*` 使用中文，其他使用英文。直接访问带语言的地址时以地址为准。禁用脚本后根地址仍能阅读作品和切换语言。
- 主题默认随系统实时变化。手动选择保存在 `stack.theme` 和 `stack.lang`，页脚可以恢复默认。禁用存储时，当前标签页内的客户端导航仍可保留所选主题，刷新后重新跟随系统。
- 作品页由 [WorkHome](src/components/WorkHome.astro) 在构建时按语言组装[作品演示](src/work/catalog.ts)，[React 组件](src/App.tsx)统一处理首图、筛选、预览与详情。禁用脚本可展开项目链接查看原图、视频和试玩入口。首图和画廊封面在构建时生成 WebP 缩略图，详情继续使用原始素材。
- 使用不同的浏览器语言、主题和视口验收[作品首页](http://127.0.0.1:5173/)。[作品页回归测试](e2e/work.spec.ts)覆盖跨项滚动、触屏横滑、筛选恢复、动态预览、键盘和详情。
- [工程实践页](src/pages/[lang]/practice.astro)在构建时生成双语案例、符合发布条件的专题与文章和[工具目录](src/shell/tools.json)。[页面脚本](src/practice/index.ts)管理四幕切换、筛选和视图偏好。Plumbline 和工程基线有[独立页面](src/pages/[lang]/tools/[tool].astro)，其他五个工具通过 `#tool/工具ID` 打开本地演示。部署演练不访问真实环境，跨端截图取自项目留样。
- 验收[工程实践](http://127.0.0.1:5173/zh/practice/)时，先核对首次进入和第四幕回到实践，再在虚构示例预览中检查专题封面与目录、继续阅读、七项工具的操作结果和窄屏布局。[工程实践回归测试](e2e/practice.spec.ts)包含键盘操作、深链、刷新和抽屉焦点恢复。
- [关于我](src/pages/[lang]/about.astro)在构建时生成[双语正文](src/about/content.ts)和三层电路板。[驾驶控制](src/about/road.ts)与[像素画面](src/about/scene.ts)分开，离屏或打开弹窗时暂停绘制。点击页尾作品时才加载 [React 详情](src/about/project.tsx)。
- 验收[关于我](http://127.0.0.1:5173/zh/about/)时，先核对五节正文和三处电路板跳转，再检查赛车、订单实验、团队协作和 AI 分工的切换。[关于我回归测试](e2e/about.spec.ts)还覆盖减少动态效果、弹窗关闭后的焦点、跨页清理和禁用脚本阅读。
- 顶栏搜索支持 Ctrl K 或 ⌘ K、上下键、Enter 和 Esc。第一次打开时加载当前语言的 `/{lang}/search.json`。作品与工具来自[栏目摘要](src/shell/directory.ts)，专题与文章来自内容集合。搜索结果使用正式页面或锚点，请求失败后可保留关键词原地重试。
- [异常场景](e2e/recovery.spec.ts)覆盖双语 404、失效锚点、跨页失败、搜索重试、交互组件以及图片和视频加载失败。正式托管需保留缺页状态码，见[部署说明](deploy/README.md)。
- [公共布局](src/components/SiteLayout.astro)使用 Astro ClientRouter。页面切换前保存阅读位置、取消旧页面的监听和未完成的搜索，完成后更新导航焦点。新交互在 `astro:page-load` 初始化，跨页面的监听、计时器和观察器在 `astro:before-swap` 释放。相关实现见[导航](src/site/navigation.ts)和[阅读器](src/articles/reader.ts)。
- iOS Safari 在已滚动的页面上可能显示[空白的返回预览](https://github.com/withastro/astro/issues/16058)。[导航脚本](src/site/navigation.ts)仅在这类页面即将新增历史记录时，于 `astro:before-swap` 将旧记录的 `scrollRestoration` 设为 `auto`。Astro 随后将新记录设回 `manual`。升级路由时运行[历史记录回归测试](e2e/home.spec.ts)，再用真机从滚动后的作品集进入工程实践，继续滚动并打开关于我。左缘慢拖检查预览，分别测试取消、连续返回和工具栏前进，确认位置正确且无跳动。若上游修复后移除此处理仍通过上述验收，即可删除该兼容分支。
- 正文使用 `overflow: clip` 限制转场快照范围，滚动仍由页面负责。开启「减少动态效果」时由 CSS 关闭转场动画。若在页面替换过程中调用 `skipTransition()`，WebKit 可能在反复进出专题目录时退出。如果新页面的弹窗在转场结束前打开，先结束这次转场再锁定滚动。改动转场时，在 WebKit 复验[普通动效下连续往返与连续搜索](e2e/home.spec.ts)、[专题连续往返](e2e/practice.spec.ts)和[筛选恢复](e2e/work.spec.ts)，同时检查吸顶导航和键盘焦点。

[跨栏目回归](e2e/journeys.spec.ts)从作品筛选进入工程实践，经过专题、正文和 Plumbline，切换语言后从关于我打开作品，最后核对返回后的视图、续读及恢复默认偏好。另有禁用脚本后从文章直达工具模块说明的用例。可在 `pnpm build` 后单独运行 `pnpm exec playwright test e2e/journeys.spec.ts`。

### 发布地址与 SEO

正式发布使用 `pnpm build:release`，目标为 `https://www.liranius.com/`，需要系统 `tar`。发布包不含编辑预览。[发布与回退手册](deploy/README.md)包含主机初始化、共享域名和本地演练。简历展示 `liranius.com`，该域名的本站路径通过 308 跳转到 www，保留原始路径和查询参数。财事、扫雷、气泡星星等应用保持独立。通过质量检查的主线产物可供[手动发布](.github/workflows/deploy.yml)，推送不触发上线。生产复验成功后自动归档至 GitHub Releases。首发补档、指定历史版本恢复和离线回退见[归档手册](deploy/README.md#github-releases-长期归档与指定版本恢复)。

单独验证其他域名时，将环境变量 `SITE_URL` 设为部署域名的根地址，包含 `https://`，不含子路径、查询或片段，再运行 `pnpm build`。构建将生成绝对 canonical、双语 hreflang、Open Graph 地址、`sitemap.xml` 和 `robots.txt`。站点地图只收录带语言的 HTML 页面。样文也属于公开页面。

本地不设 `SITE_URL` 即可运行。此时规范链接和语言链接使用根相对路径，省略依赖正式域名的 Open Graph 地址、站点地图和爬虫配置。

## 撰写与预览文章

运行 `pnpm dev` 后打开 [公开文章列表](http://127.0.0.1:5173/articles/)。首次访问按浏览器语言选择中文或英文。指定语言的链接直接打开对应版本。禁用脚本后，入口提供两种语言的链接。

[AI 时代的软件工程实践](http://127.0.0.1:5173/zh/series/ai-engineering/)从《当 AI 写完第一版之后》开始。直接阅读[中文序言](http://127.0.0.1:5173/zh/articles/first-release/)或[英文序言](http://127.0.0.1:5173/en/articles/first-release/)。财事样文可以直接打开[中文实验回放](http://127.0.0.1:5173/zh/articles/verify-checks/#replay)或[英文实验回放](http://127.0.0.1:5173/en/articles/verify-checks/#replay)。

- 未完成的文章和待开放的专题只放在 Git 忽略的 `src/content/local/articles/` 和 `src/content/local/series/`。运行 `pnpm preview:editorial` 在 [4174 端口](http://127.0.0.1:4174/articles/) 一起预览公开和本地内容。修改后重新运行。预览产物写入 `.cache/editorial/`。没有本地稿件时只显示公开内容。
- `pnpm test:e2e` 的第二个服务独立加载[虚构测试内容](src/content/examples/)，输出到 `.cache/examples/`。测试默认占用 4173 和 4174 两个端口。要手动看虚构示例，可使用 `node scripts/preview-editorial.mjs 4174 --fixtures`。
- 公开构建只读取 `src/content/articles/` 和 `src/content/series/`。确认中英文正文和关联素材都可以公开后再移入这些目录。提交检查会核对暂存版本，拦截误加入的本地目录和公开文章目录中的提要。未开放的编排、标题及链接同样要留在本地。

### 新增普通文章

在 `src/content/local/articles/` 中创建一个使用小写英文、数字和连字符的目录，例如 `color-study`。目录名同时用作 URL 和阅读进度的持久标识。分别写 `zh.md` 与 `en.md`，无需登记到页面或阅读器。下面是其中一个文件的最小示例。

```md
---
title: "调色练习"
description: "观察两种颜料混合后的颜色。"
status: preview
---

## 准备颜料 {#start}

第一段正文。
```

标题由布局渲染。二级标题末尾的 `{#start}` 是稳定章节键，改标题或翻译时保留。键以小写字母起头，可包含数字和分隔单词的短横线，避开布局使用的 `main` 和 `section-list`。两份正文的章节键和顺序保持一致。没有二级标题的短文可以省略目录。阅读进度按文章、章节键和章内比例保存在当前标签页，显式锚点优先。

两种语言的状态须一致。`preview` 表示提要，`sample` 表示样文，`published` 表示正式文章。**公开站只生成 `sample` 和 `published`**。顺序专题默认从第一篇开始。首篇仍是提要时，编辑预览优先推荐完整样文。公开站的文章目录、搜索、推荐、专题和站点地图共用筛选结果。专题至少有两篇可读文章时才展示，否则直接列出单篇，文章地址不变。

### 专题和交互

- 专题以 JSON 文件单独存放。`manual` 的 `entries` 按文章 ID 排列，见 [示例读本](src/content/examples/series/demo-guide.json)。持续更新的专题可用 `recent`，条目写作 `{"id":"example","date":"2026-12-16"}`，按实践日期降序显示。仅知月份可写作 `YYYY-MM`，无日期条目排在最后，见[植物观察](src/content/examples/series/demo-log.json)。专题的 `cover` 可提供封面短句 `deck`、扉页短句 `headline`、导语 `intro` 及起读篇目 `origin`。同一篇文章只能收录一次，未被收录的自动列入独立文章。可选字段 `tag` 为分类或章节短标签，`rank` 为独立文章顺序，`related` 为关联文章、工具或 Plumbline 模块 ID。`project` 指定关联作品，`illustration` 指定条目图标，`recommendedFor` 列出需要推荐本文的工具或模块 ID。两种语言的顺序和关联目标应一致。
- 序言的[双语阅读路线](src/content/articles/first-release/route.json)保留正文中的问题。为已收录的后续文章填写 `article` 后，文末会显示对应的阅读链接。没有全文的问题只显示文字。
- 嵌入交互时将相应正文写为 MDX。参考[财事样文](src/content/articles/verify-checks/zh.mdx)，两种语言共用同目录的 [实验数据](src/content/articles/verify-checks/experiment.json)。[CheckReplay](src/components/CheckReplay.astro) 在构建时校验参数，按路由选取语言，生成三组可直接阅读的结果。接近视口后再激活 React。新增专属组件时同样提供参数校验、静态结果和恢复测试。MDX 可执行代码，只收录经过审查的仓库内容。
- `pnpm build` 从 Markdown 语法树生成目录，同时检查译文、章节、专题引用和实际组件渲染。生成的 `/articles.json` 只包含文章元数据、章节与专题关系。新增文章后运行 `pnpm check`，涉及阅读交互时再运行 `pnpm test:e2e`。

## Astro 工程接入

[首页](src/pages/index.astro)在构建时渲染 `App.tsx`，浏览器关闭 JavaScript 也能阅读。需要交互的 React 组件再显式选择 `client:*` 加载方式。正文和演示素材在构建时生成，许可原文从 [licenses](licenses/) 目录读取。

### 类型检查

`pnpm typecheck` 先运行 `astro sync`，再执行 `tsc -b` 和 `astro check --tsconfig tsconfig.site.json --noSync`。CI 的 `types` 步骤使用同一入口。单独构建不会完成这些检查。

| 范围                                                                           | 检查方式                                         | 声明检查                 |
| ------------------------------------------------------------------------------ | ------------------------------------------------ | ------------------------ |
| 应用 TS/TSX、普通工具配置、测试和 E2E                                          | TypeScript 7.0.2 的 `tsc -b`                     | 完整检查                 |
| `astro.config.ts`、`src/content.config.ts`、`src/pages/**/*.ts` 与 `src/site/` | 同一 `tsc -b` 的 [site 项目](tsconfig.site.json) | 仅此项目跳过声明内部检查 |
| `src/**/*.astro` 模板和前置脚本                                                | `astro check` 调用 TypeScript 6.0.3 的 JS API    | 继承 site 项目           |

所有项目保留 `strict`。通用逻辑和 React 组件留在普通应用目录，Astro 相关的适配代码集中在 `src/site/`。Astro 环境声明和生成的内容声明会重复定义 `CollectionKey` 等符号。维护者 Liranius 升级 Astro 或编译器时运行 `pnpm exec astro sync` 和 `pnpm exec tsc -p tsconfig.site.json --skipLibCheck false` 复验。冲突消失后移除 site 的覆盖，并执行完整检查。

`@astrojs/check` 0.9.12 的 TypeScript 同伴依赖只接受 5 或 6。根依赖 `typescript` 指向微软的 `@typescript/typescript6` 包，提供 JS API 和 `tsc6`，实际版本以锁文件和 `pnpm exec tsc6 -v` 为准。`typescript7` 是原生编译器的包别名，提供默认 `tsc`。这个名称避免被解析成 ESLint 的可选 `@typescript/native` 同伴依赖。保留严格同伴检查。待 Astro 检查器和解析器均支持同一编译器后，再复验并合并依赖。

### 格式、静态检查与回归

- Oxfmt 统一处理 Astro、MDX 和既有文件。显式安装的 `@astrojs/compiler-rs` 匹配 Oxfmt 的同伴版本，Astro 使用自己的编译器版本。升级时复核能否统一。交接快照与私有材料只保存在本地，保留原文。公开决策和项目文档仍参与格式检查。收录范围见[项目知识说明](docs/project-knowledge.md)。
- ESLint 的 TypeScript 解析器与 Astro 插件共用 JS API。Oxlint 继续检查 TS/TSX 的类型相关规则。Astro 模板的样式放在 `src/` 下独立 CSS 文件，由 Stylelint 检查。ESLint 拦截模板里的 `<style>`，提交钩子同步执行相应的格式与语法检查。
- [工程回归测试](tests/astro-foundation.test.mjs)在 `.cache/` 生成隔离站点，验证编译器、模板类型、失效的 MDX 导入、章节键、回放参数及修复后的静态输出。[内容测试](tests/articles.test.ts)覆盖双语配对、专题和实验数据。CI 沿用 `unit` 和 `build` 步骤。

## 提交与合并

从功能分支向 `main` 发起 PR。首次安装依赖后运行 `pnpm hooks:install`。如果已配置 `core.hooksPath`，先核对已有钩子职责再合并。首次接入或修改检查配置后运行全量 `pnpm check`。

提交前 Lefthook 对既有文件类型沿用暂存修复。对 `src/` 中的 Astro 和 MDX 只检查，错误会阻断提交。Lefthook 2.2.4 在部分暂存的文件中恢复未暂存内容时，如果格式化改变了行数，插入位置可能偏移。可先用 `pnpm exec oxfmt --write <路径>` 格式化，再选择要暂存的内容。升级 Lefthook 后用前置脚本增行、文末保留未暂存内容的样例复核。

提交信息采用 Conventional Commits，例如 `feat: 添加作品首页`。本地 commit-msg 检查单条信息。CI 从事件中的目标和来源 SHA 检查将保留的全部非合并提交，覆盖中间提交、`fixup!` 等信息。在 PR 合并前整理提交。

GitHub Actions 在面向 `main` 的 PR 更新和 `main` 推送后运行。[工作流](.github/workflows/quality.yml)逐项核对 13 个必需步骤的原始结果、签出提交与事件 SHA。PR 验证合并结果，独立的 `quality-gate` 再向 GitHub 核对来源分支最新提交。结果缺失、跳过、失败、取消或过期均不能通过。保持来源分支与目标分支同步，修复问题后推送新提交。基础设施故障可重跑最新提交的工作流。维护者可自行合入通过检查的 PR，仅允许 rebase merge，审批人数为 0，管理员遵守相同检查。

## 维护

仓库维护者 Liranius 每季度复查依赖支持周期、配置例外、平台规则和项目知识，出现安全公告或兼容问题时提前复查。依赖更新同步精确版本和锁文件，重新执行冻结安装和受影响的验收。新增配置例外需记录影响、替代措施、负责人和解除条件。应用当前无必填环境变量，Vite 暴露给客户端的值必须可公开。仅提交不含秘密的 `.env.example`。

默认浏览器验收覆盖桌面及窄屏 Chromium，可通过 `PORTFOLIO_E2E_BROWSER` 复验 WebKit 和 Firefox。应用入口与页面位于 `src/`，质量检查配置和命令位于仓库根目录，PR 与 Actions 记录保留每次变更的远端验证结果。

## 项目知识

在 PATH 中安装 uv 后运行 `pnpm knowledge:setup` 和 `pnpm knowledge:doctor`。新工作树需单独初始化。日常检索、来源维护、缓存和信任边界见[项目知识说明](docs/project-knowledge.md)，agent 入口见 [AGENTS.md](AGENTS.md)。日常构建和 CI 无需安装 Python 或 Basic Memory。

## 工程规范接入记录 v1.18

2026-12-08 从 v1.14 升级。依据 `ai-workflow-research`《全栈工程规范》v1.18 和 engineering-standards 1.0.0，保留 React 单包架构。以下为当时的接入记录，以 `392ab3b` 为改动前基点。复验由 Liranius 负责。当前编译和检查范围见 [Astro 工程接入](#astro-工程接入)。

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
