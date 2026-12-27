/**
 * 冒烟测试：不启动 Obsidian，用假 Vault 验证解析与图谱构建。
 *
 * 运行：npm run test:smoke
 *
 * 覆盖点：
 * 1. 只收录目标目录内的笔记
 * 2. wikilink / 纯名称两种目标写法都能解析
 * 3. child_of 自动补出 parent_of
 * 4. 目标不存在时给出 warning，且不产生边
 * 5. 简写 "[[目标]]:类型" 可用
 * 6. 别名与 # 标题的链接归一化
 * 7. 扫描范围（根目录）与目录推断类型
 */
import { inferTypeFromPath } from "../src/parser/node-parser";
import { buildGraph } from "../src/graph/builder";
import { normalizeRelations, parseLinkTarget } from "../src/parser/node-parser";
import { DEFAULT_SETTINGS, migrateSettings } from "../src/types";
import { appendRelationsTx } from "../src/io/transaction";
import { pickCollisionTarget } from "../src/graph/collision";
import { updateFrontmatter } from "../src/io/props-writer";
import { exportConfigText, mergeConfig, CONFIG_FORMAT } from "../src/io/config-io";
import { renameNodeType } from "../src/io/type-rename";
import { computeTreeLayout } from "../src/graph/tree-layout";
import { listBackupFiles } from "../src/io/backup-cleaner";

let failed = 0;

function assert(condition: boolean, label: string): void {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    failed += 1;
    console.error(`  ✗ ${label}`);
  }
}

function makeApp(nodes: Array<{ path: string; meta: any; links?: string[] }>) {
  const files = nodes.map((node) => {
    const file: any = {
      path: node.path,
      basename: node.path.split("/").pop()!.replace(/\.md$/, ""),
      extension: "md",
    };
    return { file, meta: node.meta, links: node.links ?? [] };
  });

  const store = new Map<string, string>();
  files.forEach((item) => {
    const relations = item.meta?.relations ?? [];
    const fm: string[] = [];
    if (item.meta?.type) fm.push(`type: ${item.meta.type}`);
    if (item.meta?.name) fm.push(`name: ${item.meta.name}`);
    fm.push(
      relations.length
        ? ["relations:", ...relations.map((rel: any) => `  - target: ${rel.target}\n    type: ${rel.type}`)].join("\n")
        : "relations: []"
    );
    store.set(item.file.path, `---\n${fm.join("\n")}\n---\n\n# ${item.file.basename}\n`);
  });
  const failOn = new Set<string>();

  const app: any = {
    vault: {
      getMarkdownFiles: () => files.map((item) => item.file),
      read: async (file: any) => store.get(file.path) ?? "",
      modify: async (file: any, data: string) => {
        if (failOn.has(file.path)) throw new Error("模拟写入失败");
        store.set(file.path, data);
      },
      adapter: {
        write: async (path: string, data: string) => {
          store.set(path, data);
        },
      },
    },
    metadataCache: {
      getFileCache: (file: any) => {
        const hit = files.find((item) => item.file.path === file.path);
        if (!hit) return null;
        return { frontmatter: hit.meta, links: hit.links.map((link) => ({ link })) };
      },
      getFirstLinkpathDest: (linkpath: string) => {
        const hit = files.find((item) => item.file.basename === linkpath);
        return hit ? hit.file : null;
      },
    },
  };

  return { app, store, failOn };
}

const fixture = makeApp([
  {
    path: "小说/人物/林玄.md",
    meta: {
      type: "character",
      name: "林玄",
      aliases: ["玄公子"],
      faction: "[[青云宗]]",
      relations: [
        { target: "[[林远山]]", type: "child_of", from: "元启元年" },
        { target: "林昭", type: "parent_of", from: "元启八年" },
        { target: "写错的目标", type: "enemy" },
      ],
    },
  },
  { path: "小说/人物/林远山.md", meta: { type: "character", name: "林远山" } },
  { path: "小说/人物/林昭.md", meta: { type: "character", name: "林昭" } },
  {
    path: "小说/势力/青云宗.md",
    meta: { type: "faction", name: "青云宗", relations: ["[[林玄]]:has_member"] },
  },
  { path: "小说/人物/孤儿.md", meta: { type: "character", name: "孤儿" }, links: ["林昭"] },
  { path: "小说/人物/路人.md", meta: { type: "character", name: "路人" } },
  { path: "小说/笔记/无关笔记.md", meta: {} },
  // 没写 type，但所在文件夹叫「人物」，应被推断为 character
  { path: "小说/人物/无类型甲.md", meta: { aliases: [] } },
  // 不在任何配置目录内，即便 type 是内置类型也不该进图
  { path: "散落/林玄副本.md", meta: { type: "character", name: "林玄副本" } },
]);
const app = fixture.app as any;

