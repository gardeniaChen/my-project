import { App, TFile, normalizePath } from "obsidian";
import {
  DEFAULT_NODE_TYPES,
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
export function isGraphFile(app: App, file: TFile, folders: string[]): boolean {
  const inFolder = folders.some((folder) => {
    const normalized = normalizePath(folder).replace(/\/$/, "");
    return normalized.length > 0 && file.path.startsWith(normalized + "/");
  });
  if (inFolder) return true;

  const frontmatter = app.metadataCache.getFileCache(file)?.frontmatter;
  if (
    frontmatter &&
    typeof frontmatter.type === "string" &&
    DEFAULT_NODE_TYPES.some((t) => t.id === String(frontmatter.type).trim())
  ) {
    return true;
  }
  return Array.isArray(frontmatter?.relations) && frontmatter.relations.length > 0;
}

/** 解析单个文件为节点 */
export function parseNode(app: App, file: TFile): NovelNode | null {
  const cache = app.metadataCache.getFileCache(file);
  const frontmatter = cache?.frontmatter;
  const basename = file.basename;
  const pathWithoutExt = file.path.replace(/\.md$/i, "");

  // 类型取值来自插件内的类型注册表；缺失或空白时落到第一个内置类型
  const rawType = frontmatter?.type;
  const type =
    rawType != null && String(rawType).trim()
      ? String(rawType).trim()
      : DEFAULT_NODE_TYPES[0].id;

  const name =
    (frontmatter?.name as string) ??
    (frontmatter?.title as string) ??
    basename;

  return {
    id: pathWithoutExt,
    path: file.path,
    name: String(name),
    type,
    aliases: asStringArray(frontmatter?.aliases ?? frontmatter?.alias),
    faction: frontmatter?.faction ? parseLinkTarget(String(frontmatter.faction)) : undefined,
    status: frontmatter?.status ? String(frontmatter.status) : undefined,
    tags: asStringArray(frontmatter?.tags ?? frontmatter?.tag),
    relations: normalizeRelations(frontmatter?.relations),
  };
}
