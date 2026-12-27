# 开发日志

按改动逐条记录，最新的在最上面。这里记**过程**（什么时候改了什么、为什么改、怎么验的），
`CHANGELOG.md` 只记**结果**（每个版本对外有什么变化），两者不重复。

- 自动维护：`.github/workflows/devlog.yml` 在每次向 `main` 推送触及 `novelgraph/**` 的提交后追加一条。
  提交信息里带 `[skip devlog]` 可跳过（workflow 自己写日志时就是这么标记的，避免无限触发）。
- 手写条目也放在同一位置（下方标记之后），保持「最新在上」。
- 时间统一北京时间（`+08:00`），取自 git 提交时间，不是文件写入时间。

<!-- DEVLOG:INSERT -->

## 2026-12-27 08:19:45 +08:00 · `f7f33c83`
- **提交**：fix(novelgraph): 不再生成 .md.bak，并提供清理命令
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/scripts/smoke-test.ts`（修改）
  - `novelgraph/src/io/backup-cleaner.ts`（新增）
  - `novelgraph/src/io/node-writer.ts`（修改）
  - `novelgraph/src/io/props-writer.ts`（修改）
  - `novelgraph/src/io/transaction.ts`（修改）
  - `novelgraph/src/io/type-rename.ts`（修改）
  - `novelgraph/src/main.ts`（修改）
  - `novelgraph/src/ui/settings-tab.ts`（修改）
  - `novelgraph/src/ui/text-prompt.ts`（修改）

## 2026-12-27 08:00:50 +08:00 · `610cc323`
- **提交**：feat(novelgraph): 画布长按就地新建节点 + 节点加子节点
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/src/ui/new-node-modal.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）

## 2026-12-27 07:49:02 +08:00 · `0bf197d7`
- **提交**：feat(novelgraph): 树形裂变布局
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/scripts/smoke-test.ts`（修改）
  - `novelgraph/src/graph/tree-layout.ts`（新增）
  - `novelgraph/src/view/graph-view.ts`（修改）

## 2026-12-27 07:45:58 +08:00 · `f7d17ed8`
- **提交**：feat(novelgraph): 配置导入导出 + 类型改名迁移
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/scripts/smoke-test.ts`（修改）
  - `novelgraph/src/io/config-io.ts`（新增）
  - `novelgraph/src/io/type-rename.ts`（新增）
  - `novelgraph/src/main.ts`（修改）
  - `novelgraph/src/ui/json-file-suggest.ts`（新增）
  - `novelgraph/src/ui/settings-tab.ts`（修改）
  - `novelgraph/src/ui/text-prompt.ts`（新增）

## 2026-12-27 07:41:51 +08:00 · `9babcff6`
- **提交**：feat(novelgraph): 面板内编辑节点属性 + 入向关系可编辑
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/scripts/smoke-test.ts`（修改）
  - `novelgraph/src/io/props-writer.ts`（新增）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/ui/node-props-modal.ts`（新增）
  - `novelgraph/src/view/graph-view.ts`（修改）

## 2026-12-27 07:37:45 +08:00 · `60611aa4`
- **提交**：feat(novelgraph): 拖拽碰撞建边 + 权重参与布局
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/scripts/smoke-test.ts`（修改）
  - `novelgraph/src/graph/collision.ts`（新增）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/ui/collision-link-modal.ts`（新增）
  - `novelgraph/src/ui/settings-tab.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）
  - `novelgraph/styles.css`（修改）

