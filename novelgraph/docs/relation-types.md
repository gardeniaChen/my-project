# 关系类型字典

对应源码：`src/relation-types.ts`。表里是内置类型，插件允许自定义——校验时只提示“自定义关系类型”，不阻断。

规则：

- 只用小写字母和下划线
- 只在一个方向写关系，插件负责补反向边
- 对称关系（盟友、敌对、夫妻）反向类型等于自身

## 亲缘

| type | 中文 | 反向 | 对称 |
| --- | --- | --- | --- |
| `child_of` | 子女 | `parent_of` | 否 |
| `parent_of` | 父母 | `child_of` | 否 |
| `sibling_of` | 兄弟姐妹 | `sibling_of` | 是 |
| `spouse` | 夫妻 | `spouse` | 是 |
| `lover` | 恋人 | `lover` | 是 |
| `betrothed` | 婚约 | `betrothed` | 是 |
| `kin_of` | 同族 | `kin_of` | 是 |

## 师承与组织

| type | 中文 | 反向 |
| --- | --- | --- |
| `master_of` | 师父 | `apprentice_of` |
| `apprentice_of` | 徒弟 | `master_of` |
| `leader_of` | 统领 | `subordinate_of` |
| `subordinate_of` | 下属 | `leader_of` |
| `member_of` | 所属 | `has_member` |
| `has_member` | 成员 | `member_of` |

## 立场

| type | 中文 | 反向 | 对称 |
| --- | --- | --- | --- |
| `ally` | 盟友 | `ally` | 是 |
| `enemy` | 敌对 | `enemy` | 是 |
| `friend` | 朋友 | `friend` | 是 |
| `rival` | 对手 | `rival` | 是 |
| `owes_debt_to` | 亏欠 | `is_owed_by` | 否 |
| `is_owed_by` | 被亏欠 | `owes_debt_to` | 否 |

## 事件与地点

| type | 中文 | 反向 | 线型 |
| --- | --- | --- | --- |
| `participated_in` | 参与 | `has_participant` | 虚线 |
| `has_participant` | 参与者 | `participated_in` | 虚线 |
| `located_at` | 位于 | `contains` | 虚线 |
| `contains` | 包含 | `located_at` | 虚线 |
| `caused` | 导致 | `caused_by` | 虚线 |
| `caused_by` | 起因于 | `caused` | 虚线 |

## 通用

| type | 中文 | 反向 | 对称 |
| --- | --- | --- | --- |
| `related_to` | 相关 | `related_to` | 是 |

## 典型用法

```yaml
# 林玄是林远山的儿子，同时是林昭的父亲
relations:
  - target: "[[林远山]]"
    type: child_of
    from: "元启元年"
  - target: "[[林昭]]"
    type: parent_of
    from: "元启八年"
```

```yaml
# 宗门成员：写在人物侧更自然，势力侧会自动出现 has_member
relations:
  - target: "[[青云宗]]"
    type: member_of
    from: "元启二年"
```

```yaml
# 事件把人物、地点串起来
relations:
  - target: "[[萧无尘]]"
    type: has_participant
  - target: "[[青云山]]"
    type: located_at
```

## 扩展建议

想加自定义类型（例如 `道侣`、`主仆`、`血契`），两种做法：

1. 直接用新类型名写在 Markdown 里，插件能画出来，但不会自动补反向边
2. 在 `src/relation-types.ts` 的 `RELATION_TYPES` 里加一条，带上 `label`、`reverse`、`color`，即可获得中文标签、反向补全和专属颜色

自定义类型请提 Issue 或在 PR 里说明场景，稳定的类型会并入内置字典。
