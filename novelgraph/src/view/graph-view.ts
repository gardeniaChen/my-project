import { ItemView, WorkspaceLeaf, TFile, Notice, setIcon } from "obsidian";

// 注册一次即可，重复注册会被 cytoscape 忽略
try {
  cytoscape.use(fcose);
} catch (error) {
  // 已注册过就忽略
}
import cytoscape, { Core, ElementDefinition } from "cytoscape";
// @ts-ignore 官方未提供类型声明
import fcose from "cytoscape-fcose";
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  Simulation,
  SimulationLinkDatum,
  SimulationNodeDatum,
} from "d3-force";

interface ForceNode extends SimulationNodeDatum {
  id: string;
}

interface ForceLink extends SimulationLinkDatum<ForceNode> {
  id: string;
}
import type NovelGraphPlugin from "../main";
import {
  GraphData,
  NovelNode,
  Relation,
  findNodeType,
  nodeTypeColor,
  nodeTypeLabel,
  VIEW_TYPE_NOVEL_GRAPH,
  visibleNodeTypes,
} from "../types";
import { writeRelations } from "../io/node-writer";
import { pickCollisionTarget } from "../graph/collision";
import { computeTreeLayout } from "../graph/tree-layout";
import { appendRelationsTx, RelationPatch } from "../io/transaction";
import { NodeSuggestModal } from "../ui/node-suggest";
import { CollisionLinkModal } from "../ui/collision-link-modal";
import { NodePropsModal } from "../ui/node-props-modal";
import { NewNodeModal } from "../ui/new-node-modal";
import { writeNodeProps } from "../io/props-writer";
import { RelationEditModal } from "../ui/relation-modal";
import {
  findRelationType,
  relationIcon,
  relationReverse,
  relationLabel,
  RELATION_STYLE_DEFAULT,
  visibleRelationTypes,
} from "../relation-types";

export class NovelGraphView extends ItemView {
  plugin: NovelGraphPlugin;
  private cy: Core | null = null;
  private canvasEl: HTMLElement;
  private detailEl: HTMLElement;
  private statusEl: HTMLElement;
  private resizeObserver: ResizeObserver | null = null;
  private legendEl: HTMLElement;
  private relayoutTimer: number | null = null;
  private activeId: string | null = null;
  /** 批量追加槽位：选中节点 id/名称，null 为未填 */
  private appendSlots: Array<{ id: string; name: string } | null> = [];
  private appendRelationType = "parent_of";
  /** 拖拽碰撞命中的节点 id（FR-19） */
  private collisionHitId: string | null = null;
  private simulation: Simulation<ForceNode, ForceLink> | null = null;

  private filterType = "all";
  private filterRelation = "all";
  private showReverse = false;
  private focusId: string | null = null;
  private lastData: GraphData | null = null;
  private settingsPanelEl: HTMLElement | null = null;
  private settingsOpen = false;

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

    // 节点类型筛选：顺序与内容由类型注册表决定
    const typeSelect = toolbar.createEl("select", { cls: "dropdown" });
    typeSelect.createEl("option", { value: "all", text: "全部类型" });
    visibleNodeTypes(this.plugin.settings.nodeTypes).forEach(({ id: value, label }) => {
      typeSelect.createEl("option", { value, text: label });
    });
    typeSelect.onchange = () => {
      this.filterType = typeSelect.value;
      this.render();
    };

