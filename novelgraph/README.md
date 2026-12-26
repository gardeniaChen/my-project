# NovelGraph

> 本地优先的小说关系图谱 Obsidian 插件。人物、势力、地点、事件都是节点，关系是有向边，可以带时间区间。

本目录是 `my-project` 存储库中的一个独立应用，与 `obsidian-baidu-sync`、`smart-auto-scroll` 同级，可单独构建、单独发版。

小说里的关系不是一棵树。同一个人既是别人的儿子，也是别人的父亲；今天是盟友，五年后是仇敌。Obsidian 自带图谱只能说明「有没有链接」，说不出「是什么关系、从什么时候开始、什么时候翻脸」。NovelGraph 补的就是这一层。

- 全部数据写在 Markdown 的 Frontmatter 里，换工具也能带走
- 不需要给每个人手动画线，写一条关系，反向关系自动补出来
- 不修改 Obsidian 核心图谱，用独立视图渲染，升级 Obsidian 不会失效

当前版本：**0.2.0**（需 Obsidian 1.4.0+）

## 功能现状

已实现：

- 扫描指定目录（人物 / 势力 / 地点 / 事件），建立节点索引
- 解析 Frontmatter 的 `relations`，支持简写与完整写法
- Cytoscape 力导向图谱：拖拽、缩放、点选、双击聚焦
- 按节点类型、关系类型筛选；按名称或别名搜索定位
- 自动补全反向关系（`child_of` ⇄ `parent_of`），可开关
- 侧边详情面板：此人指向、他人指向、自动补全的关系及时间备注
- 新建节点写入对应目录，并自动带上 Frontmatter 模板
- 关系校验：目标不存在、重复关系、自指、自定义类型、孤立节点
- 导出 JSON（节点 + 边 + 版本号），供网页或游戏项目复用
- 导出 Markdown 关系表，直接粘进设定集、章节目录或大纲
- 检查更新：主动请求 GitHub Releases 对比版本，发现新版就打开下载页
- 记住节点坐标，下次打开保持布局

规划中：关系可视化编辑、家族树布局、剧情时间线、多视图、简单图查询、插件 API。

## 安装

### 从 Release 安装（推荐）

到本仓库 Releases 下载最新版本，把 `main.js`、`manifest.json`、`styles.css` 放进：

```text
你的仓库/.obsidian/plugins/novelgraph/
```

然后在 Obsidian 中打开「设置 → 第三方插件」，启用 NovelGraph。

### 从源码构建

```bash
git clone https://github.com/gardeniaChen/my-project.git
cd my-project/novelgraph
npm install
npm run build
```

`main.js` 不入库（见 `.gitignore`），需要时本地构建或从 Release / Actions Artifact 获取。

### 手机端

`.obsidian` 是隐藏目录。Android 需在文件管理器里开启「显示隐藏文件」，iOS 需用「文件」App 找到 Obsidian 的仓库目录。详见 [docs/UPDATE.md](docs/UPDATE.md)。

## 使用

### 1. 配置目录

设置 → NovelGraph：人物目录、势力目录、地点目录、事件目录，默认分别为 `小说/人物`、`小说/势力`、`小说/地点`、`小说/事件`。

只填实际使用的目录即可。除了目录，任何带 `type: character` 或含 `relations` 的笔记也会被识别为节点。

### 2. 写一个人物

```yaml
---
type: character
name: 林玄
aliases: [玄公子]
faction: "[[青云宗]]"
status: alive
tags: [核心人物, 主角]
relations:
  - target: "[[林远山]]"
    type: child_of
    from: "元启元年"
    note: 父子，因母亲之死长期疏离
  - target: "[[苏青月]]"
    type: lover
    from: "元启三年"
---
```

关系只写一个方向就够：`林玄 child_of 林远山`，插件会自动补出 `林远山 parent_of 林玄`，并把自动生成的那条单独标记。

### 3. 看图谱

- 点击左侧功能区图标，或命令面板执行 `NovelGraph: 打开关系图谱`
- 点节点看关系详情，双击节点只看这个人及其一跳邻居
- 上方下拉框按类型筛选；搜索框输入名字回车定位
- 勾选「显示自动反向边」可以看到补全的对向关系

### 4. 命令一览

| 命令 | 说明 |
| --- | --- |
| 打开关系图谱 | 打开或切换到图谱视图 |
| 新建节点 | 按类型写入对应目录并套用模板 |
| 校验关系数据 | 汇总目标缺失、重复关系、孤立节点等问题 |
| 导出关系数据为 JSON | 输出节点 + 边，供第三方消费 |
| 导出关系表为 Markdown | 输出五列表格，可直接粘进文档 |
| 检查更新 | 读取 GitHub Releases 对比版本（仅此时联网） |

