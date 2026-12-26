import { App } from "obsidian";
import type { NovelGraphSettings } from "../types";
import { updateFrontmatter } from "./props-writer";

export interface RenameResult {
  changed: number;
  failed: string[];
}

/**
 * 把某个 type 在整库 frontmatter 里改成新 id，并同步配置里的类型定义。
 * 只动 `type:` 一个键，其余字节不动；写前留 .bak。
 */
export async function renameNodeType(
  app: App,
  settings: NovelGraphSettings,
  oldId: string,
  newId: string
): Promise<RenameResult> {
  const target = newId.trim();
  if (!target) throw new Error("新 id 不能为空");
  if (target === oldId) return { changed: 0, failed: [] };
  if (settings.nodeTypes.some((item) => item.id === target)) {
    throw new Error(`类型 id「${target}」已存在`);
  }

  const failed: string[] = [];
  let changed = 0;

  for (const file of app.vault.getMarkdownFiles()) {
    const cache = app.metadataCache.getFileCache(file);
    const type = cache?.frontmatter?.type;
    if (typeof type !== "string" || type !== oldId) continue;
    try {
      const before = await app.vault.read(file);
      const after = updateFrontmatter(before, { type: target });
      if (after === before) continue;
      await app.vault.adapter.write(`${file.path}.bak`, before);
      await app.vault.modify(file, after);
      changed += 1;
    } catch (err) {
      failed.push(`${file.path}：${(err as Error).message}`);
    }
  }

  const def = settings.nodeTypes.find((item) => item.id === oldId);
  if (def) def.id = target;
  settings.folderTypeRules.forEach((rule) => {
    if (rule.type === oldId) rule.type = target;
  });

  return { changed, failed };
}
