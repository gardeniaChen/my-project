import { App, TFile } from "obsidian";
import type { NodePropsPatch } from "../types";

/** YAML 里需要引号的值：有特殊字符、首尾空白、空串、以 - 或 ? 开头 */
function needsQuote(value: string): boolean {
  return (
    value === "" ||
    /^\s|\s$/.test(value) ||
    /[:#[\]{},"'|>&*!%@`]/.test(value) ||
    /^[-?]/.test(value)
  );
}

function quote(value: string): string {
  return needsQuote(value) ? JSON.stringify(value) : value;
}

function scalarLines(key: string, value: string | undefined): string[] | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  if (!trimmed) return [];
  return [`${key}: ${quote(trimmed)}`];
}

function listLines(key: string, values: string[] | undefined): string[] | null {
  if (values === undefined) return null;
  const clean = values.map((item) => item.trim()).filter(Boolean);
  if (!clean.length) return [];
  return [`${key}:`, ...clean.map((item) => `  - ${quote(item)}`)];
}

/** 找出某个键在 frontmatter 里的行区间（含续行） */
function findKeyBlock(lines: string[], key: string): [number, number] | null {
  const pattern = new RegExp(`^${key}\\s*:`);
  const start = lines.findIndex((line) => pattern.test(line));
  if (start < 0) return null;
  let stop = start + 1;
  while (stop < lines.length) {
    const line = lines[stop];
    if (/^\s+\S/.test(line) || /^\s*-\s/.test(line)) {
      stop += 1;
      continue;
    }
    break;
  }
  return [start, stop];
}

function applyKey(fmLines: string[], key: string, next: string[] | null): void {
  if (next === null) return;
  const block = findKeyBlock(fmLines, key);
  if (block) {
    fmLines.splice(block[0], block[1] - block[0], ...next);
    return;
  }
  if (next.length) fmLines.push(...next);
}

/**
 * 只改 frontmatter 里的节点属性字段，其余字节原样保留。
 * 值为空（空串 / 空数组）时删掉该键。
 */
export function updateFrontmatter(text: string, patch: NodePropsPatch): string {
  const lines = text.split("\n");
  const hasFm = lines[0]?.trim() === "---";

  let end = -1;
  if (hasFm) {
    for (let i = 1; i < lines.length; i += 1) {
      if (lines[i].trim() === "---") {
        end = i;
        break;
      }
    }
  }

  const entries: Array<[string, string[] | null]> = [
    ["name", scalarLines("name", patch.name)],
    ["aliases", listLines("aliases", patch.aliases)],
    ["type", scalarLines("type", patch.type)],
    ["faction", scalarLines("faction", patch.faction)],
    ["status", scalarLines("status", patch.status)],
    ["tags", listLines("tags", patch.tags)],
  ];

  // 没有 frontmatter：造一个
  if (!hasFm || end < 0) {
    const fmLines: string[] = [];
    entries.forEach(([, next]) => next && fmLines.push(...next));
    if (!fmLines.length) return text;
    return ["---", ...fmLines, "---", "", ...lines].join("\n");
  }

  const fmLines = lines.slice(1, end);
  entries.forEach(([key, next]) => applyKey(fmLines, key, next));
  return [...lines.slice(0, 1), ...fmLines, ...lines.slice(end)].join("\n");
}

/** 读文件 → 改属性 → 写回 */
export async function writeNodeProps(
  app: App,
  file: TFile,
  patch: NodePropsPatch
): Promise<void> {
  const before = await app.vault.read(file);
  const after = updateFrontmatter(before, patch);
  if (after === before) return;
  await app.vault.adapter.write(`${file.path}.bak`, before);
  await app.vault.modify(file, after);
}