const data = buildGraph(app, { ...DEFAULT_SETTINGS, graphRoot: "小说" });

console.log("\n[1] 节点收录");
assert(data.nodes.length === 7, "收录 7 个节点：6 个写了 type + 1 个按文件夹推断");
assert(
  data.nodes.some((node) => node.name === "无关笔记") === false,
  "无 type 且无 relations 的笔记不进入图谱"
);

console.log("\n[2] 关系与反向补全");
const has = (source: string, type: string, target: string, reverse = false) =>
  data.edges.some(
    (edge) =>
      edge.source.endsWith(source) &&
      edge.target.endsWith(target) &&
      edge.type === type &&
      !!edge.reverse === reverse
  );

assert(has("林玄", "child_of", "林远山"), "手写边：林玄 child_of 林远山");
assert(has("林远山", "parent_of", "林玄", true), "自动反向边：林远山 parent_of 林玄");
assert(has("林玄", "parent_of", "林昭"), "同一个人的另一方向关系：林玄 parent_of 林昭");
assert(has("林昭", "child_of", "林玄", true), "林昭 child_of 林玄 自动补出");
assert(has("青云宗", "has_member", "林玄"), "简写关系解析成功");
assert(has("林玄", "member_of", "青云宗", true), "简写关系也补出反向边");

console.log("\n[3] 校验");
assert(
  data.issues.some((issue) => issue.level === "warning" && issue.message.includes("写错的目标")),
  "目标缺失产生 warning"
);
assert(
  data.issues.some((issue) => issue.message.includes("孤立节点")),
  "孤立节点被提示"
);
assert(
  data.edges.every((edge) => !edge.target.endsWith("写错的目标")),
  "目标缺失时不产生边"
);

console.log("\n[7] 目录推断类型");
const guessed = data.nodes.find((node) => node.name === "无类型甲");
assert(!!guessed && guessed.type === "character", "文件夹「人物」下的无 type 笔记被推断为人物");
assert(!!guessed?.inferredType, "该节点标记为推断，详情面板可提示");
assert(
  data.nodes.every((node) => node.name === "无类型甲" || !node.inferredType),
  "写了 type 的笔记不参与推断"
);
const noInfer = buildGraph(app, {
  ...DEFAULT_SETTINGS,
  graphRoot: "小说",
  inferTypeFromFolder: false,
});
assert(
  noInfer.nodes.every((node) => node.name !== "无类型甲"),
  "关掉推断后该笔记不再是节点"
);
assert(
  noInfer.nodes.length === 6,
  "关掉推断后只剩写了 type 的 6 个节点"
);
assert(
  inferTypeFromPath("小说/角色/主角", DEFAULT_SETTINGS.folderTypeRules) === "character",
  "路径中任一段命中关键词即可推断"
);
assert(
  inferTypeFromPath("小说/笔记/随手记", DEFAULT_SETTINGS.folderTypeRules) === null,
  "没有关键词的目录推不出类型"
);

console.log("\n[6] 扫描范围口径");
const vaultWide = buildGraph(app, { ...DEFAULT_SETTINGS });
assert(
  vaultWide.nodes.some((node) => node.name === "林玄副本"),
  "根目录留空（全库）时，目录外的笔记也能进图"
);
assert(
  data.nodes.some((node) => node.name === "林玄副本") === false,
  "限定根目录为 小说 后，目录外笔记被排除"
);
const characterOnly = buildGraph(app, { ...DEFAULT_SETTINGS, graphRoot: "小说/人物" });
assert(
  characterOnly.nodes.length > 0 && characterOnly.nodes.every((node) => node.type === "character"),
  "根目录换成 小说/人物 后只剩人物，说明范围完全跟目录走"
);
assert(
  data.nodes.every((node) => node.type !== ""),
  "节点类型必定有值：要么来自 frontmatter，要么来自推断"
);