## 关系类型

内置常用类型，也允许自定义（建议小写加下划线）。完整表格见 [docs/relation-types.md](docs/relation-types.md)。

| 类型 | 含义 | 反向 |
| --- | --- | --- |
| `child_of` | 子女 | `parent_of` |
| `parent_of` | 父母 | `child_of` |
| `sibling_of` | 兄弟姐妹 | 自身 |
| `lover` / `spouse` | 恋人 / 夫妻 | 自身 |
| `master_of` | 师父 | `apprentice_of` |
| `member_of` | 所属势力 | `has_member` |
| `leader_of` | 统领 | `subordinate_of` |
| `ally` / `enemy` | 盟友 / 敌对 | 自身 |
| `participated_in` | 参与事件 | `has_participant` |
| `located_at` | 位于地点 | `contains` |
| `caused` | 导致 | `caused_by` |

## 目录结构

```text
novelgraph/
├─ src/
│  ├─ main.ts                 插件入口：命令、事件、生命周期
│  ├─ types.ts                数据模型与设置默认值
│  ├─ relation-types.ts       关系类型字典与反向映射
│  ├─ parser/node-parser.ts   Frontmatter 解析、链接归一化
│  ├─ graph/builder.ts        图谱构建、目标解析、校验
│  ├─ view/graph-view.ts      图谱视图与详情面板
│  └─ ui/
│     ├─ settings-tab.ts      设置面板
│     └─ new-node-modal.ts    新建节点弹窗
├─ templates/                 四类节点模板，可直接复制进仓库
├─ docs/                      PRD、SOP、数据模型、关系字典、更新机制、开发日志
├─ scripts/                   冒烟测试与 Obsidian API 替身
├─ manifest.json
├─ package.json
└─ styles.css
```

## 开发

```bash
npm install
npm run dev        # 监听并输出 main.js
npm run build      # 类型检查 + 生产构建
npm run typecheck  # 只做类型检查
npm run test:smoke # 不启动 Obsidian，用假 Vault 验证解析与反向关系
```

`test:smoke` 会检查：目录收录范围、两种关系写法、反向边补全、目标缺失提示、孤立节点、链接归一化。改解析层代码后先跑它，能拦住大部分回归。

开发时建议用软链接把应用目录挂到测试库，再装 Hot Reload 插件，改代码就能自动重载，详见 [docs/UPDATE.md](docs/UPDATE.md)。

## 自动构建与发布

| Workflow | 触发 | 做什么 |
| --- | --- | --- |
| `build-novelgraph.yml` | push 改 `novelgraph/**`、PR | 类型检查 → 构建 → 冒烟测试 → 产物自检 → 上传 Artifact（保留 30 天） |
| `release-novelgraph.yml` | push `novelgraph-v*` 或纯版本 tag | 构建 + 校验版本一致性 → 创建 Release 并挂三件套 |
| `devlog.yml` | push 改 `novelgraph/**` | 把本次提交的时间、类型与改动文件清单追加进 `docs/DEVLOG.md` |

发版命令：

```bash
git tag novelgraph-v0.2.0
git push origin novelgraph-v0.2.0
```

## 数据与隐私

- 平时不联网；只有你手动执行「检查更新」时才会请求 GitHub（不带任何本地内容）
- 节点坐标保存在插件数据（`data.json`）里，不污染 Markdown
- 只有显式执行导出命令时才会写新文件
- 文件变化通过 `metadataCache` 增量触发重建，不会全库重扫

## 文档

- [产品需求文档](docs/PRD.md)
- [维护与更新 SOP](docs/SOP.md)
- [数据模型与模板](docs/data-model.md)
- [关系类型字典](docs/relation-types.md)
- [更新与维护机制](docs/UPDATE.md)
- [开发日志（按提交自动记录）](docs/DEVLOG.md)
- [贡献指南](CONTRIBUTING.md)
- [更新日志](CHANGELOG.md)

## 已知限制

- 0.2.0 以读取和展示为主，关系仍需在 Frontmatter 里手写
- 图谱布局算法来自 Cytoscape，超大仓库（数千节点）建议先按类型或人物聚焦
- 手机端可运行，但详情面板为简化布局
- 未使用 Obsidian 核心图谱内部 API，因此不会因核心图谱升级而失效，但也不会自动继承它的新特性

## 许可证

MIT，见 [LICENSE](LICENSE)。
