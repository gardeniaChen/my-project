import { App, TFile } from "obsidian";
import { Relation } from "../types";

/**
 * 关系写回：只重写 frontmatter 里的 relations 块，
 * 其余 YAML（注释、缩进、字段顺序、引号风格）与正文逐字节保留。
 */

/** YAML 单行标量：需要时加双引号 */
function yamlScalar(value: string): string {
  const v = value.trim();
  if (!v) return '""';
  const plain = /^[A-Za-z0-9\u4e00-\u9fa5_./\[\]-]+$/;
  const riskyStart = /^[-?:,[\]{}#&*!|>'"%@`]/;
  if (plain.test(v) && !riskyStart.test(v) && !/:\s/.test(v)) return v;
  return `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

export function renderRelationsBlock(relations: Relation[]): string {
  if (!relations.length) return "relations: []";
  const lines: string[] = ["relations:"];
  for (const rel of relations) {
    lines.push(`  - target: ${yamlScalar(rel.target)}`);
    lines.push(`    type: ${yamlScalar(rel.type)}`);
    if (rel.from) lines.push(`    from: ${yamlScalar(rel.from)}`);
    if (rel.to) lines.push(`    to: ${yamlScalar(rel.to)}`);
    if (rel.note) lines.push(`    note: ${yamlScalar(rel.note)}`);
    if (rel.weight != null) lines.push(`    weight: ${rel.weight}`);
  }
  return lines.join("\n");
}

/** 把整份文本里的 relations 块替换成新的，其余不动 */
export function replaceRelations(text: string, relations: Relation[]): string {
  const lines = text.split("\n");
  const block = renderRelationsBlock(relations).split("\n");

  // 没有 frontmatter：补一个
  if (lines[0]?.trim() !== "---") {
    return ["---", ...block, "---", "", text].join("\n");
  }

  let end = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") {
      end = i;
      break;
    }
  }
  if (end < 0) return text;

  let start = -1;
  for (let i = 1; i < end; i++) {
    if (/^relations\s*:/.test(lines[i])) {
      start = i;
      break;
    }
  }

  if (start < 0) {
    return [...lines.slice(0, end), ...block, ...lines.slice(end)].join("\n");
  }

  // 吃掉 relations 块的续行：缩进行或 - 开头
  let stop = start + 1;
  while (stop < end) {
    const line = lines[stop];
    if (line.trim() === "") break;
    if (/^\s+\S/.test(line) || /^\s*-\s/.test(line)) {
      stop++;
      continue;
    }
    break;
  }

  return [...lines.slice(0, start), ...block, ...lines.slice(stop)].join("\n");
}

export interface WriteRelationsResult {
  before: string;
  after: string;
  bakPath: string;
}

/**
 * 写回单个节点的 relations。
 * - 写前再读一次做并发校验，内容变了就中止
 * - 原文件内容先存一份 .md.bak
 */
export async function writeRelations(
  app: App,
  file: TFile,
  relations: Relation[]
): Promise<WriteRelationsResult> {
  const before = await app.vault.read(file);
  const after = replaceRelations(before, relations);
  if (after === before) {
    return { before, after, bakPath: "" };
  }

  const latest = await app.vault.read(file);
  if (latest !== before) {
    throw new Error("文件在编辑期间被外部修改，已中止写回");
  }

  const bakPath = file.path.replace(/\.md$/, ".md.bak");
  try {
    await app.vault.adapter.write(bakPath, before);
  } catch {
    // .bak 失败不阻塞主写入
  }

  await app.vault.modify(file, after);
  return { before, after, bakPath };
}
