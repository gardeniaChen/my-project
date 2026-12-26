import { ItemView, WorkspaceLeaf, TFile } from "obsidian";
import cytoscape, { Core, ElementDefinition } from "cytoscape";
import type NovelGraphPlugin from "../main";
import {
  GraphData,
  NODE_TYPE_COLOR,
  NODE_TYPE_LABEL,
  NovelNode,
  VIEW_TYPE_NOVEL_GRAPH,
} from "../types";
import {
  getRelationLabel,
  RELATION_STYLE_DEFAULT,
  RELATION_TYPE_MAP,
} from "../relation-types";

export class NovelGraphView extends ItemView {
  plugin: NovelGraphPlugin;
  private cy: Core | null = null;
  private canvasEl: HTMLElement;
  private detailEl: HTMLElement;
  private statusEl: HTMLElement;

  private filterType = "all";
  private filterRelation = "all";
  private showReverse = false;
  private focusId: string | null = null;
  private lastData: GraphData | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: NovelGraphPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_NOVEL_GRAPH;
  }

  getDisplayText(): string {
    return "NovelGraph 关系图谱";
  }

  getIcon(): string {
    return "git-fork";
  }

  async onOpen(): Promise<void> {
    const root = this.contentEl;
    root.empty();
    root.addClass("novelgraph-view");

    const toolbar = root.createDiv({ cls: "novelgraph-toolbar" });

    // 节点类型筛选
    const typeSelect = toolbar.createEl("select", { cls: "dropdown" });
    typeSelect.createEl("option", { value: "all", text: "全部类型" });
    Object.entries(NODE_TYPE_LABEL).forEach(([value, label]) => {
      typeSelect.createEl("option", { value, text: label });
    });
    typeSelect.onchange = () => {
      this.filterType = typeSelect.value;
      this.render();
    };

    // 关系类型筛选
    const relationSelect = toolbar.createEl("select", { cls: "dropdown" });
    relationSelect.createEl("option", { value: "all", text: "全部关系" });
    Array.from(RELATION_TYPE_MAP.values()).forEach((def) => {
      relationSelect.createEl("option", { value: def.type, text: `${def.label}（${def.type}）` });
    });
    relationSelect.onchange = () => {
      this.filterRelation = relationSelect.value;
      this.render();
    };

    // 搜索定位
    const search = toolbar.createEl("input", {
      type: "text",
      placeholder: "搜索人物 / 势力，回车定位",
      cls: "novelgraph-search",
    });
    search.onkeydown = (evt) => {
      if (evt.key !== "Enter") return;
      const keyword = search.value.trim();
      if (!keyword) {
        this.focusId = null;
        this.render();
        return;
      }
      const hit = this.lastData?.nodes.find(
        (node) =>
          node.name.includes(keyword) ||
          node.aliases.some((alias) => alias.includes(keyword))
      );
      if (hit) {
        this.focusId = hit.id;
        this.render();
        this.showDetail(hit);
      }
    };

    const reverseLabel = toolbar.createEl("label", { cls: "novelgraph-check" });
    const reverseCheck = reverseLabel.createEl("input", { type: "checkbox" });
    reverseLabel.appendText("显示自动反向边");
    reverseCheck.onchange = () => {
      this.showReverse = reverseCheck.checked;
      this.render();
    };

    const refreshBtn = toolbar.createEl("button", { text: "刷新" });
    refreshBtn.onclick = () => this.refresh();

    const body = root.createDiv({ cls: "novelgraph-body" });
    this.canvasEl = body.createDiv({ cls: "novelgraph-canvas" });
    this.detailEl = body.createDiv({ cls: "novelgraph-detail" });
    this.detailEl.createEl("p", {
      text: "点击节点查看人物关系。",
      cls: "novelgraph-hint",
    });

    this.statusEl = root.createDiv({ cls: "novelgraph-status" });

    await this.refresh();
  }

  async onClose(): Promise<void> {
    this.cy?.destroy();
    this.cy = null;
  }

  /** 重新计算数据并渲染 */
  async refresh(): Promise<void> {
    this.lastData = this.plugin.getGraph();
    this.render();
  }

  private render(): void {
    const data = this.lastData;
    if (!data) return;

    this.cy?.destroy();
    this.cy = null;

    const visibleNodes = data.nodes.filter((node) => {
      if (this.filterType !== "all" && node.type !== this.filterType) return false;
      if (this.focusId) {
        // 聚焦模式：中心节点 + 一跳邻居
        if (node.id === this.focusId) return true;
        return data.edges.some(
          (edge) =>
            (edge.source === this.focusId && edge.target === node.id) ||
            (edge.target === this.focusId && edge.source === node.id)
        );
      }
      return true;
    });

    const visibleIds = new Set(visibleNodes.map((node) => node.id));

    const edges = data.edges.filter((edge) => {
      if (!visibleIds.has(edge.source) || !visibleIds.has(edge.target)) return false;
      if (edge.reverse && !this.showReverse) return false;
      if (this.filterRelation !== "all" && edge.type !== this.filterRelation) return false;
      return true;
    });

    if (!this.plugin.settings.showIsolated && !this.focusId && this.filterRelation === "all") {
      const connected = new Set<string>();
      edges.forEach((edge) => {
        connected.add(edge.source);
        connected.add(edge.target);
      });
      if (connected.size > 0) {
        for (let i = visibleNodes.length - 1; i >= 0; i--) {
          const node = visibleNodes[i];
          if (!connected.has(node.id)) {
            visibleNodes.splice(i, 1);
            visibleIds.delete(node.id);
          }
        }
      }
    }

    const elements: ElementDefinition[] = [];
    visibleNodes.forEach((node) => {
      const saved = this.plugin.layout[node.id];
      elements.push({
        data: {
          id: node.id,
          label: node.name,
          type: node.type,
          color: NODE_TYPE_COLOR[node.type] ?? "#8a8a8a",
          status: node.status ?? "",
        },
        position: saved ? { x: saved.x, y: saved.y } : undefined,
      });
    });

    edges.forEach((edge) => {
      const def = RELATION_TYPE_MAP.get(edge.type);
      elements.push({
        data: {
          id: `e:${edge.id}`,
          source: edge.source,
          target: edge.target,
          label: getRelationLabel(edge.type),
          color: def?.color ?? RELATION_STYLE_DEFAULT.color,
          dashed: (def?.dashed ?? false) || edge.reverse ? "yes" : "no",
          reverse: edge.reverse ? "yes" : "no",
          time: [edge.from, edge.to].filter(Boolean).join(" → "),
        },
      });
    });

    this.cy = cytoscape({
      container: this.canvasEl,
      elements,
      wheelSensitivity: 0.2,
      style: [
        {
          selector: "node",
          style: {
            "background-color": "data(color)",
            label: "data(label)",
            color: "#e8e8e8",
            "font-size": 11,
            "text-valign": "bottom",
            "text-margin-y": 4,
            "text-outline-color": "#1b1b1b",
            "text-outline-width": 2,
            width: 26,
            height: 26,
            "border-width": 1,
            "border-color": "#ffffff33",
          },
        },
        {
          selector: "node:selected",
          style: {
            "border-width": 3,
            "border-color": "#ffcc4d",
          },
        },
        {
          selector: "node[type = 'faction']",
          style: { shape: "round-rectangle", width: 34, height: 26 },
        },
        {
          selector: "node[type = 'location']",
          style: { shape: "diamond", width: 30, height: 30 },
        },
        {
          selector: "node[type = 'event']",
          style: { shape: "triangle", width: 28, height: 28 },
        },
        {
          selector: "edge",
          style: {
            width: 1.6,
            "line-color": "data(color)",
            "target-arrow-color": "data(color)",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
            "arrow-scale": 0.8,
            opacity: 0.85,
            label: "data(label)",
            "font-size": 9,
            color: "#bdbdbd",
            "text-outline-color": "#1b1b1b",
            "text-outline-width": 2,
            "text-rotation": "autorotate",
          },
        },
        {
          selector: "edge[dashed = 'yes']",
          style: { "line-style": "dashed", opacity: 0.5 },
        },
        {
          selector: "edge[reverse = 'yes']",
          style: { opacity: 0.35 },
        },
      ],
      layout: this.buildLayoutOption(visibleNodes),
    });

    this.bindEvents();

    const stats = `${visibleNodes.length} 个节点 · ${edges.length} 条关系`;
    const issueText =
      data.issues.length > 0 ? ` · ${data.issues.length} 条校验提示` : "";
    this.statusEl.setText(stats + issueText);
  }

  private buildLayoutOption(nodes: NovelNode[]) {
    const allSaved =
      nodes.length > 0 && nodes.every((node) => !!this.plugin.layout[node.id]);
    if (allSaved && this.plugin.settings.persistLayout) {
      return { name: "preset", fit: true, padding: 40 } as cytoscape.LayoutOptions;
    }
    return {
      name: this.plugin.settings.defaultLayout,
      animate: false,
      fit: true,
      padding: 40,
      // cose 布局参数
      idealEdgeLength: 120,
      nodeRepulsion: 8000,
    } as cytoscape.LayoutOptions;
  }

  private bindEvents(): void {
    if (!this.cy) return;
    const cy = this.cy;

    cy.on("tap", "node", (evt) => {
      const id = evt.target.id() as string;
      const node = this.lastData?.nodes.find((item) => item.id === id);
      if (node) this.showDetail(node);
    });

    // 双击节点：以它为中心
    cy.on("dbltap", "node", (evt) => {
      this.focusId = evt.target.id() as string;
      this.render();
    });

    // 保存节点坐标
    cy.on("dragfree", "node", () => {
      if (!this.plugin.settings.persistLayout) return;
      cy.nodes().forEach((n) => {
        const pos = n.position();
        this.plugin.layout[n.id()] = { x: pos.x, y: pos.y };
      });
      this.plugin.scheduleSaveLayout();
    });
  }

  private showDetail(node: NovelNode): void {
    const el = this.detailEl;
    el.empty();

    const title = el.createDiv({ cls: "novelgraph-detail-title" });
    title.createSpan({ text: node.name, cls: "novelgraph-detail-name" });
    title.createSpan({
      text: NODE_TYPE_LABEL[node.type] ?? node.type,
      cls: "novelgraph-badge",
    });

    if (node.aliases.length) {
      el.createEl("p", { text: `别名：${node.aliases.join("、")}`, cls: "novelgraph-meta" });
    }
    if (node.faction) {
      el.createEl("p", { text: `所属：${node.faction}`, cls: "novelgraph-meta" });
    }
    if (node.status) {
      el.createEl("p", { text: `状态：${node.status}`, cls: "novelgraph-meta" });
    }

    const actions = el.createDiv({ cls: "novelgraph-actions" });
    const openBtn = actions.createEl("button", { text: "打开笔记" });
    openBtn.onclick = () => {
      const file = this.app.vault.getAbstractFileByPath(node.path);
      if (file instanceof TFile) {
        this.app.workspace.getLeaf(true).openFile(file);
      }
    };
    const focusBtn = actions.createEl("button", { text: "只看此人" });
    focusBtn.onclick = () => {
      this.focusId = this.focusId === node.id ? null : node.id;
      this.render();
    };

    const list = el.createDiv({ cls: "novelgraph-relation-list" });
    const data = this.lastData;
    if (!data) return;

    const outgoing = data.edges.filter((edge) => edge.source === node.id);
    const incoming = data.edges.filter((edge) => edge.target === node.id);

    if (outgoing.length === 0 && incoming.length === 0) {
      list.createEl("p", { text: "暂无关系记录。", cls: "novelgraph-hint" });
      return;
    }

    const addGroup = (titleText: string, edges: typeof outgoing) => {
      if (!edges.length) return;
      list.createEl("h4", { text: titleText });
      edges.forEach((edge) => {
        const otherId = edge.source === node.id ? edge.target : edge.source;
        const other = data.nodes.find((item) => item.id === otherId);
        const row = list.createDiv({ cls: "novelgraph-relation-row" });
        const forward = edge.source === node.id;
        row.createSpan({
          text: forward ? "→" : "←",
          cls: "novelgraph-arrow",
        });
        row.createSpan({ text: getRelationLabel(edge.type), cls: "novelgraph-relation-type" });
        const link = row.createSpan({ text: other?.name ?? otherId, cls: "novelgraph-link" });
        link.onclick = () => {
          if (other) this.showDetail(other);
        };
        if (edge.reverse) {
          row.createSpan({ text: "自动", cls: "novelgraph-tag" });
        }
        const time = [edge.from, edge.to].filter(Boolean).join(" → ");
        if (time) row.createSpan({ text: `（${time}）`, cls: "novelgraph-time" });
        if (edge.note) {
          row.createSpan({ text: ` ${edge.note}`, cls: "novelgraph-note" });
        }
      });
    };

    addGroup("此人指向", outgoing.filter((edge) => !edge.reverse));
    addGroup("他人指向此人", incoming.filter((edge) => !edge.reverse));
    addGroup("自动补全的对向关系", [
      ...outgoing.filter((edge) => edge.reverse),
      ...incoming.filter((edge) => edge.reverse),
    ]);
  }
}
