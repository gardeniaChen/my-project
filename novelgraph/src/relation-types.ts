/**
 * 关系类型字典
 *
 * 每条关系只需要在一个方向写一次，插件可根据 reverse 自动补出对向边。
 * 这里的关系类型是"建议值"而不是白名单：允许用户自定义，只需保持小写加下划线。
 */

export interface RelationTypeDef {
  /** 关系类型标识 */
  type: string;
  /** 中文名 */
  label: string;
  /** 对向关系类型；symmetric 为 true 时对向关系类型等于自身 */
  reverse: string;
  /** 是否对称关系（双向同义） */
  symmetric?: boolean;
  /** 连线颜色 */
  color?: string;
  /** 连线是否虚线 */
  dashed?: boolean;
}

export const RELATION_TYPES: RelationTypeDef[] = [
  // 亲缘
  { type: "child_of", label: "子女", reverse: "parent_of", color: "#8e6cef" },
  { type: "parent_of", label: "父母", reverse: "child_of", color: "#8e6cef" },
  { type: "sibling_of", label: "兄弟姐妹", reverse: "sibling_of", symmetric: true, color: "#9b7bd4" },
  { type: "spouse", label: "夫妻", reverse: "spouse", symmetric: true, color: "#e05c8a" },
  { type: "lover", label: "恋人", reverse: "lover", symmetric: true, color: "#e05c8a" },
  { type: "betrothed", label: "婚约", reverse: "betrothed", symmetric: true, color: "#e77aa0" },
  { type: "kin_of", label: "同族", reverse: "kin_of", symmetric: true, color: "#a58bd0" },

  // 师承与组织
  { type: "master_of", label: "师父", reverse: "apprentice_of", color: "#3f9fd0" },
  { type: "apprentice_of", label: "徒弟", reverse: "master_of", color: "#3f9fd0" },
  { type: "leader_of", label: "统领", reverse: "subordinate_of", color: "#c8863f" },
  { type: "subordinate_of", label: "下属", reverse: "leader_of", color: "#c8863f" },
  { type: "member_of", label: "所属", reverse: "has_member", color: "#d0a04a" },
  { type: "has_member", label: "成员", reverse: "member_of", color: "#d0a04a" },

  // 立场
  { type: "ally", label: "盟友", reverse: "ally", symmetric: true, color: "#4caf7d" },
  { type: "enemy", label: "敌对", reverse: "enemy", symmetric: true, color: "#e05252" },
  { type: "friend", label: "朋友", reverse: "friend", symmetric: true, color: "#4caf7d" },
  { type: "rival", label: "对手", reverse: "rival", symmetric: true, color: "#e08a52" },
  { type: "owes_debt_to", label: "亏欠", reverse: "is_owed_by", color: "#b08a52", dashed: true },
  { type: "is_owed_by", label: "被亏欠", reverse: "owes_debt_to", color: "#b08a52", dashed: true },

  // 事件与地点
  { type: "participated_in", label: "参与", reverse: "has_participant", color: "#7a8fd0", dashed: true },
  { type: "has_participant", label: "参与者", reverse: "participated_in", color: "#7a8fd0", dashed: true },
  { type: "located_at", label: "位于", reverse: "contains", color: "#3aa86b", dashed: true },
  { type: "contains", label: "包含", reverse: "located_at", color: "#3aa86b", dashed: true },
  { type: "caused", label: "导致", reverse: "caused_by", color: "#b06060", dashed: true },
  { type: "caused_by", label: "起因于", reverse: "caused", color: "#b06060", dashed: true },

  // 通用兜底
  { type: "related_to", label: "相关", reverse: "related_to", symmetric: true, color: "#8a8a8a" },
];

export const RELATION_TYPE_MAP: Map<string, RelationTypeDef> = new Map(
  RELATION_TYPES.map((item) => [item.type, item])
);

export const RELATION_STYLE_DEFAULT = {
  color: "#8a8a8a",
  dashed: false,
};

export function getRelationLabel(type: string): string {
  return RELATION_TYPE_MAP.get(type)?.label ?? type;
}

export function getReverseType(type: string): string | null {
  return RELATION_TYPE_MAP.get(type)?.reverse ?? null;
}

export function isKnownRelationType(type: string): boolean {
  return RELATION_TYPE_MAP.has(type);
}
