/**
 * NovelGraph 数据模型
 *
 * 设计原则：
 * 1. 一个实体（人物/势力/地点/事件/自定义类型）对应一个 Markdown 文件；
 * 2. 关系是有向边，同一个人可以同时是别人的子女与父母；
 * 3. 关系可以带时间区间，用于表达“前期是朋友，后期变成敌人”；
 * 4. 节点坐标、类型配置等纯界面数据不写进 Markdown。
 *
 * v0.3.0：节点类型从代码常量改为注册表（NodeTypeDef[]），
 * 内置四类作为默认项，用户可增删改与单独隐藏。
 * 关系类型同样改为注册表（RelationTypeDef[]），见 relation-types.ts。
 */

import {
  DEFAULT_RELATION_TYPES,
  migrateRelationTypes,
  RelationLabelMode,
  RelationTypeDef,
} from "./relation-types";

/** 节点形状，只取 Cytoscape 内置且渲染稳定的几种 */
export const NODE_SHAPES = [
  "ellipse",
  "round-rectangle",
  "diamond",
  "triangle",
  "hexagon",
  "octagon",
] as const;

export type NodeShape = (typeof NODE_SHAPES)[number];

export const NODE_SHAPE_LABEL: Record<NodeShape, string> = {
  ellipse: "圆形",
  "round-rectangle": "圆角矩形",
  diamond: "菱形",
  triangle: "三角形",
  hexagon: "六边形",
  octagon: "八边形",
};

/** 节点类型注册表项 */
export interface NodeTypeDef {
  /** 写入 Frontmatter 的 type 值。创建后不可修改，否则历史数据会失联 */
  id: string;
  /** 界面上显示的名字 */
  label: string;
  /** 该类笔记所在目录（仓库相对路径，可多个，递归扫描子文件夹）。空数组表示不限定 */
  dirs: string[];
  /** @deprecated v0.3.3 及更早的单目录字段，仅在迁移时读取 */
  dir?: string;
  /** 节点颜色，十六进制 */
  color: string;
  shape: NodeShape;
  /** 类型默认权重 0~100，v0.4.0 起参与布局引力计算 */
  weight: number;
  /** 隐藏后不扫描、不渲染，文件保留 */
  hidden: boolean;
  /** 内置类型不可删除，只能隐藏 */
  builtin: boolean;
}

/** 内置四类。旧版写死在代码里的常量即为这组默认值 */
export const DEFAULT_NODE_TYPES: NodeTypeDef[] = [
  {
    id: "character",
    label: "人物",
    dirs: [],
    color: "#4c8bf5",
    shape: "ellipse",
    weight: 50,
    hidden: false,
    builtin: true,
  },
  {
    id: "faction",
    label: "势力",
    dirs: [],
    color: "#e0a13a",
    shape: "round-rectangle",
    weight: 50,
    hidden: false,
    builtin: true,
  },
  {
    id: "location",
    label: "地点",
    dirs: [],
    color: "#3aa86b",
    shape: "diamond",
    weight: 50,
    hidden: false,
    builtin: true,
  },
  {
    id: "event",
    label: "事件",
    dirs: [],
    color: "#a56bd4",
    shape: "triangle",
    weight: 50,
    hidden: false,
    builtin: true,
  },
];

/** 兼容旧代码：type 现在只是字符串，取值来自注册表 */
export type NodeType = string;

export function visibleNodeTypes(types: NodeTypeDef[]): NodeTypeDef[] {
  return (types ?? []).filter((t) => !t.hidden);
}

export function findNodeType(types: NodeTypeDef[], id: string): NodeTypeDef | undefined {
  return (types ?? []).find((t) => t.id === id);
}

export function nodeTypeLabel(types: NodeTypeDef[], id: string): string {
  return findNodeType(types, id)?.label ?? id;
}

export function nodeTypeColor(types: NodeTypeDef[], id: string): string {
  return findNodeType(types, id)?.color ?? "#8a8a8a";
}

export function nodeTypeShape(types: NodeTypeDef[], id: string): NodeShape {
  return findNodeType(types, id)?.shape ?? "ellipse";
}

export function nodeTypeDir(types: NodeTypeDef[], id: string): string {
  const def = findNodeType(types, id);
  if (!def) return "";
  return normalizeDirs(def)[0] ?? "";
}

/** 新建节点时的默认类型：第一个未隐藏的类型 */
export function defaultNodeTypeId(types: NodeTypeDef[]): string {
  return visibleNodeTypes(types)[0]?.id ?? DEFAULT_NODE_TYPES[0].id;
}

