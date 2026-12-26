import { App, TFile } from "obsidian";
import { Relation } from "../types";
import { normalizeRelations } from "../parser/node-parser";
import { replaceRelations } from "./node-writer";

/**
 * 多文件写入事务（FR-23）
 *
 * 一次追加可能同时改 2~6 个文件。这里做两阶段：
 *   prepare：算好每个文件的新全文，全部校验通过才继续
 *   commit ：逐文件先落 .md.bak，再写正文；任一失败按逆序回滚已写文件
 * 提交前再读一次原文，若期间被外部改动则中止，不覆盖别人刚改的内容。
 */

export interface RelationPatch {
  file: TFile;
  add: Relation[];
}

export interface TransactionResult {
  ok: boolean;
  written: string[];
  rolledBack: string[];
  added: number;
  skipped: number;
  error?: string;
}

interface PreparedWrite {
  file: TFile;
  before: string;
  after: string;
  added: number;
  skipped: number;
}

const sameRelation = (a: Relation, b: Relation): boolean => {
  const clean = (value: string) =>
    String(value ?? "")
      .replace(/^\[\[|\]\]$/g, "")
      .replace(/\|.*$/, "")
      .trim();
  return clean(a.target) === clean(b.target) && a.type === b.type;
};

/** 把若干「给这些文件追加这些关系」合并成一次原子写入 */
export async function appendRelationsTx(
  app: App,
  patches: RelationPatch[],
  options: { backup?: boolean } = {}
): Promise<TransactionResult> {
  const backup = options.backup !== false;

  // 1. 按文件聚合，同一文件的多条增量合并，避免互相覆盖
  const grouped = new Map<string, { file: TFile; add: Relation[] }>();
  for (const patch of patches) {
    if (!patch.add.length) continue;
    const hit = grouped.get(patch.file.path);
    if (hit) hit.add.push(...patch.add);
    else grouped.set(patch.file.path, { file: patch.file, add: [...patch.add] });
  }

  if (!grouped.size) {
    return { ok: true, written: [], rolledBack: [], added: 0, skipped: 0 };
  }

  // 2. prepare：算出每个文件的新全文
  const prepared: PreparedWrite[] = [];
  let totalAdded = 0;
  let totalSkipped = 0;

  for (const { file, add } of grouped.values()) {
    const before = await app.vault.read(file);
    const current = normalizeRelations(
      app.metadataCache.getFileCache(file)?.frontmatter?.relations
    );

    const merged = [...current];
    let fileAdded = 0;
    let fileSkipped = 0;
    for (const relation of add) {
      if (merged.some((existing) => sameRelation(existing, relation))) {
        fileSkipped += 1;
        continue;
      }
      merged.push(relation);
      fileAdded += 1;
    }

    if (!fileAdded) {
      totalSkipped += fileSkipped;
      continue;
    }

    const after = replaceRelations(before, merged);
    if (!after || after === before) {
      totalSkipped += fileSkipped + fileAdded;
      continue;
    }

    prepared.push({ file, before, after, added: fileAdded, skipped: fileSkipped });
    totalAdded += fileAdded;
    totalSkipped += fileSkipped;
  }

  if (!prepared.length) {
    return {
      ok: true,
      written: [],
      rolledBack: [],
      added: 0,
      skipped: totalSkipped,
    };
  }

  // 3. 并发检测：准备阶段读到的原文必须仍是最新的
  for (const item of prepared) {
    const latest = await app.vault.read(item.file);
    if (latest !== item.before) {
      return {
        ok: false,
        written: [],
        rolledBack: [],
        added: 0,
        skipped: totalSkipped,
        error: `${item.file.path} 在提交前被改动，已中止（未写入任何文件）`,
      };
    }
  }

  // 4. commit：逐个写，失败逆序回滚
  const written: PreparedWrite[] = [];
  try {
    for (const item of prepared) {
      if (backup) {
        const bakPath = item.file.path.replace(/\.md$/, ".md.bak");
        try {
          await app.vault.adapter.write(bakPath, item.before);
        } catch {
          // 备份失败不阻塞主流程
        }
      }
      await app.vault.modify(item.file, item.after);
      written.push(item);
    }
    return {
      ok: true,
      written: written.map((item) => item.file.path),
      rolledBack: [],
      added: totalAdded,
      skipped: totalSkipped,
    };
  } catch (error) {
    const rolledBack: string[] = [];
    for (const item of [...written].reverse()) {
      try {
        await app.vault.modify(item.file, item.before);
        rolledBack.push(item.file.path);
      } catch {
        // 回滚也失败：保留在结果里由调用方提示
      }
    }
    return {
      ok: false,
      written: [],
      rolledBack,
      added: 0,
      skipped: totalSkipped,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
