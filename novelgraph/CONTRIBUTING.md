# 贡献指南

本应用位于 `my-project/novelgraph`。存储库里还有其它应用，请只修改本目录内的文件。

## 开发环境

- Node.js 18+
- Obsidian 1.4.0+（开发时用独立测试库）

```bash
cd my-project/novelgraph
npm install
npm run dev        # 监听构建，输出 main.js
npm run build      # 类型检查 + 生产构建
npm run test:smoke # 不启动 Obsidian 的解析层冒烟测试
```

把 `main.js`、`manifest.json`、`styles.css` 复制到测试库的 `.obsidian/plugins/novelgraph/`，重载插件即可看到效果。

## 代码约定

- TypeScript，`strictNullChecks` 开启，不用 `any` 兜底
- 解析、构建、渲染三层不要互相越界：
  - `src/parser/` 只负责把 Markdown 变成结构化对象
  - `src/graph/` 只负责节点/边/校验，不碰 DOM
  - `src/view/` 只负责渲染与交互，不直接读文件
- 文件读写一律走 `app.vault`，禁止 `fs`
- 中文文案统一，术语固定：节点、边、关系、反向关系、焦点视图

## 提交前

```bash
npm run build && npm run test:smoke
```

必须零错误。同时手动过一遍 `docs/SOP.md` 的测试清单。

## 提交 Issue

请提供：

- 插件版本、Obsidian 版本、操作系统
- 复现步骤
- 期望结果与实际结果
- 相关 Frontmatter（可脱敏，但保留结构）
- 控制台报错

## 提交 PR

- 一个 PR 只做一件事
- 分支名带应用前缀，例如 `feature/novelgraph-relation-edit`
- 使用仓库根 `.github/PULL_REQUEST_TEMPLATE.md` 填写，注明影响中的应用
- 更新 `CHANGELOG.md` 的 `Unreleased`
- 影响 Frontmatter 结构时同步 `docs/data-model.md`

## 关于小说数据

请不要把作者的未发布原稿提交到 Issue 或测试用例里。需要示例时用 `templates/` 里的通用样例。