/** Frontmatter 中 relations 数组的单项 */
export interface Relation {
  /** 目标节点，支持 "[[林远山]]"、"林远山"、"人物/林远山" */
  target: string;
  /** 关系类型，见 relation-types.ts */
  type: string;
  /** 关系开始时间（剧情内时间，字符串，便于写"元启三年"） */
  from?: string;
  /** 关系结束时间 */
  to?: string;
  /** 备注，例如"因灭门之仇反目" */
  note?: string;
  /** 关系权重，用于图谱连线粗细 */
  weight?: number;
}

/** 解析后的节点 */
export interface NovelNode {
  /** 节点唯一 id，使用文件相对路径（不含 .md） */
  id: string;
  /** 文件在仓库中的相对路径，含 .md */
  path: string;
  /** 显示名称，取 frontmatter.name 或文件名 */
  name: string;
  /** 类型是否来自目录推断（frontmatter 里没有 type） */
  inferredType?: boolean;
  type: NodeType | string;
  aliases: string[];
  faction?: string;
  status?: string;
  tags: string[];
  relations: Relation[];
}

/** 解析后的边 */
export interface NovelEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  from?: string;
  to?: string;
  note?: string;
  weight?: number;
  /** true 表示这条边是插件根据反向关系表自动补出来的 */
  reverse?: boolean;
  /** true 表示这条边来自正文 wikilink / 嵌入，没有 Frontmatter 记录 */
  bodyLink?: boolean;
  /** 原始关系字段，便于回写时定位 */
  sourceRelationIndex?: number;
}

export interface GraphData {
  nodes: NovelNode[];
  edges: NovelEdge[];
  issues: GraphIssue[];
}

export type IssueLevel = "error" | "warning" | "info";

export interface GraphIssue {
  level: IssueLevel;
  message: string;
  /** 相关文件路径 */
  path?: string;
  nodeId?: string;
}

/** 目录名 → 类型 的推断规则：路径任一段包含 keywords 之一即认为属于 type */
export interface FolderTypeRule {
  type: string;
  keywords: string[];
}

export const DEFAULT_FOLDER_RULES: FolderTypeRule[] = [
  { type: "character", keywords: ["人物", "角色", "人设", "character", "characters", "people"] },
  { type: "faction", keywords: ["势力", "门派", "组织", "阵营", "帮派", "faction", "factions"] },
  { type: "location", keywords: ["地点", "场景", "地图", "场所", "location", "locations", "places"] },
  { type: "event", keywords: ["事件", "剧情", "章节", "event", "events", "plot", "chapters"] },
];

/** 布局力度与动效（对齐 Obsidian 核心图谱的「力度」面板口径） */
export interface ForceSettings {
  /** 图谱向心力 0~1：越大越聚拢 */
  gravity: number;
  /** 节点间排斥力 1~5 */
  repulsion: number;
  /** 相连节点间吸引力 1~5 */
  attraction: number;
  /** 连线长度 60~400 */
  edgeLength: number;
  /** 布局与交互是否带动画 */
  animate: boolean;
}

export const DEFAULT_FORCE: ForceSettings = {
  gravity: 0.3,
  repulsion: 3,
  attraction: 3,
  edgeLength: 120,
  animate: true,
};

/** FR-12：面板里能改的节点属性（都写进 frontmatter） */
export interface NodePropsPatch {
  name?: string;
  aliases?: string[];
  type?: string;
  faction?: string;
  status?: string;
  tags?: string[];
}

export interface NovelGraphSettings {
  /** 节点类型注册表（含内置四类） */
  nodeTypes: NodeTypeDef[];
  /** 关系类型注册表（含内置关系） */
  relationTypes: RelationTypeDef[];
  /** 边标签显示方式：类型名 / 图标 / 隐藏 */
  relationLabelMode: RelationLabelMode;
  /** 线宽是否按关系 weight 映射到 1~3px */
  edgeWidthByWeight: boolean;
  /** 正文里的 wikilink / 嵌入是否也算关系（统一记为 related_to） */
  includeBodyLinks: boolean;
  /** 是否自动补全反向关系 */
  autoReverse: boolean;
  /** 图谱根目录（仓库相对路径）。留空 = 整个仓库；类型一律由 frontmatter.type 决定 */
  graphRoot: string;
  /** 没写 type 时，是否按所在目录名推断类型 */
  inferTypeFromFolder: boolean;
  /** 目录名 → 类型的推断规则 */
  folderTypeRules: FolderTypeRule[];
  force: ForceSettings;
  /** 详情面板批量追加槽位数量 1~10 */
  appendSlots: number;
  /** 批量追加时是否同时在对方文件里写反向关系 */
  bidirectionalAppend: boolean;
  /** 拖拽两个节点撞到一起时弹窗建关系 */
  collisionLink: boolean;
  defaultLayout: "force" | "fcose" | "cose" | "concentric" | "breadthfirst" | "grid";
  /** 节点默认是否显示别名 */
  showAlias: boolean;
  /** 是否在图中显示孤立节点 */
  showIsolated: boolean;
  /** JSON 导出目录 */
  exportFolder: string;
  /** 是否记录节点坐标 */
  persistLayout: boolean;
}