console.log("\n[5] 正文链接通道");
const bodyEdge = data.edges.find(
  (edge) => edge.source.endsWith("孤儿") && edge.target.endsWith("林昭")
);
assert(!!bodyEdge && bodyEdge.type === "related_to", "正文 [[林昭]] 生成 related_to 边");
assert(!!bodyEdge?.bodyLink, "该边标记为正文链接，不可在 Frontmatter 编辑");
const noBody = buildGraph(app, {
  ...DEFAULT_SETTINGS,
  graphRoot: "小说",
  includeBodyLinks: false,
});
assert(
  noBody.edges.every((edge) => !edge.bodyLink),
  "关掉开关后不再产生正文链接边"
);

console.log("\n[4] 解析细节");
const short = normalizeRelations(["[[苏青月]]:lover", "[[萧无尘]]"]);
assert(short.length === 2 && short[0].type === "lover", "简写带类型");
assert(short[1].type === "related_to", "简写不带类型时回落到 related_to");
assert(parseLinkTarget("[[林玄|玄公子]]") === "林玄", "去掉别名部分");
assert(parseLinkTarget("[[青云山#地形]]") === "青云山", "去掉标题部分");
assert(parseLinkTarget("  林玄  ") === "林玄", "去除首尾空格");

console.log("\n[8] 多文件写入事务");
const txApp = fixture.app as any;
const txStore = fixture.store as Map<string, string>;
const fileA = { path: "小说/人物/林昭.md" } as any;
const fileB = { path: "小说/人物/孤儿.md" } as any;
const beforeA = txStore.get(fileA.path) as string;
const beforeB = txStore.get(fileB.path) as string;

const okTx = await appendRelationsTx(txApp, [
  { file: fileA, add: [{ target: "[[孤儿]]", type: "parent_of" }] },
  { file: fileB, add: [{ target: "[[林昭]]", type: "child_of" }] },
]);
assert(okTx.ok && okTx.written.length === 2, "两个文件一起写入成功");
assert((txStore.get(fileA.path) as string).includes("[[孤儿]]"), "父文件写入 parent_of");
assert((txStore.get(fileB.path) as string).includes("[[林昭]]"), "子文件写入 child_of");
assert(txStore.get("小说/人物/林昭.md.bak") === undefined, "不再生成 .md.bak 冗余文件");

const dupTx = await appendRelationsTx(txApp, [
  { file: fileA, add: [{ target: "[[孤儿]]", type: "parent_of" }] },
]);
assert(dupTx.ok && dupTx.added === 0 && dupTx.skipped === 1, "重复关系被跳过，不重复写");

// 让第二个文件写入失败，验证第一个被回滚
const snapshotA = txStore.get(fileA.path) as string;
const snapshotB = txStore.get(fileB.path) as string;
fixture.failOn.add(fileB.path);
const failTx = await appendRelationsTx(txApp, [
  { file: fileA, add: [{ target: "[[路人]]", type: "parent_of" }] },
  { file: fileB, add: [{ target: "[[路人]]", type: "sibling_of" }] },
]);
fixture.failOn.delete(fileB.path);
assert(failTx.ok === false, "中途失败时整体返回失败");
assert(failTx.rolledBack.includes(fileA.path), "已写文件被回滚");
assert(txStore.get(fileA.path) === snapshotA, "回滚后父文件内容恢复原样");
assert(txStore.get(fileB.path) === snapshotB, "失败文件内容未被改动");

// 并发检测：准备后内容被外部改掉
const raceApp = { ...txApp, vault: { ...txApp.vault } };
const raceStore = new Map(txStore);
const raceAppReal = {
  ...raceApp,
  vault: {
    ...raceApp.vault,
    read: async (file: any) => raceStore.get(file.path) ?? "",
  },
};
let reads = 0;
const raceFile = { path: "小说/人物/林昭.md" } as any;
raceAppReal.vault.read = async (file: any) => {
  reads += 1;
  const value = raceStore.get(file.path) ?? "";
  if (reads === 1) raceStore.set(file.path, value + "\n外部改动");
  return value;
};
const raceTx = await appendRelationsTx(raceAppReal as any, [
  { file: raceFile, add: [{ target: "[[路人]]", type: "parent_of" }] },
]);
assert(raceTx.ok === false && (raceTx.error ?? "").includes("被改动"), "提交前检测到外部改动并中止");

