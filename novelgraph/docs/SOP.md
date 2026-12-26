# NovelGraph 维护与更新 SOP

适用对象：维护者、贡献者。目标是把“改代码”变成可重复的流程，避免小说数据被误伤。

本应用位于 `my-project/novelgraph`，与存储库内其他应用平行。下文命令均在 `novelgraph/` 目录下执行；涉及仓库级操作时会特别标注。

## 1. 分支模型

```text
main      稳定分支
feature/* 功能
fix/*     修复
docs/*    文档
chore/*   构建、依赖、模板
```

`my-project` 是多应用存储库，`main` 直接作为稳定分支，不另开 `dev`。每个应用目录互不干扰，改动只影响自己的子目录。

规则：

- 不在 `main` 上连续堆大改动，先开分支
- 分支名带应用前缀，例如 `feature/novelgraph-relation-edit`
- 合并前必须 `npm run build` 通过
- 提交只动 `novelgraph/` 下的文件；若要改存储库根目录文件（如根 README），在 PR 中单独说明

## 2. 提交信息

```text
<type>(<app>): <subject>
```

| type | 用途 |
| --- | --- |
| feat | 新功能 |
| fix | 缺陷修复 |
| docs | 文档 |
| refactor | 重构，不改行为 |
| perf | 性能 |
| test | 测试 |
| style | 格式 |
| chore | 构建、依赖、模板 |

示例：

```text
feat(novelgraph): 支持按别名解析关系目标
fix(novelgraph): 修复反向边重复计数
docs(novelgraph): 补充 relation-types 字典
```

## 3. Issue 处理

1. 去重：搜索是否已有同类问题
2. 打标签：`bug` / `enhancement` / `documentation` / `question`，并标记属于哪个应用（如 `app:novelgraph`）
3. 确认三要素：插件版本、Obsidian 版本、复现步骤
4. 信息不足时标记 `needs-info` 并说明缺什么
5. 可复现后标记 `confirmed`，分配给维护者
6. 修复提交关联 Issue（`Closes #12`）
7. 验证通过后关闭

安全类问题（数据丢失、任意文件写入）优先处理，不公开细节直到修复。

## 4. PR 流程

1. 从 `main` 切分支，命名带应用前缀
2. 改动 + 自测
3. `npm run build` 与 `npm run test:smoke` 必须通过
4. 更新 `novelgraph/CHANGELOG.md`（`Unreleased` 段）
5. 确认 `docs/DEVLOG.md` 有对应条目：正常情况由 `devlog` workflow 自动追加；若运行失败或未触发，手工按同样格式补一条（`npm run build` 报错时也一样，日志不能断）
6. 按仓库根 `.github/PULL_REQUEST_TEMPLATE.md` 填写，注明影响的应用
7. Code Review：至少一名维护者
8. 合并后删除源分支

### Review 检查表

- [ ] 只解决一个明确问题
- [ ] 构建与类型检查通过
- [ ] 无无关文件、无调试代码、无 `console.log` 残留（校验日志除外）
- [ ] 不修改用户 Markdown 原文（v0.1.0 只读）
- [ ] 新增设置项有默认值，老数据可加载
- [ ] 文档与 CHANGELOG 已更新
- [ ] `docs/DEVLOG.md` 有本次改动的条目（自动或手工）
- [ ] 中文文案统一，无中英混杂
- [ ] 节点 id 与路径处理兼容 Windows 反斜杠

## 5. 版本号

语义化版本 `MAJOR.MINOR.PATCH`：

- MAJOR：数据结构不兼容、插件 id 变更
- MINOR：向后兼容的新功能
- PATCH：修复

发版时同步三处：`manifest.json`、`package.json`、`versions.json`（用 `version-bump.mjs` 自动完成）。

## 6. 发版流程