export const DEFAULT_SETTINGS: NovelGraphSettings = {
  nodeTypes: DEFAULT_NODE_TYPES.map((t) => ({ ...t })),
  relationTypes: DEFAULT_RELATION_TYPES.map((t) => ({ ...t })),
  relationLabelMode: "label",
  edgeWidthByWeight: true,
  includeBodyLinks: true,
  autoReverse: true,
  graphRoot: "",
  inferTypeFromFolder: true,
  folderTypeRules: DEFAULT_FOLDER_RULES.map((rule) => ({ ...rule, keywords: [...rule.keywords] })),
  force: { ...DEFAULT_FORCE },
  appendSlots: 5,
  bidirectionalAppend: true,
  collisionLink: true,
  defaultLayout: "force",
  showAlias: false,
  showIsolated: true,
  exportFolder: "",
  persistLayout: true,
};

/** v0.3.3 里我预设过的目录，用户没主动改过就不该继续生效 */
const SHIPPED_DEFAULT_DIRS = ["小说/人物", "小说/势力", "小说/地点", "小说/事件"];

/** 把任意形态的目录配置规整成去空、去重的数组；旧 dir 字段一并读取 */
export function normalizeDirs(type: NodeTypeDef): string[] {
  const raw: string[] = [];
  if (Array.isArray(type.dirs)) raw.push(...type.dirs);
  if (typeof type.dir === "string") raw.push(type.dir);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = String(item ?? "").trim().replace(/^\/+|\/+$/g, "");
    if (!clean || seen.has(clean)) continue;
    // 我早期预设、用户没替换过的路径直接丢弃，由用户自己选
    if (SHIPPED_DEFAULT_DIRS.includes(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

/**
 * 迁移旧版设置：v0.2.x 的四个目录字段合并进 nodeTypes。
 * 旧字段读完后从对象上删除，避免下次保存又写回去。
 */
export function migrateSettings(
  settings: NovelGraphSettings,
  raw: Record<string, unknown> | undefined
): NovelGraphSettings {
  const next: NovelGraphSettings = {
    ...settings,
    nodeTypes: Array.isArray(settings.nodeTypes) && settings.nodeTypes.length
      ? settings.nodeTypes.map((t) => ({ ...t }))
      : DEFAULT_NODE_TYPES.map((t) => ({ ...t })),
    // v0.3.0 关系类型注册表：旧配置没有该字段，用内置默认值起步
    relationTypes: migrateRelationTypes(settings.relationTypes),
  };

  // 这些兜底与旧字段无关，必须在早退之前完成，否则空配置会带着 undefined 跑
  if (typeof next.inferTypeFromFolder !== "boolean") next.inferTypeFromFolder = true;
  next.force = { ...DEFAULT_FORCE, ...(next.force ?? {}) };
  next.appendSlots =
    typeof next.appendSlots === "number" && next.appendSlots >= 1
      ? Math.min(Math.max(Math.round(next.appendSlots), 1), 10)
      : 5;
  if (typeof next.bidirectionalAppend !== "boolean") next.bidirectionalAppend = true;
  if (typeof next.collisionLink !== "boolean") next.collisionLink = true;

  if (!raw) return next;

  const legacyDirs: Record<string, string | undefined> = {
    character: raw.characterFolder as string | undefined,
    faction: raw.factionFolder as string | undefined,
    location: raw.locationFolder as string | undefined,
    event: raw.eventFolder as string | undefined,
  };

  if (!Array.isArray(next.folderTypeRules) || !next.folderTypeRules.length) {
    next.folderTypeRules = DEFAULT_FOLDER_RULES.map((rule) => ({
      ...rule,
      keywords: [...rule.keywords],
    }));
  }

  next.nodeTypes = next.nodeTypes.map((t) => ({
    ...t,
    dirs: normalizeDirs(t),
  }));

  // 补上旧版本存在、但新配置里缺失的内置类型（例如用户曾在旧版本升级过）
  for (const def of DEFAULT_NODE_TYPES) {
    if (!next.nodeTypes.some((t) => t.id === def.id)) {
      next.nodeTypes.push({ ...def, dirs: [] });
    }
  }

  next.nodeTypes.forEach((t) => {
    delete (t as unknown as Record<string, unknown>).dir;
  });

  delete (next as unknown as Record<string, unknown>).characterFolder;
  delete (next as unknown as Record<string, unknown>).factionFolder;
  delete (next as unknown as Record<string, unknown>).locationFolder;
  delete (next as unknown as Record<string, unknown>).eventFolder;

  return next;
}

export const VIEW_TYPE_NOVEL_GRAPH = "novelgraph-view";
