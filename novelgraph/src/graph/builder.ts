import { App, TFile, normalizePath } from "obsidian";
import {
  findNodeType,
  GraphData,
  GraphIssue,
  NovelEdge,
  NovelGraphSettings,
  NovelNode,
} from "../types";
import { findRelationType, relationReverse } from "../relation-types";
import { isGraphFile, parseNode } from "../parser/node-parser";

/** 把关系目标解析为已有节点 id */
export function resolveTarget(
  app: App,
  nodes: Map<string, NovelNode>,
  target: string,
  sourcePath: string
): string | null {
  const clean = target.trim();
  if (!clean) return null;

  // 1. 直接命中 id（相对路径，不含 .md）
  if (nodes.has(clean)) return clean;

  // 2. 命中文件名（basename）
  const byBasename: string[] = [];
  nodes.forEach((node, id) => {
    if (node.name === clean) byBasename.push(id);
    else if (!byBasename.length && node.path.replace(/\.md$/i, "").endsWith("/" + clean)) {
      byBasename.push(id);
    }
  });
  if (byBasename.length === 1) return byBasename[0];

  // 3. 用 Obsidian 的链接解析（相对当前文件）
  const dest = app.metadataCache.getFirstLinkpathDest(clean, sourcePath);
  if (dest) {
    const id = dest.path.replace(/\.md$/i, "");
    if (nodes.has(id)) return id;
  }

  // 4. 别名命中
  let aliasHit: string | null = null;
  nodes.forEach((node, id) => {
    if (aliasHit) return;
    if (node.aliases.includes(clean)) aliasHit = id;
  });
  return aliasHit;
}

/** 收集所有候选文件 */
export function collectFiles(app: App, settings: NovelGraphSettings): TFile[] {
  const root = normalizePath((settings.graphRoot || "").replace(/^\/+|\/+$/g, ""));
  const files: TFile[] = [];
  for (const file of app.vault.getMarkdownFiles()) {
    if (isGraphFile(file, root)) files.push(file);
  }
  return files;
}

/** 构建图谱 */
export function buildGraph(app: App, settings: NovelGraphSettings): GraphData {
  const files = collectFiles(app, settings);
  const nodes = new Map<string, NovelNode>();
  const filesById = new Map<string, TFile>();
  const issues: GraphIssue[] = [];

  for (const file of files) {
    const node = parseNode(
      app,
      file,
      settings.inferTypeFromFolder ? settings.folderTypeRules : []
    );
    if (!node) continue;

    // 类型注册表：隐藏的类型不进图；未注册的类型归入「未分类」并提示
    const typeDef = findNodeType(settings.nodeTypes, node.type);
    if (typeDef?.hidden) continue;
    if (!typeDef) {
      issues.push({
        level: "info",
        message: `未注册的节点类型：${node.type}（按未分类渲染）`,
        path: node.path,
        nodeId: node.id,
      });
    }

    if (nodes.has(node.id)) {
      issues.push({
        level: "warning",
        message: `节点 id 重复：${node.id}`,
        path: node.path,
      });
      continue;
    }
    nodes.set(node.id, node);
    filesById.set(node.id, file);
  }

  const edges: NovelEdge[] = [];
  const edgeKeys = new Set<string>();

  const pushEdge = (edge: NovelEdge) => {
    // 同一对节点 + 同一关系类型只保留一条（反向补出来的不算重复）
    const key = edge.reverse
      ? `r:${edge.source}->${edge.target}:${edge.type}`
      : `f:${edge.source}->${edge.target}:${edge.type}`;
    if (edgeKeys.has(key)) {
      issues.push({
        level: "info",
        message: `重复关系：${edge.type}（${edge.source} → ${edge.target}）`,
        nodeId: edge.source,
      });
      return;
    }
    edgeKeys.add(key);
    edges.push(edge);
  };

  nodes.forEach((node) => {
    node.relations.forEach((relation, index) => {
      const targetId = resolveTarget(app, nodes, relation.target, node.path);
      if (!targetId) {
        issues.push({
          level: "warning",
          message: `关系目标不存在：「${relation.target}」`,
          path: node.path,
          nodeId: node.id,
        });
        return;
      }
      if (targetId === node.id) {
        issues.push({
          level: "info",
          message: `自指关系已忽略：${node.name}`,
          path: node.path,
          nodeId: node.id,
        });
        return;
      }
      if (!findRelationType(settings.relationTypes, relation.type)) {
        issues.push({
          level: "info",
          message: `自定义关系类型：${relation.type}`,
          path: node.path,
          nodeId: node.id,
        });
      }

      pushEdge({
        id: `${node.id}->${targetId}:${relation.type}:${index}`,
        source: node.id,
        target: targetId,
        type: relation.type,
        from: relation.from,
        to: relation.to,
        note: relation.note,
        weight: relation.weight,
        sourceRelationIndex: index,
      });

      // 自动补反向关系，让"父亲"这一侧也能看到"子女"
      if (settings.autoReverse) {
        const reverseType = relationReverse(settings.relationTypes, relation.type);
        if (reverseType) {
          pushEdge({
            id: `${targetId}->${node.id}:${reverseType}:auto`,
            source: targetId,
            target: node.id,
            type: reverseType,
            from: relation.from,
            to: relation.to,
            note: relation.note,
            weight: relation.weight,
            reverse: true,
          });
        }
      }
    });
  });

  // 正文链接通道：正文里的 [[链接]] 与 ![[嵌入]] 也算关系，统一归为 related_to
  if (settings.includeBodyLinks) {
    const pairKey = (a: string, b: string) => (a < b ? `${a}::${b}` : `${b}::${a}`);
    const touched = new Set<string>();
    edges.forEach((edge) => touched.add(pairKey(edge.source, edge.target)));

    nodes.forEach((node) => {
      const file = filesById.get(node.id);
      if (!file) return;
      const cache = app.metadataCache.getFileCache(file);
      const links = [...(cache?.links ?? []), ...(cache?.embeds ?? [])];
      links.forEach((link) => {
        const raw = String(link.link ?? "").split("#")[0].trim();
        if (!raw) return;
        const targetId = resolveTarget(app, nodes, raw, node.path);
        if (!targetId || targetId === node.id) return;
        const key = pairKey(node.id, targetId);
        if (touched.has(key)) return;
        touched.add(key);
        edges.push({
          id: `${node.id}->${targetId}:body`,
          source: node.id,
          target: targetId,
          type: "related_to",
          bodyLink: true,
        });
      });
    });
  }

  // 孤立节点检查
  const connected = new Set<string>();
  edges.forEach((edge) => {
    connected.add(edge.source);
    connected.add(edge.target);
  });
  nodes.forEach((node) => {
    if (!connected.has(node.id)) {
      issues.push({
        level: "info",
        message: `孤立节点，尚未建立关系：${node.name}`,
        path: node.path,
        nodeId: node.id,
      });
    }
  });

  return {
    nodes: Array.from(nodes.values()).sort((a, b) => a.name.localeCompare(b.name, "zh")),
    edges,
    issues,
  };
}

/** 统计信息，供面板展示 */
export function summarizeGraph(data: GraphData) {
  const byType: Record<string, number> = {};
  data.nodes.forEach((node) => {
    byType[node.type] = (byType[node.type] ?? 0) + 1;
  });
  return {
    nodeCount: data.nodes.length,
    edgeCount: data.edges.filter((edge) => !edge.reverse).length,
    byType,
    errorCount: data.issues.filter((i) => i.level === "error").length,
    warningCount: data.issues.filter((i) => i.level === "warning").length,
  };
}
