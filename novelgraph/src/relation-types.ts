/**
 * 关系类型注册表
 *
 * 每条关系只需要在一个方向写一次，插件根据 reverse 自动补出对向边。
 * 与节点类型一样，关系类型也是可配置数据：内置类型只是默认值，
 * 用户可新增、改名、改色、改线型、隐藏（停用）或删除。
 *
 * id 会写进笔记的 `relations[].type`，创建后不可改，修改等于迁移数据。
 */

export type RelationLineStyle = "solid" | "dashed" | "dotted";
export type RelationArrow = "directed" | "undirected" | "both";

export interface RelationTypeDef {
  /** 关系类型标识，写进 Frontmatter 的 relations[].type */
  id: string;
  /** 中文名 / 显示名 */
  label: string;
  /** 对向关系类型；空字符串表示不做反向补全 */
  reverse: string;
  /** 是否对称关系（双向同义） */
  symmetric?: boolean;
  /** 连线颜色 */
  color: string;
  /** 线型 */
  lineStyle: RelationLineStyle;
  /** 箭头方向 */
  arrow: RelationArrow;
  /** 隐藏（停用）：不画线，但仍参与校验与反向补全 */
  hidden?: boolean;
  /** 内置类型不可删除，只能隐藏 */
  builtin?: boolean;
}

export const RELATION_LINE_STYLES: RelationLineStyle[] = ["solid", "dashed", "dotted"];
export const RELATION_LINE_STYLE_LABEL: Record<RelationLineStyle, string> = {
  solid: "实线",
  dashed: "虚线",
  dotted: "点线",
};

export const RELATION_ARROWS: RelationArrow[] = ["directed", "undirected", "both"];
export const RELATION_ARROW_LABEL: Record<RelationArrow, string> = {
  directed: "有向（单箭头）",
  undirected: "无向（无箭头）",
  both: "双向（双箭头）",
};

/** 边标签三档 */
export type RelationLabelMode = "label" | "icon" | "none";

export const DEFAULT_RELATION_TYPES: RelationTypeDef[] = [
  // 亲缘
  { id: "child_of", label: "子女", reverse: "parent_of", color: "#8e6cef", lineStyle: "solid", arrow: "directed", builtin: true },
  { id: "parent_of", label: "父母", reverse: "child_of", color: "#8e6cef", lineStyle: "solid", arrow: "directed", builtin: true },
  { id: "sibling_of", label: "兄弟姐妹", reverse: "sibling_of", symmetric: true, color: "#9b7bd4", lineStyle: "solid", arrow: "both", builtin: true },
  { id: "spouse", label: "夫妻", reverse: "spouse", symmetric: true, color: "#e05c8a", lineStyle: "solid", arrow: "both", builtin: true },
  { id: "lover", label: "恋人", reverse: "lover", symmetric: true, color: "#e05c8a", lineStyle: "solid", arrow: "both", builtin: true },
  { id: "betrothed", label: "婚约", reverse: "betrothed", symmetric: true, color: "#e77aa0", lineStyle: "solid", arrow: "both", builtin: true },
  { id: "kin_of", label: "同族", reverse: "kin_of", symmetric: true, color: "#a58bd0", lineStyle: "solid", arrow: "both", builtin: true },

  // 师承与组织
  { id: "master_of", label: "师父", reverse: "apprentice_of", color: "#3f9fd0", lineStyle: "solid", arrow: "directed", builtin: true },
  { id: "apprentice_of", label: "徒弟", reverse: "master_of", color: "#3f9fd0", lineStyle: "solid", arrow: "directed", builtin: true },
  { id: "leader_of", label: "统领", reverse: "subordinate_of", color: "#c8863f", lineStyle: "solid", arrow: "directed", builtin: true },
  { id: "subordinate_of", label: "下属", reverse: "leader_of", color: "#c8863f", lineStyle: "solid", arrow: "directed", builtin: true },
  { id: "member_of", label: "所属", reverse: "has_member", color: "#d0a04a", lineStyle: "solid", arrow: "directed", builtin: true },
  { id: "has_member", label: "成员", reverse: "member_of", color: "#d0a04a", lineStyle: "solid", arrow: "directed", builtin: true },

  // 立场
  { id: "ally", label: "盟友", reverse: "ally", symmetric: true, color: "#4caf7d", lineStyle: "solid", arrow: "both", builtin: true },
  { id: "enemy", label: "敌对", reverse: "enemy", symmetric: true, color: "#e05252", lineStyle: "solid", arrow: "both", builtin: true },
  { id: "friend", label: "朋友", reverse: "friend", symmetric: true, color: "#4caf7d", lineStyle: "solid", arrow: "both", builtin: true },
  { id: "rival", label: "对手", reverse: "rival", symmetric: true, color: "#e08a52", lineStyle: "solid", arrow: "both", builtin: true },
  { id: "owes_debt_to", label: "亏欠", reverse: "is_owed_by", color: "#b08a52", lineStyle: "dashed", arrow: "directed", builtin: true },
  { id: "is_owed_by", label: "被亏欠", reverse: "owes_debt_to", color: "#b08a52", lineStyle: "dashed", arrow: "directed", builtin: true },

  // 事件与地点
  { id: "participated_in", label: "参与", reverse: "has_participant", color: "#7a8fd0", lineStyle: "dashed", arrow: "directed", builtin: true },
  { id: "has_participant", label: "参与者", reverse: "participated_in", color: "#7a8fd0", lineStyle: "dashed", arrow: "directed", builtin: true },
  { id: "located_at", label: "位于", reverse: "contains", color: "#3aa86b", lineStyle: "dashed", arrow: "directed", builtin: true },
  { id: "contains", label: "包含", reverse: "located_at", color: "#3aa86b", lineStyle: "dashed", arrow: "directed", builtin: true },
  { id: "caused", label: "导致", reverse: "caused_by", color: "#b06060", lineStyle: "dashed", arrow: "directed", builtin: true },
  { id: "caused_by", label: "起因于", reverse: "caused", color: "#b06060", lineStyle: "dashed", arrow: "directed", builtin: true },

  // 通用兜底
  { id: "related_to", label: "相关", reverse: "related_to", symmetric: true, color: "#8a8a8a", lineStyle: "solid", arrow: "both", builtin: true },
];