## 2026-12-27 07:33:20 +08:00 · `66203c74`
- **提交**：feat(novelgraph): 五槽位批量追加 + 多文件写入事务
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/scripts/smoke-test.ts`（修改）
  - `novelgraph/src/io/transaction.ts`（新增）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/ui/node-suggest.ts`（新增）
  - `novelgraph/src/ui/settings-tab.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）
  - `novelgraph/styles.css`（修改）

## 2026-12-27 07:23:01 +08:00 · `34db8db1`
- **提交**：feat(novelgraph): 实时物理仿真（d3-force），拖拽带弹簧牵引与回弹
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package-lock.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）

## 2026-12-27 07:10:11 +08:00 · `3a70375c`
- **提交**：feat(novelgraph): 布局内核换成 fcose，观感对齐核心图谱
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package-lock.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）

## 2026-12-27 07:00:44 +08:00 · `03dc1a85`
- **提交**：feat(novelgraph): 力度面板 + 交互动效
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/ui/settings-tab.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）
  - `novelgraph/styles.css`（修改）

## 2026-12-27 06:54:55 +08:00 · `898c3452`
- **提交**：feat(novelgraph): 界面重做（主题取色 / 选中聚焦 / 同心圆布局 / 图例 / 窄屏适配）
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）
  - `novelgraph/styles.css`（修改）

## 2026-12-27 06:42:07 +08:00 · `15b1f359`
- **提交**：feat(novelgraph): 按文件夹名推断类型 + 批量补写 type
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/scripts/smoke-test.ts`（修改）
  - `novelgraph/src/graph/builder.ts`（修改）
  - `novelgraph/src/main.ts`（修改）
  - `novelgraph/src/parser/node-parser.ts`（修改）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/ui/fill-types-modal.ts`（新增）
  - `novelgraph/src/ui/settings-tab.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）
  - `novelgraph/styles.css`（修改）

## 2026-12-27 06:36:05 +08:00 · `2aa4ff6c`
- **提交**：feat(novelgraph)!: 扫描收敛为一个图谱根目录，类型只看 frontmatter
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/scripts/smoke-test.ts`（修改）
  - `novelgraph/src/graph/builder.ts`（修改）
  - `novelgraph/src/parser/node-parser.ts`（修改）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/ui/new-node-modal.ts`（修改）
  - `novelgraph/src/ui/new-type-modal.ts`（修改）
  - `novelgraph/src/ui/settings-tab.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）

## 2026-12-27 06:27:36 +08:00 · `4ed6b7f6`
- **提交**：feat(novelgraph): 目录可点选 + 扫描诊断 + 口径收紧到目录
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/scripts/smoke-test.ts`（修改）
  - `novelgraph/src/parser/node-parser.ts`（修改）
  - `novelgraph/src/ui/folder-suggest.ts`（新增）
  - `novelgraph/src/ui/settings-tab.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）
  - `novelgraph/styles.css`（修改）

## 2026-12-27 06:15:00 +08:00 · `552d8a29`
- **提交**：feat(novelgraph): 正文 wikilink 也进图（双通道关系）
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）
  - `novelgraph/scripts/smoke-test.ts`（修改）
  - `novelgraph/src/graph/builder.ts`（修改）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/ui/settings-tab.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）

## 2026-12-27 06:04:48 +08:00 · `b9728d54`
- **提交**：chore(release): 0.3.1 —— 视图内设置浮层 + 面板内编辑关系
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）

## 2026-12-27 06:04:03 +08:00 · `f624dfd4`
- **提交**：feat(novelgraph): 视图内设置浮层 + 面板内编辑关系写回（FR-12 出向）
- **改动**：
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/src/io/node-writer.ts`（新增）
  - `novelgraph/src/ui/relation-modal.ts`（新增）
  - `novelgraph/src/view/graph-view.ts`（修改）
  - `novelgraph/styles.css`（修改）

