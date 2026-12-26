# 数据模型与模板

所有数据都在 Markdown 文件顶部（Frontmatter）。插件 v0.1.0 只读，坐标另存。

## 1. 节点字段

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `type` | string | 建议 | 取值来自插件内「节点类型注册表」，内置 `character` / `faction` / `location` / `event`，可自定义扩展，缺省按 `character` |
| `name` | string | 否 | 显示名，缺省用文件名 |
| `aliases` | string[] | 否 | 别名，关系和搜索都能命中 |
| `faction` | string | 否 | 所属势力，可写 `[[青云宗]]` |
| `status` | string | 否 | `alive` / `dead` / `active` / `fallen` 等自由值 |
| `tags` | string[] | 否 | 普通标签，`核心人物` 用于后续重点视图 |
| `relations` | Relation[] | 否 | 关系列表 |

## 2. 关系字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `target` | string | 目标节点。支持 `[[林玄]]`、`林玄`、`人物/林玄`、别名 |
| `type` | string | 关系类型，见 relation-types |
| `from` | string | 关系开始时间，剧情内时间，如 `元启三年`、`第三章` |
| `to` | string | 关系结束时间，留空表示仍然有效 |
| `note` | string | 备注，写原因或事件 |
| `weight` | number | 关系强度，用于线宽（1~3px 映射） |

`from` / `to` 刻意用字符串：小说时间轴常常是“元启三年冬”“第三卷第七章”，用数字反而受限。

## 3. 两种写法

完整写法（推荐，可读性最好）：

```yaml
relations:
  - target: "[[林远山]]"
    type: child_of
    from: "元启元年"
    note: 父子，因母亲之死长期疏离
```

简写（适合一次写很多条）：

```yaml
relations:
  - "[[林远山]]:child_of"
  - "[[苏青月]]:lover"
  - "[[萧无尘]]:enemy"
```

简写不带时间和备注，后续可在图谱里补齐（v0.2.0 支持可视化编辑后）。

## 4. 身份转换怎么写

一个人从“儿子”变成“父亲”，不需要改任何结构，只需要在自己的文件里补一条向下的关系：

```yaml
# 林玄.md
relations:
  - target: "[[林远山]]"
    type: child_of
    from: "元启元年"
  - target: "[[林昭]]"
    type: parent_of
    from: "元启八年"
```

图谱上会得到 `林远山 → 林玄 → 林昭` 的链，而林玄在两条边里角色不同——这正是“人物裂变”要的效果。

关系反转（朋友变仇敌）用时间区间表达，同一对人物可以出现多条：

```yaml
relations:
  - target: "[[萧无尘]]"
    type: friend
    from: "元启二年"
    to: "元启五年"
  - target: "[[萧无尘]]"
    type: enemy
    from: "元启五年"
    to: ""
    note: 血夜之变后反目
```

v0.1.0 的图会同时画出两条边，看的是“关系全貌”；v0.3.0 会加入时间点过滤，只看某一年。

## 5. 人物模板

```yaml
---
type: character
name: 林玄
aliases: [玄公子]
faction: "[[青云宗]]"
status: alive
tags: [核心人物]
relations:
  - target: "[[林远山]]"
    type: child_of
    from: "元启元年"
    note: 父子，因母亲之死长期疏离
  - target: "[[苏青月]]"
    type: lover
    from: "元启三年"
  - target: "[[萧无尘]]"
    type: enemy
    from: "元启五年"
    note: 灭门之仇
---

# 林玄

## 简介

## 人物关系

关系写在属性区，这里写补充说明。

## 出场章节
```

## 6. 势力模板

```yaml
---
type: faction
name: 青云宗
aliases: [青云]
status: active
tags: [宗门]
relations:
  - target: "[[林玄]]"
    type: has_member
  - target: "[[天枢阁]]"
    type: enemy
    from: "元启二年"
---
```

## 7. 地点模板

```yaml
---
type: location
name: 青云山
tags: [东境]
relations:
  - target: "[[青云宗]]"
    type: contains
---
```

