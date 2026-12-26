import { App, TFile, normalizePath } from "obsidian";
import {
  DEFAULT_NODE_TYPES,
  FolderTypeRule,
  NovelNode,
  Relation,
} from "../types";

/** 从 wikilink 或纯文本中取出目标名 */
export function parseLinkTarget(raw: string): string {
  if (!raw) return "";
  const trimmed = String(raw).trim();
  const wiki = trimmed.match(/^\[\[(.+?)\]\]$/);
  if (wiki) {
    // 支持 [[目标|别名]] 与 [[目标#标题]]
    return wiki[1].split("|")[0].split("#")[0].trim();
  }
  const md = trimmed.match(/^\[(.+?)\]\((.+?)\)$/);
  if (md) return md[2].trim();
  return trimmed;
}

function asStringArray(value: unknown): string[] {
  if (value == null) return [];
  if (Array.isArray(value)) return value.map((v) => String(v)).filter(Boolean);
  if (typeof value === "string") {
    return value
      .split(/[,，]/)
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

/** 把 frontmatter.relations 归一化为 Relation[] */
export function normalizeRelations(value: unknown): Relation[] {
  if (!Array.isArray(value)) return [];
  const result: Relation[] = [];

  for (const item of value) {
    if (!item) continue;

    // 简写形式："[[林远山]]:child_of"
    if (typeof item === "string") {
      const [targetPart, typePart] = item.split(":");
      if (targetPart) {
        result.push({
          target: parseLinkTarget(targetPart),
          type: (typePart ?? "related_to").trim(),
        });
      }
      continue;
    }

    if (typeof item === "object") {
      const obj = item as Record<string, unknown>;
      // target 是目标节点；to 是关系结束时间，两者语义不同
      const target = obj.target ?? obj.node ?? obj.name;
      if (!target) continue;
      result.push({
        target: parseLinkTarget(String(target)),
        type: String(obj.type ?? obj.relation ?? "related_to"),
        from: obj.from != null ? String(obj.from) : undefined,
        to: obj.to != null ? String(obj.to) : undefined,
        note: obj.note != null ? String(obj.note) : undefined,
        weight: obj.weight != null ? Number(obj.weight) : undefined,
      });
    }
  }

  return result;
}

/** 判断一个文件是否是图谱节点 */
export function isGraphFile(file: TFile, root: string): boolean {
  // 根目录为空表示扫全库；非空则只认该目录（递归子文件夹）
  const base = normalizePath((root || "").replace(/\/$/, ""));
  if (!base) return true;
  return file.path === base || file.path.startsWith(base + "/");
}

/** 解析单个文件为节点 */
/** 路径里的文件夹段 → 类型（取第一条命中的规则） */
export function inferTypeFromPath(folderPath: string, rules: FolderTypeRule[]): string | null {
  const segments = folderPath
    .toLowerCase()
    .split("/")
    .filter((seg) => seg.length > 0);
  for (const rule of rules) {
    for (const keyword of rule.keywords ?? []) {
      const key = String(keyword ?? "").trim().toLowerCase();
      if (!key) continue;
      if (segments.some((seg) => seg.includes(key))) return rule.type;
    }
  }
  return null;
}

export function parseNode(
  app: App,
  file: TFile,
  inferRules: FolderTypeRule[] = []
): NovelNode | null {
  const cache = app.metadataCache.getFileCache(file);
  const frontmatter = cache?.frontmatter;
  const basename = file.basename;
  const pathWithoutExt = file.path.replace(/\.md$/i, "");

  // 口径：类型完全由 frontmatter.type 决定，没写 type 的笔记不是节点
  const rawType = frontmatter?.type;
  let type = rawType != null ? String(rawType).trim() : "";
  let inferredType = false;

  if (!type) {
    // 没写 type 时按所在文件夹推断，仍然推不出来就不算节点
    const folderPath = file.path.replace(/\/[^/]+$/, "");
    const guess = inferTypeFromPath(folderPath, inferRules);
    if (!guess) return null;
    type = guess;
    inferredType = true;
  }

  const name =
    (frontmatter?.name as string) ??
    (frontmatter?.title as string) ??
    basename;

  return {
    id: pathWithoutExt,
    path: file.path,
    name: String(name),
    type,
    inferredType,
    aliases: asStringArray(frontmatter?.aliases ?? frontmatter?.alias),
    faction: frontmatter?.faction ? parseLinkTarget(String(frontmatter.faction)) : undefined,
    status: frontmatter?.status ? String(frontmatter.status) : undefined,
    tags: asStringArray(frontmatter?.tags ?? frontmatter?.tag),
    relations: normalizeRelations(frontmatter?.relations),
  };
}