export const RELATION_STYLE_DEFAULT = {
  color: "#8a8a8a",
  lineStyle: "solid" as RelationLineStyle,
  arrow: "directed" as RelationArrow,
};

export function findRelationType(
  types: RelationTypeDef[],
  id: string
): RelationTypeDef | undefined {
  return types.find((t) => t.id === id);
}

export function visibleRelationTypes(types: RelationTypeDef[]): RelationTypeDef[] {
  return types.filter((t) => !t.hidden);
}

export function relationLabel(types: RelationTypeDef[], id: string): string {
  return findRelationType(types, id)?.label ?? id;
}

export function relationColor(types: RelationTypeDef[], id: string): string {
  return findRelationType(types, id)?.color ?? RELATION_STYLE_DEFAULT.color;
}

/** 反向关系类型；未配置配对时返回 null（不做反向补全） */
export function relationReverse(types: RelationTypeDef[], id: string): string | null {
  const def = findRelationType(types, id);
  if (!def || !def.reverse || !def.reverse.trim()) return null;
  return def.reverse;
}

/** 边标签三档下的短图标 */
export function relationIcon(arrow: RelationArrow): string {
  if (arrow === "both") return "↔";
  if (arrow === "undirected") return "—";
  return "→";
}

/**
 * 迁移旧配置：补上缺失字段、补齐内置类型。
 * 旧版没有 relationTypes 字段，这里用内置默认值起步。
 */
export function migrateRelationTypes(
  types: RelationTypeDef[] | undefined
): RelationTypeDef[] {
  const list = Array.isArray(types) && types.length
    ? types.map((t) => ({ ...t }))
    : DEFAULT_RELATION_TYPES.map((t) => ({ ...t }));

  const next = list.map((t) => ({
    ...t,
    reverse: t.reverse ?? "",
    color: t.color ?? RELATION_STYLE_DEFAULT.color,
    lineStyle: t.lineStyle ?? "solid",
    arrow: t.arrow ?? "directed",
  }));

  for (const def of DEFAULT_RELATION_TYPES) {
    if (!next.some((t) => t.id === def.id)) {
      next.push({ ...def });
    }
  }

  return next;
}
