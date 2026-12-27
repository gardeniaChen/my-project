import {
  Notice,
  Plugin,
  TFile,
  WorkspaceLeaf,
  normalizePath,
  requestUrl,
} from "obsidian";
import {
  DEFAULT_SETTINGS,
  GraphData,
  migrateSettings,
  NovelGraphSettings,
  VIEW_TYPE_NOVEL_GRAPH,
} from "./types";
import { buildGraph, summarizeGraph } from "./graph/builder";
import { relationLabel } from "./relation-types";
import { NovelGraphView } from "./view/graph-view";
import { NovelGraphSettingTab } from "./ui/settings-tab";
import { NewNodeModal } from "./ui/new-node-modal";
import { FillTypesModal } from "./ui/fill-types-modal";
import { exportConfigText, mergeConfig } from "./io/config-io";
import { JsonFileSuggest } from "./ui/json-file-suggest";
import { ConfirmModal, MessageModal } from "./ui/text-prompt";
import { listBackupFiles } from "./io/backup-cleaner";

/** 更新检查的仓库地址，与 manifest.authorUrl 保持一致 */
const UPDATE_REPO = "gardeniaChen/my-project";

/** 比较两个版本号，返回 1 表示 a 新、-1 表示 b 新、0 表示相等 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((x) => parseInt(x, 10) || 0);
  const pb = b.split(".").map((x) => parseInt(x, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

interface LayoutPoint {
  x: number;
  y: number;
}

interface NovelGraphData {
  settings: NovelGraphSettings;
  layout: Record<string, LayoutPoint>;
}

export default class NovelGraphPlugin extends Plugin {
  settings: NovelGraphSettings = { ...DEFAULT_SETTINGS };
  layout: Record<string, LayoutPoint> = {};

  private cachedGraph: GraphData | null = null;
  private saveLayoutTimer: number | null = null;
  private rebuildTimer: number | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.registerView(
      VIEW_TYPE_NOVEL_GRAPH,
      (leaf: WorkspaceLeaf) => new NovelGraphView(leaf, this)
    );

    this.addRibbonIcon("git-fork", "打开 NovelGraph 关系图谱", () => {
      void this.activateView();
    });

    this.addCommand({
      id: "open-graph-view",
      name: "打开关系图谱",
      callback: () => void this.activateView(),
    });

    this.addCommand({
      id: "new-graph-node",
      name: "新建节点（人物 / 势力 / 地点 / 事件）",
      callback: () => new NewNodeModal(this.app, this).open(),
    });

    this.addCommand({
      id: "fill-node-types",
      name: "批量补写节点类型（按文件夹推断）",
      callback: () => new FillTypesModal(this.app, this).open(),
    });

    this.addCommand({
      id: "export-graph-json",
      name: "导出关系数据为 JSON",
      callback: () => void this.exportJson(),
    });

    this.addCommand({
      id: "export-relation-table",
      name: "导出关系表为 Markdown",
      callback: () => void this.exportRelationTable(),
    });

    this.addCommand({
      id: "export-config",
      name: "导出插件配置为 JSON",
      callback: () => void this.exportConfig(),
    });

    this.addCommand({
      id: "import-config",
      name: "从 JSON 导入插件配置",
      callback: () => new JsonFileSuggest(this.app, (file) => void this.importConfig(file)).open(),
    });

    this.addCommand({
      id: "cleanup-backups",
      name: "清理插件留下的 .md.bak 备份",
      callback: () => this.cleanupBackups(),
    });

    this.addCommand({
      id: "validate-graph",
      name: "校验关系数据",
      callback: () => this.reportIssues(),
    });

    this.addCommand({
      id: "check-update",
      name: "检查更新（需联网）",
      callback: () => void this.checkForUpdate(),
    });

    this.addSettingTab(new NovelGraphSettingTab(this.app, this));

    // 文件或元数据变化时延迟重建索引
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        if (file instanceof TFile && file.extension === "md") this.scheduleRebuild();
      })
    );
    this.registerEvent(
      this.app.vault.on("delete", () => this.scheduleRebuild())
    );
    this.registerEvent(
      this.app.vault.on("rename", () => this.scheduleRebuild())
    );
  }

  onunload(): void {
    this.app.workspace.detachLeavesOfType(VIEW_TYPE_NOVEL_GRAPH);
  }

  /** 取得图谱数据（带缓存） */
  getGraph(): GraphData {
    if (!this.cachedGraph) {
      this.cachedGraph = buildGraph(this.app, this.settings);
    }
    return this.cachedGraph;
  }

  invalidateGraph(): void {
    this.cachedGraph = null;
  }

  private scheduleRebuild(): void {
    this.invalidateGraph();
    if (this.rebuildTimer !== null) window.clearTimeout(this.rebuildTimer);
    this.rebuildTimer = window.setTimeout(() => {
      this.rebuildTimer = null;
      void this.refreshViews();
    }, 400);
  }

  /** 刷新所有已打开的图谱视图 */
  async refreshViews(): Promise<void> {
    this.invalidateGraph();
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_NOVEL_GRAPH);
    for (const leaf of leaves) {
      const view = leaf.view;
      if (view instanceof NovelGraphView) {
        await view.refresh();
      }
    }
  }

  async activateView(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_NOVEL_GRAPH);
    if (existing.length > 0) {
      this.app.workspace.revealLeaf(existing[0]);
      return;
    }
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.setViewState({ type: VIEW_TYPE_NOVEL_GRAPH, active: true });
    this.app.workspace.revealLeaf(leaf);
  }

  /** 导出 JSON */
  async exportJson(): Promise<void> {
    const data = this.getGraph();
    const payload = {
      version: this.manifest.version,
      exportedAt: new Date().toISOString(),
      nodes: data.nodes,
      edges: data.edges,
    };

    const folder = normalizePath(this.settings.exportFolder || "小说/导出");
    if (!this.app.vault.getAbstractFileByPath(folder)) {
      await this.app.vault.createFolder(folder).catch(() => undefined);
    }

    const stamp = new Date()
      .toISOString()
      .slice(0, 19)
      .replace(/[:T]/g, "-");
    const path = normalizePath(`${folder}/novelgraph-${stamp}.json`);
    await this.app.vault.create(path, JSON.stringify(payload, null, 2));
    new Notice(`已导出：${path}`);
  }

  /** 在通知里汇总校验结果 */
  reportIssues(): void {
    const data = this.getGraph();
    const stats = summarizeGraph(data);

    if (data.issues.length === 0) {
      new Notice(
        `校验通过：${stats.nodeCount} 个节点，${stats.edgeCount} 条关系，未发现问题。`
      );
      return;
    }

    const warnings = data.issues.filter((issue) => issue.level !== "info");
    const shown = (warnings.length ? warnings : data.issues).slice(0, 8);
    const noise = warnings.length ? warnings.length : data.issues.length;
    const head = `共 ${noise} 条问题：`;
    new Notice(
      head + "\n" + shown.map((issue) => `· ${issue.message}`).join("\n"),
      8000
    );
    console.log("[NovelGraph] 校验结果", data.issues);
  }

  /** 导出可直接粘进设定集的 Markdown 关系表 */
  /** 0.12.1 之前每次写笔记前都会落一份 .md.bak，这里一次性收尾 */
  cleanupBackups(): void {
    const paths = listBackupFiles(this.app.vault.getFiles());
    if (!paths.length) {
      new Notice("没有找到 .md.bak 备份文件");
      return;
    }
    new ConfirmModal(this.app, {
      title: `发现 ${paths.length} 个 .bak 备份`,
      desc:
        "这是 0.9.0~0.12.0 写笔记前自动留下的备份，每个文件只保留最后一次写入前的版本，" +
        "不参与图谱也不被 Obsidian 当笔记索引。删除不影响笔记本身。",
      lines: [
        ...paths.slice(0, 12),
        ...(paths.length > 12 ? [`……另有 ${paths.length - 12} 个`] : []),
      ],
      confirmText: `删除 ${paths.length} 个`,
      onConfirm: async () => {
        let done = 0;
        const failed: string[] = [];
        for (const path of paths) {
          try {
            await this.app.vault.adapter.remove(path);
            done += 1;
          } catch (err) {
            failed.push(`${path}：${(err as Error).message}`);
          }
        }
        new MessageModal(this.app, "清理完成", [
          `已删除 ${done} 个 .bak 文件`,
          ...(failed.length ? [`失败 ${failed.length} 个：`, ...failed.slice(0, 10)] : []),
        ]).open();
      },
    }).open();
  }

  /** 配置导出：类型、关系、力度、槽位等，换设备时导回去即可 */
  async exportConfig(): Promise<void> {
    const folder = normalizePath(this.settings.exportFolder || ".");
    if (folder !== "." && !this.app.vault.getAbstractFileByPath(folder)) {
      await this.app.vault.createFolder(folder).catch(() => undefined);
    }
    const path = normalizePath(folder === "." ? "novelgraph-config.json" : `${folder}/novelgraph-config.json`);
    const text = exportConfigText(this.settings);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) {
      await this.app.vault.modify(existing, text);
    } else {
      await this.app.vault.create(path, text);
    }
    new Notice(`配置已导出：${path}`);
  }

  /** 配置导入：同 id 覆盖、本机独有保留 */
  async importConfig(file: TFile): Promise<void> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(await this.app.vault.read(file));
    } catch (err) {
      new Notice(`读取失败：${(err as Error).message}`);
      return;
    }
    let report: string[];
    try {
      const merged = mergeConfig(this.settings, parsed);
      this.settings = migrateSettings(merged.settings, {});
      report = merged.report;
    } catch (err) {
      new Notice(`导入失败：${(err as Error).message}`);
      return;
    }
    await this.saveSettings();
    await this.refreshViews();
    new MessageModal(this.app, `已导入 ${file.path}`, report).open();
  }

  async exportRelationTable(): Promise<void> {
    const data = this.getGraph();
    const nameById = new Map(data.nodes.map((node) => [node.id, node.name]));
    const rows = data.edges
      .filter((edge) => !edge.reverse)
      .map((edge) => {
        const from = nameById.get(edge.source) ?? edge.source;
        const to = nameById.get(edge.target) ?? edge.target;
        const time = [edge.from, edge.to].filter(Boolean).join(" → ") || "";
        const note = (edge.note ?? "").replace(/\|/g, "\\|");
        return `| ${from} | ${relationLabel(this.settings.relationTypes, edge.type)} | ${to} | ${time} | ${note} |`;
      });

    const header = [
      "# 人物关系表",
      "",
      `> 由 NovelGraph ${this.manifest.version} 于 ${new Date().toLocaleString()} 生成`,
      `> 节点 ${data.nodes.length} 个，关系 ${rows.length} 条`,
      "",
      "| 发起 | 关系 | 对象 | 时间 | 备注 |",
      "| --- | --- | --- | --- | --- |",
    ];

    const md = header.concat(rows).join("\n") + "\n";

    const folder = normalizePath(this.settings.exportFolder || "小说/导出");
    if (!this.app.vault.getAbstractFileByPath(folder)) {
      await this.app.vault.createFolder(folder).catch(() => undefined);
    }

    const path = normalizePath(`${folder}/关系表-${this.timestamp()}.md`);
    await this.app.vault.create(path, md);
    new Notice(`已导出关系表：${path}`);
  }

  /**
   * 检查更新：读取 GitHub Releases，对比本地 manifest.version。
   * 只在用户主动执行命令时联网，不做后台轮询。
   */
  async checkForUpdate(): Promise<void> {
    const current = this.manifest.version;

    let releases: Array<{ tag_name?: string; html_url?: string; draft?: boolean; prerelease?: boolean }>;
    try {
      const res = await requestUrl({
        url: `https://api.github.com/repos/${UPDATE_REPO}/releases`,
        method: "GET",
        headers: { Accept: "application/vnd.github+json" },
        throw: false,
      });

      if (res.status !== 200) {
        new Notice(`检查更新失败：HTTP ${res.status}。可以先看看仓库是否公开、是否有 Release。`);
        return;
      }
      releases = res.json as typeof releases;
    } catch (error) {
      new Notice(`检查更新出错：${(error as Error).message}`);
      return;
    }

    if (!Array.isArray(releases) || releases.length === 0) {
      new Notice("仓库里还没有 Release，暂时无法检查更新。");
      return;
    }

    const latest = releases.find((item) => !item.draft && !item.prerelease && item.tag_name);
    if (!latest?.tag_name) {
      new Notice("没有找到正式版本（全是 draft 或 prerelease）。");
      return;
    }

    const remote = latest.tag_name.replace(/^novelgraph-v/i, "").replace(/^v/i, "");

    if (compareVersions(remote, current) > 0) {
      new Notice(`发现新版本 ${remote}（当前 ${current}）。\n已尝试打开下载页。`, 8000);
      if (latest.html_url) window.open(latest.html_url);
    } else {
      new Notice(`已是最新版本：${current}`);
    }
  }

  private timestamp(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  }

  scheduleSaveLayout(): void {
    if (this.saveLayoutTimer !== null) window.clearTimeout(this.saveLayoutTimer);
    this.saveLayoutTimer = window.setTimeout(() => {
      this.saveLayoutTimer = null;
      void this.saveLayout();
    }, 800);
  }

  async loadSettings(): Promise<void> {
    const loaded = (await this.loadData()) as Partial<NovelGraphData> | null;
    const merged = Object.assign({}, DEFAULT_SETTINGS, loaded?.settings ?? {});
    // v0.3.0 迁移：旧版的 characterFolder / factionFolder 等四个字段合并进 nodeTypes。
    // 旧字段在迁移后从对象上删除，下次 saveSettings 时自然从 data.json 消失。
    this.settings = migrateSettings(
      merged as NovelGraphSettings,
      (loaded?.settings ?? {}) as Record<string, unknown>
    );
    this.layout = loaded?.layout ?? {};
  }

  async saveSettings(): Promise<void> {
    await this.persist();
    this.invalidateGraph();
  }

  async saveLayout(): Promise<void> {
    await this.persist();
  }

  private async persist(): Promise<void> {
    const payload: NovelGraphData = {
      settings: this.settings,
      layout: this.layout,
    };
    await this.saveData(payload);
  }
}
