import {
  Notice,
  Plugin,
  TFile,
  WorkspaceLeaf,
  normalizePath,
} from "obsidian";
import {
  DEFAULT_SETTINGS,
  GraphData,
  NovelGraphSettings,
  VIEW_TYPE_NOVEL_GRAPH,
} from "./types";
import { buildGraph, summarizeGraph } from "./graph/builder";
import { NovelGraphView } from "./view/graph-view";
import { NovelGraphSettingTab } from "./ui/settings-tab";
import { NewNodeModal } from "./ui/new-node-modal";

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
      id: "export-graph-json",
      name: "导出关系数据为 JSON",
      callback: () => void this.exportJson(),
    });

    this.addCommand({
      id: "validate-graph",
      name: "校验关系数据",
      callback: () => this.reportIssues(),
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

  scheduleSaveLayout(): void {
    if (this.saveLayoutTimer !== null) window.clearTimeout(this.saveLayoutTimer);
    this.saveLayoutTimer = window.setTimeout(() => {
      this.saveLayoutTimer = null;
      void this.saveLayout();
    }, 800);
  }

  async loadSettings(): Promise<void> {
    const loaded = (await this.loadData()) as Partial<NovelGraphData> | null;
    this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded?.settings ?? {});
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
