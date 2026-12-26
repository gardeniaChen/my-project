# 更新日志

格式参考 Keep a Changelog，版本遵循语义化版本。
本应用位于 `my-project/novelgraph`，发版 tag 使用 `novelgraph-v<version>`。

## [Unreleased]

### 计划

- 关系可视化编辑（侧边栏新增 / 删除关系，写回 Frontmatter）
- 家族树布局
- 时间点过滤与关系快照
- 多视图保存

### 文档

- 新增 `docs/DEVLOG.md`：按时间戳逐条记改动，已按 git 历史回填 13 条
- 新增 `.github/workflows/devlog.yml`：推送触及 `novelgraph/**` 时自动追加日志条目
- `devlog` 的跳过判断从 job 级 `if` 改到脚本内部：job 级条件判假时 GitHub 会报 `No jobs were run`，整次运行无日志可查
- 本地副本（README、CHANGELOG、`docs/UPDATE.md`）与远端对齐

## [0.2.0] - 2026-12-27

首次公开发布，合并了 0.1.0 未单独发版的全部内容。

### 新增

- 指定目录扫描：人物、势力、地点、事件四类节点
- Frontmatter 解析：`type`、`name`、`aliases`、`faction`、`status`、`tags`、`relations`
- 关系目标解析：支持 wikilink、纯名称、相对路径、别名四种写法
- 关系反向补全：按字典自动生成对向边并单独标记
- Cytoscape 图谱视图：拖拽、缩放、框选、双击聚焦
- 节点形状与颜色区分类型，边的颜色与线型区分关系类型
- 筛选：节点类型、关系类型、名称/别名搜索、焦点模式
- 详情面板：此人指向、他人指向、自动补全关系三组展示
- 新建节点：按类型写入对应目录，自动套用 Frontmatter 模板
- 关系校验：目标缺失、重复关系、自指、自定义类型、孤立节点
- JSON 导出：节点 + 边 + 版本 + 导出时间
- Markdown 关系表导出：直接粘进设定集或章节附录
- 布局记忆：节点坐标存于插件数据，支持一键清空
- 文件变更自动重建索引（400ms 防抖）
- 检查更新命令：主动读取 GitHub Releases 对比版本，不在后台轮询
- 四类节点模板与完整项目文档（PRD、SOP、数据模型、关系字典、更新机制）
- 冒烟测试 `npm run test:smoke`，不启动 Obsidian 即可验证解析与反向边
- GitHub Actions：push / PR 自动构建 + 产物自检，tag 自动发版

### 已知限制

- 只能读取，不能在界面里增删关系
- 时间区间只展示，不参与过滤
- 数千节点的大仓库需要配合筛选使用
- 移动端为简化布局
- `main.js` 不入库，需从 Release 附件或 Actions Artifact 获取