console.log("\n[9] 拖拽碰撞判定");
const center = { id: "a", x: 0, y: 0, radius: 14 };
assert(
  pickCollisionTarget(center, [{ id: "b", x: 26, y: 0, radius: 14 }], ["a"])?.id === "b",
  "表面间距 0 时命中"
);
assert(
  pickCollisionTarget(center, [{ id: "b", x: 26 + 60, y: 0, radius: 14 }], ["a"]) === null,
  "离得远不命中"
);
assert(
  pickCollisionTarget(center, [{ id: "b", x: 26, y: 0, radius: 14 }], ["a", "b"]) === null,
  "排除集里的节点不命中"
);
assert(
  pickCollisionTarget(
    center,
    [
      { id: "b", x: 26, y: 0, radius: 14 },
      { id: "c", x: 24, y: 0, radius: 14 },
    ],
    ["a"]
  )?.id === "c",
  "多个候选时取表面间距最小的"
);

// 权重设置迁移
const migrated = migrateSettings({ nodeTypes: [], relationTypes: [] } as any);
assert(migrated.collisionLink === true, "旧配置迁移后碰撞建边默认开启");

console.log("\n[10] 节点属性写回");
const fmSource = [
  "---",
  "type: character",
  "aliases:",
  "  - 玄德",
  "relations:",
  "  - target: \"[[曹操]]\"",
  "    type: rival_of",
  "---",
  "",
  "正文第一段。",
].join("\n");

const fmOut = updateFrontmatter(fmSource, {
  name: "刘备",
  aliases: ["玄德", "刘皇叔"],
  tags: ["蜀", "主公"],
});
assert(fmOut.includes("name: 刘备"), "写入 name");
assert(fmOut.includes("  - 刘皇叔"), "别名列表被替换为新值");
assert(fmOut.includes("tags:"), "写入 tags 键");
assert(fmOut.includes("type: character"), "未涉及的字段原样保留");
assert(fmOut.includes('  - target: "[[曹操]]"'), "relations 块不被破坏");
assert(fmOut.trimEnd().endsWith("正文第一段。"), "正文不被破坏");

const emptyAlias = updateFrontmatter(fmSource, { aliases: [] });
assert(!emptyAlias.includes("aliases:"), "清空别名时删掉整个键块");
assert(emptyAlias.includes("type: character"), "清空别名不影响其他键");

const noFm = updateFrontmatter("只有正文。", { name: "无名", type: "character" });
assert(noFm.startsWith("---\nname: 无名"), "没有 frontmatter 时自动补一个");
assert(noFm.includes("只有正文。"), "补 frontmatter 后正文仍在");

const quoted = updateFrontmatter("---\ntype: character\n---\n", {
  aliases: ["刘:皇叔", "普通别名"],
});
assert(quoted.includes('  - "刘:皇叔"'), "含半角冒号的别名自动加引号");
assert(quoted.includes("  - 普通别名"), "普通别名不加多余引号");

console.log("\n[11] 配置导入导出");
const baseSettings = migrateSettings({ ...DEFAULT_SETTINGS } as any, {} as any);
const exported = exportConfigText(baseSettings);
const parsed = JSON.parse(exported);
assert(parsed._format === CONFIG_FORMAT, "导出带格式标记");
assert(Array.isArray(parsed.nodeTypes) && parsed.nodeTypes.length > 0, "导出包含节点类型");
assert(parsed.force && typeof parsed.force.edgeLength === "number", "导出包含力度参数");

const current = migrateSettings({ ...DEFAULT_SETTINGS } as any, {} as any);
current.nodeTypes.push({ id: "artifact", label: "法器", dirs: [], color: "#888888", shape: "round-rectangle", weight: 1, hidden: false, builtin: false } as any);
const incoming = {
  _format: CONFIG_FORMAT,
  _version: 1,
  nodeTypes: [
    { id: "character", label: "角色", color: "#123456" },
    { id: "sect", label: "门派", color: "#654321" },
  ],
  appendSlots: 99,
  force: { gravity: 0.3, repulsion: 3, attraction: 2, edgeLength: 200, animate: false },
  defaultLayout: "weird-layout",
};
const merged = mergeConfig(current, incoming);
assert(merged.settings.nodeTypes.some((t) => t.id === "character" && t.color === "#123456"), "同 id 类型被覆盖");
assert(merged.settings.nodeTypes.some((t) => t.id === "sect"), "新类型被追加");
assert(merged.settings.nodeTypes.some((t) => t.id === "artifact"), "本机独有类型被保留");
assert(merged.settings.appendSlots === 10, "槽位数被 clamp 到 10");
assert(merged.settings.force.edgeLength === 200 && merged.settings.force.animate === false, "力度参数导入");
assert(merged.settings.defaultLayout === current.defaultLayout, "不认识的布局被忽略");
assert(merged.report.some((line) => line.includes("不认识")), "忽略项写进报告");
let threw = false;
try {
  mergeConfig(current, { nodeTypes: [] });
} catch {
  threw = true;
}
assert(threw, "非 NovelGraph 配置被拒绝");