## 2026-12-27 05:56:21 +08:00 · `13da2309`
- **提交**：chore(release): 0.3.0 —— 类型注册表发版
- **改动**：
  - `manifest.json`（修改）
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/manifest.json`（修改）
  - `novelgraph/package.json`（修改）

## 2026-12-27 05:40:39 +08:00 · `566e02e1`
- **提交**：docs(novelgraph): CHANGELOG 与 PRD 同步 FR-16/FR-17 完成状态
- **改动**：
  - `novelgraph/CHANGELOG.md`（修改）
  - `novelgraph/docs/PRD.md`（修改）

## 2026-12-27 05:40:18 +08:00 · `4e026a31`
- **提交**：feat(novelgraph): 关系类型注册表与边样式（FR-17）
- **改动**：
  - `novelgraph/src/graph/builder.ts`（修改）
  - `novelgraph/src/main.ts`（修改）
  - `novelgraph/src/relation-types.ts`（修改）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/ui/new-relation-modal.ts`（新增）
  - `novelgraph/src/ui/settings-tab.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）

## 2026-12-27 05:38:05 +08:00 · `67f46d49`
- **提交**：feat(novelgraph): 节点类型注册表可配置化（FR-16）
- **改动**：
  - `novelgraph/src/graph/builder.ts`（修改）
  - `novelgraph/src/main.ts`（修改）
  - `novelgraph/src/parser/node-parser.ts`（修改）
  - `novelgraph/src/types.ts`（修改）
  - `novelgraph/src/ui/new-node-modal.ts`（修改）
  - `novelgraph/src/ui/new-type-modal.ts`（新增）
  - `novelgraph/src/ui/settings-tab.ts`（修改）
  - `novelgraph/src/view/graph-view.ts`（修改）
  - `novelgraph/styles.css`（修改）

## 2026-12-27 05:34:38 +08:00 · `0daa2078`
- **提交**：docs(changelog): 记录五槽位、引力布局、裂变与事务
- **改动**：
  - `novelgraph/CHANGELOG.md`（修改）

## 2026-12-27 05:34:36 +08:00 · `5f607a86`
- **提交**：docs(data-model): 新增 §12 说明节点权重存 data.json 而非 Markdown
- **改动**：
  - `novelgraph/docs/data-model.md`（修改）

## 2026-12-27 05:34:32 +08:00 · `38208ceb`
- **提交**：docs(prd): 权重改为布局引力模型，碰撞连线扩为写入策略，新增五槽位/树形裂变/多文件事务
- **改动**：
  - `novelgraph/docs/PRD.md`（修改）

## 2026-12-27 05:13:59 +08:00 · `eeae958b`
- **提交**：docs(changelog): Unreleased 计划按 v0.3/v0.4/v0.5 分组重写
- **改动**：
  - `novelgraph/CHANGELOG.md`（修改）

## 2026-12-27 05:13:58 +08:00 · `80998480`
- **提交**：docs(data-model): 补充节点/关系类型注册表结构与三条约定
- **改动**：
  - `novelgraph/docs/data-model.md`（修改）

## 2026-12-27 05:13:56 +08:00 · `af6a9a45`
- **提交**：docs(prd): 追加 FR-16~FR-21 可配置类型/权重/碰撞连线/批量操作，扩写 FR-12，校准 v0.2.0 发布状态
- **改动**：
  - `novelgraph/docs/PRD.md`（修改）

## 2026-12-27 04:11:09 +08:00 · `f72a62d1`
- **提交**：docs(novelgraph): 发布清单补 DEVLOG，PRD 里程碑与完成度对齐现状
- **改动**：
  - `novelgraph/docs/PRD.md`（修改）
  - `novelgraph/docs/SOP.md`（修改）

## 2026-12-27 04:04:20 +08:00 · `f20e803f`
- **提交**：style(devlog): 条目格式与手写保持一致（sha 反引号、中文状态词）
- **改动**：
  - `.github/workflows/devlog.yml`（修改）
  - `novelgraph/CHANGELOG.md`（修改）

## 2026-12-27 04:02:15 +08:00 · 30061777
- **提交**：docs(devlog): 补记 6 条遗漏改动并触发自动记录验证
- **改动**：
  - novelgraph/docs/DEVLOG.md（M）

## 2026-12-27 04:01:40 +08:00 · `59739190`
- **提交**：refactor(devlog): 改为最小配置版，去除 concurrency 与 paths-ignore
- **改动**：`.github/workflows/devlog.yml`
- **原因**：首次运行报 `No jobs were run`（零作业），无任何日志可查。逐项剔除可疑配置：job 级 `if`、`concurrency`、`paths-ignore`，只看最小配置能不能跑起来
- **验证**：最小版仍待远端验证；跳过逻辑（`[skip devlog]`、同 sha 去重）已本地实测

## 2026-12-27 03:54:08 +08:00 · `a94de05`
- **提交**：docs(novelgraph): CHANGELOG 记录 devlog 跳过判断的修正
- **改动**：`novelgraph/CHANGELOG.md`

## 2026-12-27 03:53:59 +08:00 · `e0e779fd`
- **提交**：fix(devlog): 去掉 job 级 if，跳过判断移进脚本
- **改动**：`.github/workflows/devlog.yml`
- **原因**：job 级条件判假时 GitHub 直接不生成 job，运行页只剩「没有运行任何作业」，连一行日志都没有
- **改法**：job 无条件启动，`[skip devlog]` 的匹配改成脚本里的 `case`，命中就 `exit 0`

## 2026-12-27 03:38:07 +08:00 · `081cd30a`
- **提交**：ci(devlog): 增加 workflow_dispatch 手动触发入口
- **改动**：`.github/workflows/devlog.yml`
- **原因**：推送触发链路异常时，需要一个不依赖 push 的手动入口做对照实验

## 2026-12-27 03:34:15 +08:00 · `1cb4b619`
- **提交**：docs(novelgraph): README 补上开发日志与 devlog workflow 说明
- **改动**：`novelgraph/README.md`
- **要点**：文档列表加入 DEVLOG；workflow 表格补 `devlog.yml` 一行；顺带修了「图谵布局算法」错字

## 2026-12-27 03:33:43 +08:00 · `1241ae78`
- **提交**：docs(devlog): 建立开发日志并新增自动追加 workflow
- **改动**：`novelgraph/docs/DEVLOG.md`（新增）、`.github/workflows/devlog.yml`（新增）
- **决策**：日志与 CHANGELOG 分工——前者记过程（每次改动），后者记结果（每版本）；时间取 git 提交时间而非写入时间

## 2026-12-27 03:27:45 +08:00 · `d0876559`
- **提交**：chore(novelgraph): 入库 package-lock.json，CI 改用 npm ci 可复现构建
- **改动**：新增 `novelgraph/package-lock.json`（43 个包，lockfileVersion 3）；lock 内根版本同步 0.2.0
- **原因**：`package.json` 里是 `^` 范围，没有 lockfile 时每次安装都重新解析，CI 与本地结果会漂移；入库后 `npm ci` 才真正生效
- **验证**：`rm -rf node_modules && npm ci` → `npm run build`（main.js 480433 字节）→ `npm run test:smoke` 全过
- **影响**：CI 从「回退 npm install」切到 lock 分支；lock 里 `resolved` 指向 npmmirror，runner 会跨境拉包

## 2026-12-27 03:19:03 +08:00 · `a7c19ab7`
- **提交**：docs(novelgraph): README 补充命令与发布说明，新增更新机制文档
- **改动**：重写 `README.md`（命令表 6 条、自动构建说明、发版命令）；新增 `docs/UPDATE.md`
- **原因**：热更新与分发路径（手动覆盖 / symlink + Hot Reload / BRAT / 进市场）之前只散在对话里
- **影响**：`docs/` 从 4 篇增至 5 篇

## 2026-12-27 03:18:40 +08:00 · `53ccfe19`
- **提交**：release(novelgraph): 升版到 0.2.0 并整理更新日志
- **改动**：`manifest.json`、`package.json`、`versions.json` 同步 0.2.0；`CHANGELOG.md` 合并 0.1.0 未发版内容，改写为 `[0.2.0] - 2026-12-27`
- **原因**：两个新命令要发出去，而 0.1.0 从未单独发版，不必留空壳段落

## 2026-12-27 03:17:54 +08:00 · `549609aa`
- **提交**：feat(novelgraph): 新增更新检查与 Markdown 关系表导出
- **改动**：`src/main.ts` 新增 `check-update` 与 `export-relation-table`，以及 `compareVersions`。前者用 `requestUrl` 读 `api.github.com/repos/gardeniaChen/my-project/releases`，过滤 draft/prerelease、去掉 `novelgraph-v` 前缀后做数值比较；后者导出五列 Markdown 表，备注里的 `|` 做转义
- **设计取舍**：只在手动执行命令时联网，不在后台轮询

## 2026-12-27 03:17:40 +08:00 · `88bdc180`
- **提交**：ci(novelgraph): 构建增加产物自检与 lockfile 回退，发版支持双 tag 格式
- **改动**：两个 workflow 重写 —— `concurrency` 取消旧跑、`timeout-minutes: 10`、有 lockfile 走 `npm ci` 否则 `npm install`、产物自检（三件套存在 / main.js ≥ 100000 字节 / manifest 为合法 JSON / `id` 必须等于 `novelgraph`）、构建摘要写 `$GITHUB_STEP_SUMMARY`；发版 tag 同时支持 `novelgraph-v*` 与 `[0-9]*.[0-9]*.[0-9]*`，并校验 tag 与 manifest 版本一致
- **原因**：静态资源 404、bundle 被截断这类问题只有自检能挡住
- **影响**：artifact 保留 30 天

## 2026-12-27 03:03:23 +08:00 · `7301d176`
- **提交**：ci(novelgraph): 新增云端构建与 tag 自动发版 workflow
- **改动**：新增 `.github/workflows/build-novelgraph.yml`、`.github/workflows/release-novelgraph.yml`
- **原因**：`main.js` 是构建产物不入库，需要云端把三件套编译出来挂到 Release

## 2026-12-27 02:48:53 +08:00 · `aa042f0d`
- **提交**：chore(my-project): 节点模板、冒烟测试与仓库级 GitHub 模板
- **改动**：`templates/{character,faction,location,event}.md`；`scripts/mock-obsidian.js`、`scripts/smoke-test.ts`（esbuild 别名替换 `obsidian`，不启动 Obsidian 也能测解析与反向边）；仓库根 `.github/PULL_REQUEST_TEMPLATE.md`、`.github/ISSUE_TEMPLATE/{bug_report.yml,feature_request.yml}`

## 2026-12-27 02:48:39 +08:00 · `3a472472`
- **提交**：docs(novelgraph): 数据模型、关系字典、更新日志与贡献指南
- **改动**：`docs/data-model.md`、`docs/relation-types.md`、`CHANGELOG.md`、`CONTRIBUTING.md`

## 2026-12-27 02:48:19 +08:00 · `4536223f`
- **提交**：docs(novelgraph): 产品需求文档与维护 SOP
- **改动**：`docs/PRD.md`、`docs/SOP.md`

## 2026-12-27 02:47:58 +08:00 · `d87400ac`
- **提交**：feat(novelgraph): 图谱视图与样式
- **改动**：`src/view/graph-view.ts`（独立 `ItemView`，Cytoscape 渲染、筛选、详情面板）、`styles.css`

## 2026-12-27 02:47:38 +08:00 · `02320260`
- **提交**：feat(novelgraph): 插件入口、设置面板与新建节点弹窗
- **改动**：`src/main.ts`、`src/ui/new-node-modal.ts`、`src/ui/settings-tab.ts`

## 2026-12-27 02:47:20 +08:00 · `577f9a8a`
- **提交**：feat(novelgraph): 数据模型、关系字典、Frontmatter 解析与图谱构建
- **改动**：`src/types.ts`、`src/relation-types.ts`、`src/parser/node-parser.ts`、`src/graph/builder.ts`
- **要点**：关系目标支持 wikilink / 纯名称 / 相对路径 / 别名四种写法；按字典反向补全边并单独标记

## 2026-12-27 02:47:02 +08:00 · `ac4c2d19`
- **提交**：feat(novelgraph): 新增小说关系图谱应用的工程骨架与文档
- **改动**：`manifest.json`、`package.json`、`tsconfig.json`、`esbuild.config.mjs`、`version-bump.mjs`、`versions.json`、`README.md`、`LICENSE`、`.gitignore`
- **决策**：作为独立 app 放在 `my-project/novelgraph/`，与 `obsidian-baidu-sync/`、`smart-auto-scroll/` 并列；`main.js` 不入库

---

## 回填说明

`ac4c2d19` 到 `d0876559` 这 13 条，是 2026-12-27 首次建立本文件时按 git 提交历史回填的；
`1241ae78` 到 `59739190` 这 6 条，是在排查 devlog workflow 未触发期间手工补记的。
时间均取自各提交的 committer date（UTC 换算为 `+08:00`），排列最新在上。自动化跑通后的条目由 workflow 生成。