```bash
# 1. 确认 main 上的代码可构建
cd my-project/novelgraph
npm run build && npm run test:smoke

# 2. 升版本（会改 manifest.json 与 versions.json）
npm version patch   # 或 minor / major

# 3. 推送并打 tag（tag 带应用前缀，避免与其他应用冲突）
git push origin main --follow-tags
git tag novelgraph-v0.2.0
git push origin novelgraph-v0.2.0
```

`my-project` 里可能有多个应用同时发版，因此 tag 统一用 `<app>-v<version>` 格式，不用裸 `v0.1.0`。

GitHub Release：

- 附件必须包含 `main.js` / `manifest.json` / `styles.css`
- 说明写清新增、修复、破坏性变更、迁移提示

检查项：

- [ ] Release 附件三个文件齐全，未压缩成 zip
- [ ] `manifest.json` 中 version 与 tag 一致
- [ ] 用空仓库实测安装一遍
- [ ] 老版本数据能正常打开
- [ ] `docs/DEVLOG.md` 已覆盖本次发版涉及的全部改动（缺口要手工补齐）
- [ ] `CHANGELOG.md` 的对应版本段已写好

## 7. 数据结构变更

任何影响 `relations`、`tags`、坐标存储的改动：

1. 先在 `docs/data-model.md` 记录新字段
2. 评估是否需要迁移脚本
3. 提供兼容读取（新代码能读旧数据）
4. CHANGELOG 标注 `BREAKING CHANGE`
5. 发版说明给出迁移步骤

原则：**宁可多留一个兼容分支，也不要让作者的手稿失效。**

## 8. 文档维护

以下变化必须同步文档：

- 设置项增删
- Frontmatter 字段增删
- 关系类型增删
- 导出 JSON 结构
- 安装方式
- 命令名称

文档清单：`README.md`、`docs/PRD.md`、`docs/data-model.md`、`docs/relation-types.md`、`docs/UPDATE.md`、`docs/DEVLOG.md`、`CHANGELOG.md`。

## 9. 测试清单（手动）

每次发版前在测试库跑一遍：

1. 新建人物到配置目录，模板正确
2. 写 `child_of`，图谱出现两个方向
3. 目标写错，校验提示但不崩溃
4. 改 `type`，节点颜色与形状变化
5. 搜索别名能定位
6. 双击聚焦，只显示一跳邻居
7. 拖动节点后重启 Obsidian，位置保持
8. 删除人物笔记，图谱同步移除
9. 中文路径、空格、括号文件名
10. 导出 JSON 能被 `JSON.parse` 正常读取

## 10. 安全与隐私

- 不引入网络请求，除非用户显式开启且功能文档写明
- 不读取配置目录以外的文件内容
- 写文件只用 `vault.create` / `vault.modify`，禁止 `fs` 直连
- 任何批量写操作必须有备份与确认
- 依赖升级前检查 `npm audit`

## 11. 社区

- 对新手友好，问题描述不清时引导补充而不是无视
- 不承诺具体发布日期
- 大功能先开 Issue 讨论再写代码
- 明确记录被拒绝的需求及原因，避免反复讨论

## 12. 维护者日常

- 每周扫一次 Issue 与 PR
- 每月检查依赖安全与 Obsidian API 变更
- 每次发版更新 CHANGELOG、README 功能列表与 DEVLOG 缺口
- 保持 `main` 可构建，坏掉的分支不超过一天

## 13. 开发日志机制

`docs/DEVLOG.md` 记录每次改动（过程），`CHANGELOG.md` 记录每个版本（结果），两者不重叠。

- 触发：推送触及 `novelgraph/**` 到 `main`，`devlog.yml` 自动追加一条
- 时间：取 git 提交时间，换算为 `+08:00`，不用文件写入时间
- 去重：同 sha 只写一次；重复运行自动跳过
- 防循环：bot 自己的提交带 `[skip devlog]`，脚本命中就 `exit 0`
- 跳过判断在脚本里，不写在 job 级 `if`：job 级条件判假时 GitHub 只报“没有运行任何作业”，没有任何日志可查
- 手工补写的条目插在 `<!-- DEVLOG:INSERT -->` 标记下方，保持最新在上