console.log("\n[12] 类型改名迁移");
const renameSettings = migrateSettings({ ...DEFAULT_SETTINGS } as any, {} as any);
const renameStore = fixture.store as Map<string, string>;
const charFiles = ["小说/人物/林昭.md", "小说/人物/孤儿.md"].filter((path) =>
  (renameStore.get(path) ?? "").includes("type: character")
);
assert(charFiles.length >= 2, "前置：至少两篇笔记是 character 类型");
const renamed = await renameNodeType(fixture.app as any, renameSettings, "character", "role");
assert(renamed.changed >= 2, "整库改写命中预期文件数");
assert((renameStore.get("小说/人物/林昭.md") as string).includes("type: role"), "frontmatter 里 type 已改成新 id");
assert(!(renameStore.get("小说/人物/林昭.md") as string).includes("type: character"), "旧 type 不再出现");
assert(renameSettings.nodeTypes.every((t) => t.id !== "character"), "配置里旧 id 已被替换");
assert(renameSettings.nodeTypes.some((t) => t.id === "role"), "配置里出现新 id");
const again = await renameNodeType(fixture.app as any, renameSettings, "role", "role");
assert(again.changed === 0, "改成同一个 id 时不动任何文件");
let dupThrew = false;
const otherId = renameSettings.nodeTypes.find((t) => t.id !== "role")!.id;
try {
  await renameNodeType(fixture.app as any, renameSettings, "role", otherId);
} catch {
  dupThrew = true;
}
assert(dupThrew, "改到已存在的 id 被拒绝");

console.log("\n[13] 树形裂变布局");
const treeEdges = [
  // child_of 是「子 → 父」
  { source: "b", target: "a", type: "child_of" },
  { source: "c", target: "a", type: "child_of" },
  { source: "d", target: "b", type: "child_of" },
  { source: "e", target: "z", type: "child_of" }, // 与 a 无关的子树
];
const tree = computeTreeLayout("a", treeEdges, { levelGap: 100, siblingGap: 100 });
assert(tree.size === 4, "只包含根所在子树（a/b/c/d）");
assert(tree.get("a")!.y === 0, "根在第 0 层");
assert(tree.get("b")!.y === 100 && tree.get("c")!.y === 100, "直接子节点同在第 1 层");
assert(tree.get("d")!.y === 200 && tree.get("d")!.level === 2, "孙节点在第 2 层");
assert(tree.get("a")!.x === 0, "根横向归零");
const bx = tree.get("b")!.x;
const cx = tree.get("c")!.x;
assert(Math.abs(bx - cx) >= 100, "兄弟节点横向分开");
assert(Math.abs(tree.get("a")!.x - (bx + cx) / 2) < 1e-6, "父节点居中于其子节点");
assert(!tree.has("z"), "不相连的节点不参与铺开");

const cyclic = computeTreeLayout("a", [
  { source: "b", target: "a", type: "child_of" },
  { source: "a", target: "b", type: "child_of" },
]);
assert(cyclic.size === 2, "成环时不重复展开、不死循环");

const singleton = computeTreeLayout("solo", []);
assert(singleton.size === 1 && singleton.get("solo")!.x === 0, "无子节点时只有自己");

console.log("\n[14] 备份文件清理");
const backups = listBackupFiles([
  { path: "小说/人物/林昭.md" },
  { path: "小说/人物/林昭.md.bak" },
  { path: "小说/事件/灭门.md.bak" },
  { path: "小说/事件/灭门.md.bak.bak" },
  { path: "附件/封面.png" },
]);
assert(backups.length === 3, "只挑出 .md.bak 与重复备份");
assert(backups.every((path) => path.endsWith(".md.bak") || path.endsWith(".bak.bak")), "不误伤正常笔记与附件");
assert(listBackupFiles([]).length === 0, "空库返回空列表");

console.log(`\n${failed === 0 ? "全部通过" : `${failed} 项失败`}\n`);
process.exit(failed === 0 ? 0 : 1);
