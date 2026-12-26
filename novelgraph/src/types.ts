/**
 * NovelGraph 数据模型
 *
 * 设计原则：
 * 1. 一个实体（人物/势力/地点/事件）对应一个 Markdown 文件；
 * 2. 关系是有向边，同一个人可以同时是别人的子女与父母；
 * 3. 关系可以带时间区间，用于表达“前期是朋友，后期变成敌人”；
 * 4. 节点坐标等纯界面数据不写进 Markdown。
 */

export type NodeType = "character" | "faction" | "location" | "event";

export const NODE_TYPES: NodeType[] = ["character", "faction", "location", "event"];

export const NODE_TYPE_LABEL: Record<string, string> = {
  character: "人物",
  faction: "势力",
  location: "地点",
  event: "事件",
};

export const NODE_TYPE_COLOR: Record<string, string> = {
  character: "#4c8bf5",
  faction: "#e0a13a",
  location: "#3aa86b",
  event: "#a56bd4",
};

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

export interface NovelGraphSettings {
  /** 人物目录 */
  characterFolder: string;
  /** 势力目录 */
  factionFolder: string;
  /** 地点目录 */
  locationFolder: string;
  /** 事件目录 */
  eventFolder: string;
  /** 是否自动补全反向关系 */
  autoReverse: boolean;
  /** 默认布局 */
  defaultLayout: "cose" | "concentric" | "breadthfirst" | "grid";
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
  characterFolder: "小说/人物",
  factionFolder: "小说/势力",
  locationFolder: "小说/地点",
  eventFolder: "小说/事件",
  autoReverse: true,
  defaultLayout: "cose",
  showAlias: false,
  showIsolated: true,
  exportFolder: "小说/导出",
  persistLayout: true,
};

export const VIEW_TYPE_NOVEL_GRAPH = "novelgraph-view";
