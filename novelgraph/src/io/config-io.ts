import { DEFAULT_FORCE, NovelGraphSettings } from "../types";

/** 导出的配置格式标识，导入时用来挡掉不相干的 JSON */
export const CONFIG_FORMAT = "novelgraph-config";
export const CONFIG_VERSION = 1;

/** 参与导出的字段（布局记忆与节点数据不在其中） */
const CONFIG_KEYS: Array<keyof NovelGraphSettings> = [
  "nodeTypes",
  "relationTypes",
  "relationLabelMode",
  "edgeWidthByWeight",
  "includeBodyLinks",
  "autoReverse",
  "graphRoot",
  "inferTypeFromFolder",
  "folderTypeRules",
  "force",
  "appendSlots",
  "bidirectionalAppend",
  "collisionLink",
  "defaultLayout",
  "showAlias",
  "showIsolated",
  "exportFolder",
  "persistLayout",
];

export function exportConfigText(settings: NovelGraphSettings): string {
  const payload: Record<string, unknown> = {
    _format: CONFIG_FORMAT,
    _version: CONFIG_VERSION,
  };
  CONFIG_KEYS.forEach((key) => {
    payload[key] = settings[key];
  });
  return `${JSON.stringify(payload, null, 2)}\n`;
}

export interface MergeResult {
  settings: NovelGraphSettings;
  /** 给人看的变更说明 */
  report: string[];
}

const clampNumber = (value: unknown, min: number, max: number, fallback: number): number => {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback;
  return Math.min(Math.max(value, min), max);
};

function mergeById<T extends { id: string }>(current: T[], incoming: unknown): { list: T[]; added: number; replaced: number } {
  if (!Array.isArray(incoming)) return { list: current, added: 0, replaced: 0 };
  const list = current.map((item) => ({ ...item }));
  let added = 0;
  let replaced = 0;
  incoming.forEach((raw) => {
    if (!raw || typeof raw !== "object") return;
    const item = raw as Partial<T>;
    if (typeof item.id !== "string" || !item.id.trim()) return;
    const index = list.findIndex((existing) => existing.id === item.id);
    if (index >= 0) {
      list[index] = { ...list[index], ...item } as T;
      replaced += 1;
    } else {
      list.push({ ...(item as T) });
      added += 1;
    }
  });
  return { list, added, replaced };
}

/**
 * 把导入的 JSON 合并进当前配置：同 id 覆盖、本机独有保留。
 * 类型不对的字段一律忽略并记进 report，不用坏值污染配置。
 */
export function mergeConfig(current: NovelGraphSettings, raw: unknown): MergeResult {
  const report: string[] = [];
  if (!raw || typeof raw !== "object") {
    throw new Error("不是有效的 JSON 对象");
  }
  const data = raw as Record<string, unknown>;
  if (data._format !== CONFIG_FORMAT) {
    throw new Error("这不是 NovelGraph 的配置文件");
  }

  const next: NovelGraphSettings = { ...current };

  const nodeTypes = mergeById(current.nodeTypes, data.nodeTypes);
  next.nodeTypes = nodeTypes.list;
  if (nodeTypes.added || nodeTypes.replaced) {
    report.push(`节点类型：新增 ${nodeTypes.added} 个、更新 ${nodeTypes.replaced} 个`);
  }

  const relationTypes = mergeById(current.relationTypes, data.relationTypes);
  next.relationTypes = relationTypes.list;
  if (relationTypes.added || relationTypes.replaced) {
    report.push(`关系类型：新增 ${relationTypes.added} 个、更新 ${relationTypes.replaced} 个`);
  }

  if (typeof data.relationLabelMode === "string") {
    next.relationLabelMode = data.relationLabelMode as NovelGraphSettings["relationLabelMode"];
  }
  if (typeof data.edgeWidthByWeight === "boolean") next.edgeWidthByWeight = data.edgeWidthByWeight;
  if (typeof data.includeBodyLinks === "boolean") next.includeBodyLinks = data.includeBodyLinks;
  if (typeof data.autoReverse === "boolean") next.autoReverse = data.autoReverse;
  if (typeof data.graphRoot === "string") next.graphRoot = data.graphRoot.trim();
  if (typeof data.inferTypeFromFolder === "boolean") next.inferTypeFromFolder = data.inferTypeFromFolder;
  if (typeof data.bidirectionalAppend === "boolean") next.bidirectionalAppend = data.bidirectionalAppend;
  if (typeof data.collisionLink === "boolean") next.collisionLink = data.collisionLink;
  if (typeof data.showAlias === "boolean") next.showAlias = data.showAlias;
  if (typeof data.showIsolated === "boolean") next.showIsolated = data.showIsolated;
  if (typeof data.persistLayout === "boolean") next.persistLayout = data.persistLayout;
  if (typeof data.exportFolder === "string") next.exportFolder = data.exportFolder.trim();

  if (typeof data.defaultLayout === "string") {
    const allowed = ["force", "fcose", "cose", "concentric", "breadthfirst", "grid"];
    if (allowed.includes(data.defaultLayout)) {
      next.defaultLayout = data.defaultLayout as NovelGraphSettings["defaultLayout"];
    } else {
      report.push(`布局 ${data.defaultLayout} 不认识，保留原来的 ${next.defaultLayout}`);
    }
  }

  next.appendSlots = clampNumber(data.appendSlots, 1, 10, current.appendSlots);

  if (data.force && typeof data.force === "object") {
    const force = data.force as Record<string, unknown>;
    next.force = {
      gravity: clampNumber(force.gravity, 0, 1, current.force.gravity),
      repulsion: clampNumber(force.repulsion, 1, 5, current.force.repulsion),
      attraction: clampNumber(force.attraction, 1, 5, current.force.attraction),
      edgeLength: clampNumber(force.edgeLength, 60, 400, current.force.edgeLength),
      animate: typeof force.animate === "boolean" ? force.animate : current.force.animate,
    };
    report.push("力度参数已同步");
  }

  if (Array.isArray(data.folderTypeRules)) {
    const rules = data.folderTypeRules.filter(
      (rule): rule is { path: string; type: string; keywords?: string[] } =>
        !!rule &&
        typeof rule === "object" &&
        typeof (rule as { path?: unknown }).path === "string" &&
        typeof (rule as { type?: unknown }).type === "string"
    );
    if (rules.length) {
      next.folderTypeRules = rules.map((rule) => ({
        path: rule.path,
        type: rule.type,
        keywords: Array.isArray(rule.keywords) ? rule.keywords.filter((k) => typeof k === "string") : [],
      }));
      report.push(`目录推断规则：${rules.length} 条`);
    }
  }

  if (!report.length) report.push("内容与原配置一致，没有变化");
  return { settings: next, report };
}

/** 默认值兜底用，避免导入时缺字段报错 */
export const CONFIG_FALLBACK_FORCE = DEFAULT_FORCE;