    // 关系类型筛选：隐藏（停用）的关系不出现在下拉里
    const relationSelect = toolbar.createEl("select", { cls: "dropdown" });
    relationSelect.createEl("option", { value: "all", text: "全部关系" });
    visibleRelationTypes(this.plugin.settings.relationTypes).forEach((def) => {
      relationSelect.createEl("option", { value: def.id, text: `${def.label}（${def.id}）` });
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

    const addBtn = toolbar.createEl("button", { text: "＋ 新节点" });
    addBtn.setAttribute("title", "新建一篇 md 作为节点；也可以长按画布空白处，直接落在那儿");
    addBtn.onclick = () => this.openNewNode();

    const refreshBtn = toolbar.createEl("button", { text: "刷新" });
    refreshBtn.onclick = () => this.refresh();

    // 视图内设置：不跳设置页，右上角就地改显示项、类型配色与显隐、布局
    const settingsBtn = toolbar.createEl("button", {
      cls: "novelgraph-icon-btn",
      attr: { "aria-label": "图谱设置" },
    });
    setIcon(settingsBtn, "sliders-horizontal");
    settingsBtn.onclick = () => this.toggleSettingsPanel();

    this.buildSettingsPanel(root);

    const body = root.createDiv({ cls: "novelgraph-body" });
    this.canvasEl = body.createDiv({ cls: "novelgraph-canvas" });
    this.detailEl = body.createDiv({ cls: "novelgraph-detail" });
    this.detailEl.createEl("p", {
      text: "点击节点查看人物关系。",
      cls: "novelgraph-hint",
    });

    this.legendEl = body.createDiv({ cls: "novelgraph-legend" });

    this.statusEl = root.createDiv({ cls: "novelgraph-status" });

    this.watchWidth(root);

    await this.refresh();
  }

  /** 分屏或竖屏时给视图加 is-narrow，详情面板改为悬浮卡片 */
  private watchWidth(root: HTMLElement): void {
    const apply = () => {
      const narrow = root.clientWidth > 0 && root.clientWidth < 720;
      root.toggleClass("is-narrow", narrow);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(root);
    this.resizeObserver = observer;
  }

  async onClose(): Promise<void> {
    if (this.relayoutTimer) window.clearTimeout(this.relayoutTimer);
    this.relayoutTimer = null;
    this.simulation?.stop();
    this.simulation = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.cy?.destroy();
    this.cy = null;
  }

  /** 重新计算数据并渲染 */
  async refresh(): Promise<void> {
    this.lastData = this.plugin.getGraph();
    this.render();
  }

  /** 从 Obsidian 主题里取实际颜色，Cytoscape 不支持 CSS 变量，只能读出来传进去 */
  private themeColors() {
    const styles = getComputedStyle(document.body);
    const pick = (name: string, fallback: string) =>
      (styles.getPropertyValue(name) || "").trim() || fallback;
    return {
      text: pick("--text-normal", "#dcddde"),
      muted: pick("--text-muted", "#9aa0a6"),
      faint: pick("--text-faint", "#7a7a7a"),
      bg: pick("--background-primary", "#1e1e1e"),
      accent: pick("--interactive-accent", "#7f6bd9"),
    };
  }

  /** 打开插件设置页（App 类型未暴露 setting，运行时存在） */
  openPluginSettings(): void {
    const appWithSetting = this.app as unknown as {
      setting: { open(): void; openTabById(id: string): void };
    };
    appWithSetting.setting.open();
    appWithSetting.setting.openTabById(this.plugin.manifest.id);
  }

  /** 空壳浮层，内容在展开时重建，保证与当前配置同步 */
  private buildSettingsPanel(parent: HTMLElement): void {
    this.settingsPanelEl = parent.createDiv({ cls: "novelgraph-settings" });
  }

  private toggleSettingsPanel(): void {
    if (!this.settingsPanelEl) return;
    this.settingsOpen = !this.settingsOpen;
    this.settingsPanelEl.toggleClass("is-open", this.settingsOpen);
    if (this.settingsOpen) this.rebuildSettingsPanel();
  }

  /** 就地设置面板：显示项、节点/关系配色与显隐、布局 */
  private rebuildSettingsPanel(): void {
    const panel = this.settingsPanelEl;
    if (!panel) return;
    panel.empty();

    const s = this.plugin.settings;

    const head = panel.createDiv({ cls: "novelgraph-settings-head" });
    head.createSpan({ text: "图谱设置" });
    const closeBtn = head.createEl("button", {
      cls: "novelgraph-icon-btn",
      attr: { "aria-label": "关闭" },
    });
    setIcon(closeBtn, "x");
    closeBtn.onclick = () => this.toggleSettingsPanel();

    const group = (title: string): HTMLElement => {
      const wrap = panel.createDiv({ cls: "novelgraph-settings-group" });
      wrap.createDiv({ cls: "novelgraph-settings-title", text: title });
      return wrap;
    };
    const rowOf = (parent: HTMLElement): HTMLElement =>
      parent.createDiv({ cls: "novelgraph-settings-row" });
    const addCheck = (
      parent: HTMLElement,
      label: string,
      value: boolean,
      onChange: (next: boolean) => void | Promise<void>
    ): void => {
      const row = rowOf(parent);
      row.createSpan({ cls: "novelgraph-settings-label", text: label });
      const box = row.createEl("input", { type: "checkbox" });
      box.checked = value;
      box.onchange = () => void onChange(box.checked);
    };
    const addEye = (
      parent: HTMLElement,
      hidden: boolean,
      tip: string,
      onClick: () => void | Promise<void>
    ): void => {
      const eye = parent.createEl("button", { cls: "novelgraph-icon-btn", attr: { "aria-label": tip } });
      setIcon(eye, hidden ? "eye-off" : "eye");
      eye.onclick = () => void onClick();
    };

    // 显示
    const display = group("显示");
    addCheck(display, "显示别名", s.showAlias, async (v) => {
      s.showAlias = v;
      await this.plugin.saveSettings();
      this.render();
    });
    addCheck(display, "显示孤立节点", s.showIsolated, async (v) => {
      s.showIsolated = v;
      await this.plugin.saveSettings();
      this.render();
    });
    addCheck(display, "显示自动反向边", this.showReverse, (v) => {
      this.showReverse = v;
      this.render();
    });

    {
      const row = rowOf(display);
      row.createSpan({ cls: "novelgraph-settings-label", text: "边标签" });
      const sel = row.createEl("select");
      [
        ["label", "类型名"],
        ["icon", "图标"],
        ["none", "隐藏"],
      ].forEach(([value, text]) => sel.createEl("option", { value, text }));
      sel.value = s.relationLabelMode;
      sel.onchange = async () => {
        s.relationLabelMode = sel.value as typeof s.relationLabelMode;
        await this.plugin.saveSettings();
        this.render();
      };
    }

    addCheck(display, "正文链接进图", s.includeBodyLinks, async (v) => {
      s.includeBodyLinks = v;
      await this.plugin.saveSettings();
      await this.refresh();
    });

    addCheck(display, "线宽跟随关系权重", s.edgeWidthByWeight, async (v) => {
      s.edgeWidthByWeight = v;
      await this.plugin.saveSettings();
      this.render();
    });

    // 节点类型
    const types = group("节点类型");
    s.nodeTypes.forEach((type) => {
      const row = rowOf(types);
      const color = row.createEl("input", { type: "color", cls: "novelgraph-settings-color" });
      color.value = type.color;
      color.onchange = async () => {
        type.color = color.value;
        await this.plugin.saveSettings();
        this.render();
      };
      row.createSpan({ cls: "novelgraph-settings-label", text: type.label });
      addEye(row, type.hidden === true, type.hidden ? "显示该类" : "隐藏该类", async () => {
        type.hidden = !type.hidden;
        await this.plugin.saveSettings();
        this.rebuildSettingsPanel();
        this.render();
      });
    });

    // 关系类型
    const rels = group("关系类型");
    s.relationTypes.forEach((rel) => {
      const row = rowOf(rels);
      const color = row.createEl("input", { type: "color", cls: "novelgraph-settings-color" });
      color.value = rel.color;
      color.onchange = async () => {
        rel.color = color.value;
        await this.plugin.saveSettings();
        this.render();
      };
      row.createSpan({ cls: "novelgraph-settings-label", text: rel.label });
      addEye(row, rel.hidden === true, rel.hidden ? "启用该关系" : "停用该关系", async () => {
        rel.hidden = !rel.hidden;
        await this.plugin.saveSettings();
        this.rebuildSettingsPanel();
        this.render();
      });
    });

    // 布局
    const layoutGroup = group("布局");
    {
      const row = rowOf(layoutGroup);
      row.createSpan({ cls: "novelgraph-settings-label", text: "默认布局" });
      const sel = row.createEl("select");
      [
        ["force", "物理仿真（可拖拽，推荐）"],
        ["fcose", "力导向（一次性）"],
        ["cose", "力导向（经典）"],
        ["concentric", "同心圆"],
        ["breadthfirst", "层级"],
        ["grid", "网格"],
      ].forEach(([value, text]) => sel.createEl("option", { value, text }));
      sel.value = s.defaultLayout;
      sel.onchange = async () => {
        s.defaultLayout = sel.value as typeof s.defaultLayout;
        await this.plugin.saveSettings();
        this.relayout();
      };
    }

    // 力度：与 Obsidian 核心图谱同名同口径
    const forceGroup = group("力度");
    const f = s.force;
    const addSlider = (
      label: string,
      min: number,
      max: number,
      step: number,
      value: number,
      digits: number,
      apply: (next: number) => void | Promise<void>
    ): void => {
      const row = rowOf(forceGroup);
      row.addClass("novelgraph-slider-row");
      const head = row.createDiv({ cls: "novelgraph-slider-head" });
      head.createSpan({ cls: "novelgraph-settings-label", text: label });
      const out = head.createSpan({
        cls: "novelgraph-slider-value",
        text: value.toFixed(digits),
      });
      const input = row.createEl("input", { type: "range", cls: "novelgraph-slider" });
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(value);
      input.oninput = () => {
        out.setText(Number(input.value).toFixed(digits));
      };
      input.onchange = () => {
        void apply(Number(input.value));
      };
    };

    addSlider("图谱向心力", 0, 1, 0.01, f.gravity, 2, async (v) => {
      f.gravity = v;
      await this.plugin.saveSettings();
      this.queueRelayout();
    });
    addSlider("节点间的排斥力", 1, 5, 0.1, f.repulsion, 1, async (v) => {
      f.repulsion = v;
      await this.plugin.saveSettings();
      this.queueRelayout();
    });
    addSlider("相连节点间的吸引力", 1, 5, 0.1, f.attraction, 1, async (v) => {
      f.attraction = v;
      await this.plugin.saveSettings();
      this.queueRelayout();
    });
    addSlider("连线长度", 60, 400, 10, f.edgeLength, 0, async (v) => {
      f.edgeLength = v;
      await this.plugin.saveSettings();
      this.queueRelayout();
    });

    addCheck(forceGroup, "动效（布局过渡 / 镜头动画）", f.animate, async (v) => {
      f.animate = v;
      await this.plugin.saveSettings();
      this.render();
    });

    // 底部
    const foot = panel.createDiv({ cls: "novelgraph-settings-foot" });
    const full = foot.createEl("button", { text: "完整设置" });
    full.onclick = () => this.openPluginSettings();
    const reset = foot.createEl("button", { text: "清空位置" });
    reset.onclick = async () => {
      this.plugin.layout = {};
      await this.plugin.saveLayout();
      this.render();
    };
  }

  private render(): void {
    const data = this.lastData;
    if (!data) return;

    this.simulation?.stop();
    this.simulation = null;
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

    if (visibleNodes.length === 0) {
      this.canvasEl.empty();
      const tip = this.canvasEl.createDiv({ cls: "novelgraph-empty" });
      tip.createEl("strong", { text: "这个范围里没有节点" });
      tip.createEl("p", {
        text:
          "图谱只把写了 frontmatter.type 的笔记当作节点。先选一个图谱根目录（或留空扫全库），再点刷新。",
      });
      const newBtn = tip.createEl("button", { text: "＋ 新建第一个节点" });
      newBtn.onclick = () => this.openNewNode();
      const openBtn = tip.createEl("button", { text: "去设置扫描范围" });
      openBtn.onclick = () => this.openPluginSettings();
      this.statusEl.setText("");
      this.detailEl.empty();
      this.detailEl.createEl("p", { text: "点击节点查看人物关系。", cls: "novelgraph-hint" });
      return;
    }

    // 度数 → 尺寸：关系越多节点越大（核心图谱的观感）
    const degreeOf = new Map<string, number>();
    visibleNodes.forEach((node) => degreeOf.set(node.id, 0));
    edges.forEach((edge) => {
      if (degreeOf.has(edge.source)) degreeOf.set(edge.source, (degreeOf.get(edge.source) ?? 0) + 1);
      if (degreeOf.has(edge.target)) degreeOf.set(edge.target, (degreeOf.get(edge.target) ?? 0) + 1);
    });
    const sizeOf = (id: string): number => {
      const degree = degreeOf.get(id) ?? 0;
      return Math.round(22 + Math.min(degree, 12) * 1.9);
    };

    const elements: ElementDefinition[] = [];
    const seeded = this.plugin.settings.defaultLayout === "force";
    const seedRadius = Math.max(140, Math.sqrt(visibleNodes.length) * 72);
    visibleNodes.forEach((node, index) => {
      const saved = this.plugin.layout[node.id];
      const size = sizeOf(node.id);
      const def = findNodeType(this.plugin.settings.nodeTypes, node.type);
      const ratio = def && def.shape !== "ellipse" ? 0.8 : 1;
      elements.push({
        data: {
          id: node.id,
          label: node.name,
          type: node.type,
          color: nodeTypeColor(this.plugin.settings.nodeTypes, node.type),
          status: node.status ?? "",
          sizeW: size,
          sizeH: Math.round(size * ratio),
          degree: degreeOf.get(node.id) ?? 0,
          weight: def?.weight ?? 1,
        },
        position: saved
          ? { x: saved.x, y: saved.y }
          : seeded
          ? {
              x: Math.cos((index / Math.max(visibleNodes.length, 1)) * Math.PI * 2) * seedRadius,
              y: Math.sin((index / Math.max(visibleNodes.length, 1)) * Math.PI * 2) * seedRadius,
            }
          : undefined,
      });
    });

    edges.forEach((edge) => {
      const def = findRelationType(this.plugin.settings.relationTypes, edge.type);
      // 停用的关系类型不画线（校验仍然生效）
      if (def?.hidden) return;

      const arrow = def?.arrow ?? RELATION_STYLE_DEFAULT.arrow;
      const labelMode = this.plugin.settings.relationLabelMode;
      const label =
        labelMode === "none"
          ? ""
          : labelMode === "icon"
          ? relationIcon(arrow)
          : relationLabel(this.plugin.settings.relationTypes, edge.type);

      // 线宽：关系权重映射到 1.2~3.0px，关闭映射时统一 1.6px
      const weight = edge.weight ?? 1;
      const lineWidth = this.plugin.settings.edgeWidthByWeight
        ? 1.2 + (Math.min(Math.max(weight, 1), 5) - 1) * 0.45
        : 1.6;

      elements.push({
        data: {
          id: `e:${edge.id}`,
          source: edge.source,
          target: edge.target,
          label,
          color: def?.color ?? RELATION_STYLE_DEFAULT.color,
          lineStyle: def?.lineStyle ?? "solid",
          targetArrow: arrow === "undirected" ? "none" : "triangle",
          sourceArrow: arrow === "both" ? "triangle" : "none",
          lineWidth,
          reverse: edge.reverse ? "yes" : "no",
          time: [edge.from, edge.to].filter(Boolean).join(" → "),
        },
      });
    });

    const theme = this.themeColors();

    this.cy = cytoscape({
      container: this.canvasEl,
      elements,
      wheelSensitivity: 0.2,
      minZoom: 0.12,
      maxZoom: 3,
      motionBlur: false,
      pixelRatio: "auto",
      style: [
        {
          selector: "node",
          style: {
            "background-color": "data(color)",
            label: "data(label)",
            color: theme.text,
            "font-size": 12,
            "font-weight": 500,
            "text-valign": "bottom",
            "text-halign": "center",
            "text-margin-y": 6,
            "text-wrap": "wrap",
            "text-max-width": 108,
            "text-outline-color": theme.bg,
            "text-outline-width": 3,
            "text-outline-opacity": 0.9,
            width: "data(sizeW)",
            height: "data(sizeH)",
            "border-width": 2,
            "border-color": theme.bg,
            "shadow-blur": 14,
            "shadow-opacity": 0.22,
            "shadow-offset-y": 2,
            "shadow-color": "#000000",
            "transition-property": "border-width, width, height, opacity",
            "transition-duration": 120,
          },
        },
        {
          selector: "node:selected",
          style: {
            "border-width": 3,
            "border-color": theme.accent,
            "shadow-opacity": 0.35,
            "shadow-blur": 20,
          },
        },
        {
          selector: "node.label-hidden",
          style: { "text-opacity": 0 },
        },
        {
          selector: "edge.label-hidden",
          style: { "text-opacity": 0, "text-background-opacity": 0 },
        },
        {
          selector: "node.dimmed",
          style: { opacity: 0.28 },
        },
        {
          selector: "node.hovered",
          style: { "border-width": 3, "border-color": theme.accent, "z-index": 6 },
        },
        {
          selector: "edge.hovered",
          style: { opacity: 1, width: "data(lineWidth)", "z-index": 4 },
        },
        {
          selector: "node.highlighted",
          style: { "border-width": 3, "border-color": theme.accent },
        },
        // 非圆形类型按注册表配置渲染形状，内置与自定义类型走同一套规则
        ...visibleNodeTypes(this.plugin.settings.nodeTypes)
          .filter((t) => t.shape !== "ellipse")
          .map((t) => ({
            selector: `node[type = '${t.id}']`,
            style: { shape: t.shape },
          })),
        {
          selector: "edge",
          style: {
            width: "data(lineWidth)",
            "line-color": "data(color)",
            "line-style": "data(lineStyle)",
            "target-arrow-color": "data(color)",
            "source-arrow-color": "data(color)",
            "target-arrow-shape": "data(targetArrow)",
            "source-arrow-shape": "data(sourceArrow)",
            "curve-style": "bezier",
            "control-point-step-size": 40,
            "arrow-scale": 0.85,
            opacity: 0.95,
            label: "data(label)",
            "font-size": 9,
            color: theme.muted,
            "text-outline-color": theme.bg,
            "text-outline-width": 3,
            "text-rotation": "autorotate",
            "text-background-color": theme.bg,
            "text-background-opacity": 0.85,
            "text-background-padding": 2,
            "text-background-shape": "roundrectangle",
          },
        },
        {
          selector: "edge[reverse = 'yes']",
          style: { opacity: 0.4, "line-style": "dashed" },
        },
        {
          selector: "edge.dimmed",
          style: { opacity: 0.12 },
        },
        {
          selector: "edge.highlighted",
          style: { opacity: 1, "z-index": 3 },
        },
      ] as any,
      layout: this.buildLayoutOption(visibleNodes),
    });

    this.bindEvents();

    if (this.plugin.settings.defaultLayout === "force") {
      this.startSimulation();
    }

    this.renderLegend(visibleNodes);

    const stats = `${visibleNodes.length} 个节点 · ${edges.length} 条关系`;
    const issueText =
      data.issues.length > 0 ? ` · ${data.issues.length} 条校验提示` : "";
    this.statusEl.setText(stats + issueText);
  }

  private buildLayoutOption(nodes: NovelNode[], ignorePreset = false) {
    const allSaved =
      nodes.length > 0 && nodes.every((node) => !!this.plugin.layout[node.id]);
    if (!ignorePreset && allSaved && this.plugin.settings.persistLayout) {
      return { name: "preset", fit: true, padding: 36 } as cytoscape.LayoutOptions;
    }

    const force = this.plugin.settings.force;
    // 物理仿真模式：Cytoscape 不做布局，位置交给 d3-force 持续计算
    if (this.plugin.settings.defaultLayout === "force") {
      return { name: "preset", fit: false } as cytoscape.LayoutOptions;
    }
    const animate = force.animate;
    const motion = animate
      ? { animate: true, animationDuration: 420, animationEasing: "ease-out-cubic" }
      : { animate: false };
    const name = this.plugin.settings.defaultLayout;

    if (name === "concentric") {
      return {
        name: "concentric",
        fit: true,
        padding: 36,
        minNodeSpacing: Math.round(18 + force.edgeLength / 5),
        avoidOverlap: true,
        equidistant: false,
        startAngle: (3 / 2) * Math.PI,
        clockwise: true,
        concentric: (node: any) => node.degree(false) + 0.1,
        levelWidth: (nodesInLevel: any) =>
          Math.max(1, Math.round(Math.sqrt(nodesInLevel.length) / 2)),
        ...motion,
      } as unknown as cytoscape.LayoutOptions;
    }

    if (name === "fcose") {
      return {
        name: "fcose",
        quality: "default",
        fit: true,
        padding: 40,
        randomize: false,
        // 与「力度」同口径
        nodeRepulsion: 3500 + (Math.min(Math.max(force.repulsion, 1), 5) - 1) * 1800,
        idealEdgeLength: force.edgeLength,
        edgeElasticity: 0.15 + (Math.min(Math.max(force.attraction, 1), 5) - 1) * 0.22,
        gravity: Math.min(Math.max(force.gravity, 0), 1) * 0.6,
        gravityRange: 3.8,
        nodeSeparation: 60,
        numIter: 2500,
        tile: true,
        packComponents: true,
        samplingType: true,
        nodeDimensionsIncludeLabels: true,
        uniformNodeDimensions: false,
        ...motion,
      } as unknown as cytoscape.LayoutOptions;
    }

    return {
      name,
      fit: true,
      padding: 36,
      idealEdgeLength: force.edgeLength,
      nodeRepulsion: 4000 + (Math.min(Math.max(force.repulsion, 1), 5) - 1) * 4000,
      gravity: Math.min(Math.max(force.gravity, 0), 1),
      edgeElasticity: 0.1 + (Math.min(Math.max(force.attraction, 1), 5) - 1) * 0.2,
      numIter: 1000,
      ...motion,
    } as cytoscape.LayoutOptions;
  }

  /**
   * 实时力导向：d3-force 持续跑物理，Cytoscape 只负责画。
   * 这样拖一个节点时其余节点会被弹簧牵着走、松手有回弹，和核心图谱手感一致。
   */
  private startSimulation(): void {
    const cy = this.cy;
    if (!cy) return;

    const force = this.plugin.settings.force;
    const nodes: ForceNode[] = [];
    cy.nodes().forEach((node) => {
      const position = node.position();
      nodes.push({ id: node.id(), x: position.x, y: position.y });
    });
    const links: ForceLink[] = [];
    cy.edges().forEach((edge) => {
      links.push({
        id: edge.id(),
        source: edge.data("source"),
        target: edge.data("target"),
      });
    });

    const clamp = (value: number, min: number, max: number) =>
      Math.min(Math.max(value, min), max);

    // FR-18：权重不是视觉属性，而是中心引力场强度
    const weightOf = (id: string): number => {
      const el = cy.getElementById(id);
      const raw = Number(el.data("weight") ?? 1);
      return Math.min(Math.max(raw, 1), 5);
    };
    const gravityBase = clamp(force.gravity, 0, 1) * 0.12;
    const chargeBase = 220 + (clamp(force.repulsion, 1, 5) - 1) * 520;

    const simulation = forceSimulation<ForceNode>(nodes)
      .force(
        "link",
        forceLink<ForceNode, ForceLink>(links)
          .id((node) => node.id)
          // 边长固定，不随权重变
          .distance(clamp(force.edgeLength, 60, 400))
          .strength(0.08 + (clamp(force.attraction, 1, 5) - 1) * 0.2)
      )
      .force(
        "charge",
        forceManyBody<ForceNode>().strength(
          // 权重越高越"重"，排斥更强，自然占住中心
          (node) => -chargeBase * (1 + (weightOf(node.id ?? "") - 1) * 0.28)
        )
      )
      .force("center", forceCenter(0, 0).strength(0.06))
      .force(
        "x",
        forceX<ForceNode>(0).strength(
          (node) => gravityBase + (weightOf(node.id ?? "") - 1) * 0.035
        )
      )
      .force(
        "y",
        forceY<ForceNode>(0).strength(
          (node) => gravityBase + (weightOf(node.id ?? "") - 1) * 0.035
        )
      )
      .force(
        "collide",
        forceCollide<ForceNode>().radius((node) => {
          const el = cy.getElementById(node.id);
          const size = Number(el.data("sizeW") ?? 30);
          return size / 2 + 6;
        })
      )
      .velocityDecay(0.34)
      .alphaDecay(0.028);

    // 被拖拽固定的节点（fx/fy 有值）不受物理摆布
    simulation.on("tick", () => {
      cy.batch(() => {
        nodes.forEach((node) => {
          if (node.fx != null || node.fy != null) return;
          const el = cy.getElementById(node.id);
          if (!el.empty()) el.position({ x: node.x ?? 0, y: node.y ?? 0 });
        });
      });
    });

    this.simulation = simulation;
    simulation.alpha(1).restart();

    if (!force.animate) {
      // 关掉动效：算完直接定住，不持续 tick
      simulation.tick(320);
      simulation.stop();
      cy.batch(() => {
        nodes.forEach((node) => {
          const el = cy.getElementById(node.id);
          if (!el.empty()) el.position({ x: node.x ?? 0, y: node.y ?? 0 });
        });
      });
      cy.fit(undefined, 56);
    }

    // 跑热之后自动适配一次视口
    window.setTimeout(() => {
      if (this.cy && this.simulation === simulation) this.cy.fit(undefined, 56);
    }, 520);
  }

  /** 拖滑块时防抖，松手 320ms 后再重排，避免每帧重算 */
  private queueRelayout(): void {
    if (this.relayoutTimer) window.clearTimeout(this.relayoutTimer);
    this.relayoutTimer = window.setTimeout(() => {
      this.relayoutTimer = null;
      this.relayout();
    }, 320);
  }

  /** 力度调整后平滑重排（忽略已保存的拖动位置） */
  private relayout(): void {
    if (!this.cy) return;
    if (this.plugin.settings.defaultLayout === "force") {
      this.startSimulation();
      return;
    }
    const nodes = this.lastData?.nodes ?? [];
    const opt = this.buildLayoutOption(nodes, true);
    this.cy.layout(opt).run();
  }

  /** 左下角图例：类型色点 + 数量，点一下只看这一类 */
  private renderLegend(nodes: NovelNode[]): void {
    const el = this.legendEl;
    if (!el) return;
    el.empty();
    if (!nodes.length) return;

    const counts = new Map<string, number>();
    nodes.forEach((node) => counts.set(node.type, (counts.get(node.type) ?? 0) + 1));

    const head = el.createDiv({ cls: "novelgraph-legend-head" });
    head.createSpan({ text: "类型" });
    const toggle = head.createEl("button", { cls: "novelgraph-icon-btn", attr: { "aria-label": "折叠图例" } });
    setIcon(toggle, "minus");
    toggle.onclick = () => el.toggleClass("is-collapsed", !el.hasClass("is-collapsed"));

    counts.forEach((count, type) => {
      const def = findNodeType(this.plugin.settings.nodeTypes, type);
      const row = el.createDiv({ cls: "novelgraph-legend-row" });
      if (this.filterType === type) row.addClass("is-active");
      const dot = row.createSpan({ cls: "novelgraph-legend-dot" });
      dot.style.background = def?.color ?? "#8a8a8a";
      row.createSpan({ text: def?.label ?? type, cls: "novelgraph-legend-label" });
      row.createSpan({ text: String(count), cls: "novelgraph-legend-count" });
      row.onclick = () => {
        this.filterType = this.filterType === type ? "all" : type;
        const select = this.contentEl.querySelector<HTMLSelectElement>(
          ".novelgraph-toolbar select"
        );
        if (select) select.value = this.filterType;
        this.render();
      };
    });
  }

  /** 选中节点时把邻居提亮、其余淡化，避免满屏线条糊成一片 */
  private focusNeighbors(id: string): void {
    const cy = this.cy;
    if (!cy) return;
    const node = cy.getElementById(id);
    if (!node || node.empty()) return;
    const keep = new Set<string>([id]);
    node.connectedEdges().forEach((edge) => {
      const other = edge.source().id() === id ? edge.target() : edge.source();
      keep.add(other.id());
    });

    cy.batch(() => {
      cy.nodes().forEach((item) => {
        item.toggleClass("dimmed", !keep.has(item.id()));
      });
      cy.edges().forEach((item) => {
        const active = item.source().id() === id || item.target().id() === id;
        item.toggleClass("highlighted", active);
        item.toggleClass("dimmed", !active);
      });
    });
  }

  private clearFocusHighlight(): void {
    this.cy?.batch(() => {
      this.cy?.nodes().removeClass("dimmed");
      this.cy?.edges().removeClass("dimmed").removeClass("highlighted");
    });
  }

  /** 拖拽时高亮最近的可连节点 */
  private updateCollisionHint(draggedId: string): void {
    const cy = this.cy;
    if (!cy) return;
    if (!this.plugin.settings.collisionLink) {
      this.clearCollisionHint();
      return;
    }

    const source = cy.getElementById(draggedId);
    if (source.empty()) return;
    const position = source.position();
    const radius = Number(source.data("sizeW") ?? 30) / 2;

    const linked = new Set<string>([draggedId]);
    source.connectedEdges().forEach((edge) => {
      linked.add(edge.source().id() === draggedId ? edge.target().id() : edge.source().id());
    });

    const others: Array<{ id: string; x: number; y: number; radius: number }> = [];
    cy.nodes().forEach((node) => {
      if (node.id() === draggedId) return;
      const pos = node.position();
      others.push({
        id: node.id(),
        x: pos.x,
        y: pos.y,
        radius: Number(node.data("sizeW") ?? 30) / 2,
      });
    });

    const hit = pickCollisionTarget({ id: draggedId, x: position.x, y: position.y, radius }, others, linked);
    const next = hit?.id ?? null;
    if (next === this.collisionHitId) return;
    this.clearCollisionHint();
    if (next) {
      this.collisionHitId = next;
      cy.getElementById(next).addClass("drop-target");
    }
  }

  private clearCollisionHint(): void {
    if (this.collisionHitId && this.cy) {
      this.cy.getElementById(this.collisionHitId).removeClass("drop-target");
    }
    this.collisionHitId = null;
  }

  private bindEvents(): void {
    if (!this.cy) return;
    const cy = this.cy;

    // 拖拽：固定被拖节点，其余节点被弹簧牵着走；松手释放产生回弹
    const forceNodeOf = (id: string): ForceNode | undefined =>
      this.simulation?.nodes().find((node) => node.id === id);

    cy.on("grab", "node", (evt) => {
      if (!this.simulation) return;
      const position = evt.target.position();
      const node = forceNodeOf(evt.target.id());
      if (node) {
        node.fx = position.x;
        node.fy = position.y;
      }
      this.simulation.alphaTarget(0.32).restart();
    });

    cy.on("drag", "node", (evt) => {
      if (!this.simulation) return;
      const position = evt.target.position();
      const node = forceNodeOf(evt.target.id());
      if (node) {
        node.fx = position.x;
        node.fy = position.y;
      }
      this.updateCollisionHint(evt.target.id());
    });

    cy.on("free", "node", (evt) => {
      if (!this.simulation) return;
      const node = forceNodeOf(evt.target.id());
      if (node) {
        node.fx = null;
        node.fy = null;
      }
      this.simulation.alphaTarget(0);

      const hitId = this.collisionHitId;
      this.clearCollisionHint();
      if (!hitId) return;
      const selfNode = this.lastData?.nodes.find((item) => item.id === evt.target.id());
      const otherNode = this.lastData?.nodes.find((item) => item.id === hitId);
      if (!selfNode || !otherNode) return;
      new CollisionLinkModal(
        this.app,
        this.plugin,
        { id: selfNode.id, name: selfNode.name },
        { id: otherNode.id, name: otherNode.name },
        (relationType) => void this.writeAppend(selfNode, [{ id: otherNode.id, name: otherNode.name }], relationType)
      ).open();
    });

    // 长按（移动端为主）或双击空白：在按下的位置新建一篇 md
    const openAt = (evt: any) => {
      const position = evt?.position ? { x: evt.position.x, y: evt.position.y } : undefined;
      this.openNewNode(position);
    };
    cy.on("taphold", (evt) => {
      if (evt.target !== cy) return;
      openAt(evt);
    });
    cy.on("dbltap", (evt) => {
      if (evt.target !== cy) return;
      openAt(evt);
    });

    // hover：节点轻微放大、相连边提亮
    // 缩得太小时收起标签，观感接近核心图谱
    const applyZoomLabels = () => {
      const zoom = cy.zoom();
      cy.nodes().toggleClass("label-hidden", zoom < 0.45);
      cy.edges().toggleClass("label-hidden", zoom < 0.85);
    };
    cy.on("zoom", applyZoomLabels);
    applyZoomLabels();

    cy.on("mouseover", "node", (evt) => {
      const node = evt.target;
      this.focusNeighbors(node.id());
      node.connectedEdges().addClass("hovered");
      node.addClass("hovered");
    });
    cy.on("mouseout", "node", (evt) => {
      evt.target.removeClass("hovered");
      evt.target.connectedEdges().removeClass("hovered");
      if (this.activeId) this.focusNeighbors(this.activeId);
      else this.clearFocusHighlight();
    });

    cy.on("tap", "node", (evt) => {
      const id = evt.target.id() as string;
      const node = this.lastData?.nodes.find((item) => item.id === id);
      if (node) this.showDetail(node);
      this.focusNeighbors(id);
    });

    cy.on("tap", (evt) => {
      if (evt.target === cy) {
        this.activeId = null;
        this.clearFocusHighlight();
      }
    });

    // 双击节点：以它为中心
    cy.on("dbltap", "node", (evt) => {
      const node = evt.target;
      const eles = node.closedNeighborhood();
      if (this.plugin.settings.force.animate) {
        cy.animate({ fit: { eles, padding: 80 }, duration: 380, easing: "ease-out-cubic" });
      } else {
        cy.fit(eles, 80);
      }
      const found = this.lastData?.nodes.find((item) => item.id === node.id());
      if (found) this.showDetail(found);
    });

    // 保存节点坐标
    cy.on("dragfree", "node", () => {
      // 物理模式下位置由仿真决定，不写死到记忆里
      if (this.plugin.settings.defaultLayout === "force") return;
      if (!this.plugin.settings.persistLayout) return;
      cy.nodes().forEach((n) => {
        const pos = n.position();
        this.plugin.layout[n.id()] = { x: pos.x, y: pos.y };
      });
      this.plugin.scheduleSaveLayout();
    });
  }

  /** 打开关系编辑器：不传 index 为新增，传则为编辑该条 */
  /** 当前该往哪个目录写新笔记：扫描根 → 当前活动笔记所在目录 → 仓库根 */
  private currentFolder(): string {
    const root = (this.plugin.settings.graphRoot ?? "").trim();
    if (root) return root;
    const active = this.app.workspace.getActiveFile();
    if (active?.parent?.path) return active.parent.path;
    return "";
  }

  /** 新建节点：节点就是一篇 md，type 决定颜色，relations 决定连线 */
  private openNewNode(
    position?: { x: number; y: number },
    parent?: { id: string; name: string }
  ): void {
    new NewNodeModal(this.app, this.plugin, {
      folder: this.currentFolder(),
      position,
      parent,
      openAfterCreate: false,
      onCreated: (id) => {
        const fresh = this.lastData?.nodes.find((item) => item.id === id);
        if (fresh && this.filterType !== "all" && fresh.type !== this.filterType) {
          this.filterType = "all";
          this.render();
          new Notice("新节点类型与当前筛选不同，已切回「全部类型」");
        }
        this.showDetailCurrent(id);
        const el = this.cy?.getElementById(id);
        if (this.cy && el && !el.empty()) {
          this.cy.animate(
            { center: { eles: el }, zoom: Math.max(this.cy.zoom(), 0.8) },
            { duration: 380, easing: "ease-out-cubic" }
          );
        }
      },
    }).open();
  }

  /** FR-22：以该节点为根，把子树铺成层叠结构并记住坐标 */
  private layoutAsTree(rootId: string): void {
    const cy = this.cy;
    const data = this.lastData;
    if (!cy || !data) return;

    const points = computeTreeLayout(rootId, data.edges, {
      levelGap: Math.max(90, Math.round(this.plugin.settings.force.edgeLength * 0.8)),
      siblingGap: Math.max(90, Math.round(this.plugin.settings.force.edgeLength * 0.72)),
    });
    if (points.size < 2) {
      new Notice("这个节点下面还没有子节点，先给它挂几个再展开");
      return;
    }

    cy.batch(() => {
      points.forEach((point, id) => {
        const el = cy.getElementById(id);
        if (el.empty()) return;
        el.position({ x: point.x, y: point.y });
        if (this.plugin.settings.persistLayout) {
          this.plugin.layout[id] = { x: point.x, y: point.y };
        }
      });
    });
    this.plugin.scheduleSaveLayout();

    // 树形是静态视图，先停下物理，否则下一 tick 就把它揉回去
    this.simulation?.stop();
    cy.animate(
      { fit: { eles: cy.elements(), padding: 70 } },
      { duration: 420, easing: "ease-out-cubic" }
    );

    const levels = Math.max(...Array.from(points.values()).map((point) => point.level)) + 1;
    new Notice(`已铺开 ${points.size} 个节点、${levels} 层；拖动任意节点会重新启用物理`);
  }

  /** FR-12：属性编辑，写回 frontmatter */
  private openPropsEditor(node: NovelNode): void {
    new NodePropsModal(this.app, this.plugin, node, async (patch) => {
      const file = this.app.vault.getAbstractFileByPath(node.path);
      if (!(file instanceof TFile)) throw new Error("找不到节点文件");
      await writeNodeProps(this.app, file, patch);
      new Notice("节点属性已保存");
      await this.refresh();
      this.showDetailCurrent(node.id);
    }).open();
  }

  private openRelationEditor(node: NovelNode, index?: number): void {
    const data = this.lastData;
    if (!data) return;
    const initial = index != null ? node.relations[index] : undefined;

    new RelationEditModal(this.app, {
      title: initial ? `编辑关系：${node.name}` : `新增关系：${node.name}`,
      candidates: data.nodes.filter((item) => item.id !== node.id),
      candidateTypes: (item) => nodeTypeLabel(this.plugin.settings.nodeTypes, item.type),
      relationTypes: visibleRelationTypes(this.plugin.settings.relationTypes),
      initial,
      onSubmit: async (rel: Relation) => {
        const next = node.relations.map((item) => ({ ...item }));
        if (index != null) next[index] = rel;
        else next.push(rel);
        await this.applyRelations(node, next, index != null ? "关系已更新" : "关系已添加");
      },
      onDelete:
        index != null
          ? async () => {
              const next = node.relations.filter((_, i) => i !== index);
              await this.applyRelations(node, next, "关系已删除");
            }
          : undefined,
    }).open();
  }

  /** 写回 Markdown 并刷新面板 */
  private async applyRelations(node: NovelNode, next: Relation[], notice: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(node.path);
    if (!(file instanceof TFile)) throw new Error("找不到节点文件");
    await writeRelations(this.app, file, next);
    new Notice(notice);
    await this.refresh();
  }

  /** FR-20：N 个槽位一次把多个节点挂到当前节点下 */
  private renderAppendSlots(el: HTMLElement, node: NovelNode): void {
    const s = this.plugin.settings;
    const count = Math.min(Math.max(Math.round(s.appendSlots || 5), 1), 10);
    if (this.appendSlots.length !== count) {
      const next: Array<{ id: string; name: string } | null> = [];
      for (let i = 0; i < count; i++) next.push(this.appendSlots[i] ?? null);
      this.appendSlots = next;
    }

    const relations = visibleRelationTypes(s.relationTypes).filter(
      (def) => def.arrow !== "undirected"
    );
    if (!relations.some((def) => def.id === this.appendRelationType)) {
      this.appendRelationType = relations[0]?.id ?? "parent_of";
    }

    const box = el.createDiv({ cls: "novelgraph-append" });
    const head = box.createDiv({ cls: "novelgraph-append-head" });
    head.createEl("h4", { text: "批量追加" });
    const select = head.createEl("select", { cls: "novelgraph-append-type" });
    relations.forEach((def) => select.createEl("option", { value: def.id, text: def.label }));
    select.value = this.appendRelationType;
    select.onchange = () => {
      this.appendRelationType = select.value;
    };

    const grid = box.createDiv({ cls: "novelgraph-slots" });
    for (let i = 0; i < count; i += 1) {
      const picked = this.appendSlots[i];
      const slot = grid.createDiv({ cls: picked ? "novelgraph-slot is-filled" : "novelgraph-slot" });
      if (picked) {
        slot.createSpan({ text: picked.name, cls: "novelgraph-slot-name" });
        const remove = slot.createEl("button", {
          cls: "novelgraph-icon-btn",
          attr: { "aria-label": "移出该槽位" },
        });
        setIcon(remove, "x");
        remove.onclick = () => {
          this.appendSlots[i] = null;
          this.showDetail(node);
        };
      } else {
        const pick = slot.createEl("button", { text: "+ 选节点", cls: "novelgraph-slot-btn" });
        pick.onclick = () => {
          const exclude = [node.id, ...this.appendSlots.filter(Boolean).map((item) => item!.id)];
          new NodeSuggestModal(
            this.app,
            this.plugin,
            (pickedNode) => {
              this.appendSlots[i] = { id: pickedNode.id, name: pickedNode.name };
              this.showDetail(node);
            },
            exclude,
            `第 ${i + 1} 个位置：搜索节点`
          ).open();
        };
      }
    }

    const chosen = this.appendSlots.filter(Boolean) as Array<{ id: string; name: string }>;
    const commit = box.createEl("button", {
      cls: "mod-cta novelgraph-append-commit",
      text: chosen.length ? `追加 ${chosen.length} 个节点` : "先选节点",
    });
    commit.disabled = chosen.length === 0;
    commit.onclick = () => void this.runAppend(node, select.value, commit);
  }

  /** 执行批量追加：槽位态 + 按钮态 + 通用写入 */
  private async runAppend(
    node: NovelNode,
    relationType: string,
    button: HTMLButtonElement
  ): Promise<void> {
    const chosen = this.appendSlots.filter(Boolean) as Array<{ id: string; name: string }>;
    if (!chosen.length) return;
    button.disabled = true;
    button.setText("写入中…");
    const done = await this.writeAppend(node, chosen, relationType);
    button.disabled = false;
    button.setText(`追加 ${chosen.length} 个节点`);
    if (done) {
      this.appendSlots = this.appendSlots.map(() => null);
      this.showDetailCurrent(node.id);
    }
  }

  private showDetailCurrent(id: string): void {
    const fresh = this.lastData?.nodes.find((item) => item.id === id);
    if (fresh) this.showDetail(fresh);
  }

  /** 环检测 → 事务写入 → 通知并刷新；返回是否写成功 */
  private async writeAppend(
    node: NovelNode,
    chosen: Array<{ id: string; name: string }>,
    relationType: string
  ): Promise<boolean> {
    if (!chosen.length) return false;

    const selfFile = this.app.vault.getAbstractFileByPath(node.path);
    if (!(selfFile instanceof TFile)) {
      new Notice("找不到当前笔记文件");
      return false;
    }

    // 环检测：被挂的节点若是当前节点的祖先，挂上去就成环
    const parents = new Map<string, string[]>();
    (this.lastData?.edges ?? []).forEach((edge) => {
      if (edge.type !== "child_of") return;
      const list = parents.get(edge.source) ?? [];
      list.push(edge.target);
      parents.set(edge.source, list);
    });
    const ancestors = new Set<string>();
    const stack: string[] = [node.id];
    while (stack.length) {
      const current = stack.pop() as string;
      for (const parent of parents.get(current) ?? []) {
        if (ancestors.has(parent)) continue;
        ancestors.add(parent);
        stack.push(parent);
      }
    }
    const cyclic = chosen.find((item) => ancestors.has(item.id));
    if (cyclic) {
      new Notice(`会成环：${cyclic.name} 是当前节点的祖先，不能挂到它下面`);
      return false;
    }

    const patches: RelationPatch[] = [
      {
        file: selfFile as TFile,
        add: chosen.map((item) => ({ target: `[[${item.name}]]`, type: relationType })),
      },
    ];

    if (this.plugin.settings.bidirectionalAppend) {
      const reverse = relationReverse(this.plugin.settings.relationTypes, relationType);
      if (reverse) {
        for (const item of chosen) {
          const otherFile = this.app.vault.getAbstractFileByPath(`${item.id}.md`);
          if (otherFile instanceof TFile) {
            patches.push({
              file: otherFile,
              add: [{ target: `[[${node.name}]]`, type: reverse }],
            });
          }
        }
      }
    }

    const result = await appendRelationsTx(this.app, patches);

    if (!result.ok) {
      new Notice(
        result.rolledBack.length
          ? `写入失败，已回滚 ${result.rolledBack.length} 个文件：${result.error ?? ""}`
          : `写入失败，未改动任何文件：${result.error ?? ""}`
      );
      return false;
    }

    if (!result.added) {
      new Notice("这些关系已经存在，没有新增");
      return false;
    }

    new Notice(
      `已写入 ${result.added} 条关系、${result.written.length} 个文件` +
        (result.skipped ? `（跳过 ${result.skipped} 条重复）` : "")
    );
    await this.refresh();
    return true;
  }

  private showDetail(node: NovelNode): void {
    const el = this.detailEl;
    el.empty();

    const title = el.createDiv({ cls: "novelgraph-detail-title" });
    title.createSpan({ text: node.name, cls: "novelgraph-detail-name" });
    title.createSpan({
      text:
        nodeTypeLabel(this.plugin.settings.nodeTypes, node.type) +
        (node.inferredType ? " · 按文件夹推断" : ""),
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
    if (node.tags.length) {
      el.createEl("p", { text: `标签：${node.tags.join("、")}`, cls: "novelgraph-meta" });
    }

    const actions = el.createDiv({ cls: "novelgraph-actions" });
    const openBtn = actions.createEl("button", { text: "打开笔记" });
    openBtn.onclick = () => {
      const file = this.app.vault.getAbstractFileByPath(node.path);
      if (file instanceof TFile) {
        this.app.workspace.getLeaf(true).openFile(file);
      }
    };
    const childBtn = actions.createEl("button", { text: "新建子节点" });
    childBtn.onclick = () =>
      this.openNewNode(undefined, { id: node.id, name: node.name });
    const treeBtn = actions.createEl("button", { text: "树形展开" });
    treeBtn.onclick = () => this.layoutAsTree(node.id);
    const propsBtn = actions.createEl("button", { text: "编辑属性" });
    propsBtn.onclick = () => this.openPropsEditor(node);
    const focusBtn = actions.createEl("button", { text: "只看此人" });
    focusBtn.onclick = () => {
      this.focusId = this.focusId === node.id ? null : node.id;
      this.render();
    };
    const addRelBtn = actions.createEl("button", { text: "新增关系" });
    addRelBtn.onclick = () => this.openRelationEditor(node);

    this.renderAppendSlots(el, node);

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
        row.createSpan({
          text: relationLabel(this.plugin.settings.relationTypes, edge.type),
          cls: "novelgraph-relation-type",
        });
        const link = row.createSpan({ text: other?.name ?? otherId, cls: "novelgraph-link" });
        link.onclick = () => {
          if (other) this.showDetail(other);
        };
        if (edge.bodyLink) {
          row.createSpan({ text: "正文", cls: "novelgraph-tag" });
        } else if (edge.reverse) {
          row.createSpan({ text: "自动", cls: "novelgraph-tag" });
        }
        const time = [edge.from, edge.to].filter(Boolean).join(" → ");
        if (time) row.createSpan({ text: `（${time}）`, cls: "novelgraph-time" });
        if (edge.note) {
          row.createSpan({ text: ` ${edge.note}`, cls: "novelgraph-note" });
        }
        // 非自动补全的边都能改：出向改当前文件，入向改对方的文件
        if (!edge.reverse && edge.sourceRelationIndex != null) {
          const index = edge.sourceRelationIndex;
          const owner =
            edge.source === node.id
              ? node
              : data.nodes.find((item) => item.id === edge.source);
          if (owner) {
            const editBtn = row.createEl("button", {
              cls: "novelgraph-icon-btn",
              attr: {
                "aria-label":
                  edge.source === node.id ? "编辑这条关系" : `编辑 ${owner.name} 笔记里的这条关系`,
              },
            });
            setIcon(editBtn, "pencil");
            editBtn.onclick = (evt) => {
              evt.stopPropagation();
              this.openRelationEditor(owner, index);
            };
          }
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