## 8. 事件模板

```yaml
---
type: event
name: 血夜之变
aliases: [灭门夜]
when: "元启五年 冬"
tags: [主线]
relations:
  - target: "[[萧无尘]]"
    type: has_participant
  - target: "[[林玄]]"
    type: has_participant
    note: 幸存者
  - target: "[[青云山]]"
    type: located_at
---
```

`when` 是给人和脚本看的参考字段，插件不解析它；如果要让事件参与时间过滤，用关系上的 `from`。

## 9. 布局数据

存于插件 `data.json`，不写进 Markdown：

```json
{
  "settings": { "characterFolder": "小说/人物" },
  "layout": {
    "小说/人物/林玄": { "x": 120, "y": 80 },
    "小说/势力/青云宗": { "x": 260, "y": 80 }
  }
}
```

## 10. 导出 JSON

```json
{
  "version": "0.1.0",
  "exportedAt": "2026-12-27T02:39:00.000Z",
  "nodes": [
    {
      "id": "小说/人物/林玄",
      "path": "小说/人物/林玄.md",
      "name": "林玄",
      "type": "character",
      "aliases": ["玄公子"],
      "faction": "青云宗",
      "status": "alive",
      "tags": ["核心人物"],
      "relations": [{ "target": "林远山", "type": "child_of", "from": "元启元年" }]
    }
  ],
  "edges": [
    {
      "id": "小说/人物/林玄->小说/人物/林远山:child_of:0",
      "source": "小说/人物/林玄",
      "target": "小说/人物/林远山",
      "type": "child_of",
      "from": "元启元年",
      "reverse": false
    }
  ]
}
```

`reverse: true` 的边是插件补出来的，消费方可以自行决定是否渲染。

## 11. 类型与关系注册表

类型不是写死在代码里的常量，而是插件数据文件中的配置。Markdown 里只存 `type` / `relations[].type` 的字符串值，配置文件负责解释它。

```ts
interface NodeTypeDef {
  id: string;            // 就是 Frontmatter 里 type 的值，创建后不可改
  label: string;
  dir: string;
  color: string;
  shape: "ellipse" | "round-rectangle" | "diamond" | "hexagon" | "octagon";
  weight: number;        // 0~100，配合节点级覆盖值决定渲染层级
  hidden: boolean;
  builtin: boolean;
}

interface RelationTypeDef {
  id: string;
  label: string;
  color: string;
  lineStyle: "solid" | "dashed" | "dotted";
  arrow: "target" | "source" | "both" | "none";
  inverseOf?: string;    // 反向关系 id；未配置则不做反向补全
  hidden: boolean;
  builtin: boolean;
}
```

约定三条：

1. `id` 是数据契约，改名等于换类型，必须走向导迁移，不能原地改
2. 未在注册表中的 `type` 归入「未分类」并给校验提示，不静默丢弃
3. 反向补全只在 `inverseOf` 成对存在时发生，因此自定义关系要成对注册（如 `师父` / `徒弟`）

## 12. 权重不写进 Markdown

节点权重是**视图参数**，存在插件 `data.json`，不进 Markdown：

```json
{
  "nodeTypes": [ ... ],
  "relationTypes": [ ... ],
  "weightOverrides": { "小说/人物/林玄": 90, "小说/人物/陈默": 30 },
  "pinnedNodes": ["小说/人物/林玄"],
  "layout": { "小说/人物/林玄": { "x": 420, "y": 300 } }
}
```

理由有三：

1. 提权是「我怎么看这张图」，不是「这个世界的事实」，不该污染设定稿
2. 权重常调，写进 Markdown 会让每次拖动都产生 git diff 噪音
3. 多设备/多人协作时，权重可以各看各的；而 Frontmatter 一旦写上就所有人都跟着变

补充：关系上的 `weight`（见 §2）是另一回事，它描述剧情里关系的强度（如「深仇」>「点头之交」），属于内容，写在 Markdown 里。
