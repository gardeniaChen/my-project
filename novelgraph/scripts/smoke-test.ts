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
 */
import { buildGraph } from "../src/graph/builder";
import { normalizeRelations, parseLinkTarget } from "../src/parser/node-parser";
import { DEFAULT_SETTINGS } from "../src/types";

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

  const app: any = {
    vault: {
      getMarkdownFiles: () => files.map((item) => item.file),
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

  return app;
}

const app = makeApp([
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
  // 不在任何配置目录内，即便 type 是内置类型也不该进图
  { path: "散落/林玄副本.md", meta: { type: "character", name: "林玄副本" } },
]);

const data = buildGraph(app, { ...DEFAULT_SETTINGS, graphRoot: "小说" });

console.log("\n[1] 节点收录");
assert(data.nodes.length === 6, "只收录 6 个图谱节点，排除无关笔记");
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
  "没有 frontmatter.type 的笔记不会变成节点"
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

console.log(`\n${failed === 0 ? "全部通过" : `${failed} 项失败`}\n`);
process.exit(failed === 0 ? 0 : 1);
