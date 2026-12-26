import { App, FuzzySuggestModal } from "obsidian";
import type NovelGraphPlugin from "../main";
import { NovelNode, nodeTypeLabel } from "../types";

/** 按名称/别名模糊搜索已有节点，返回选中的节点 id */
export class NodeSuggestModal extends FuzzySuggestModal<NovelNode> {
  private plugin: NovelGraphPlugin;
  private onPick: (node: NovelNode) => void;
  private exclude: Set<string>;

  constructor(
    app: App,
    plugin: NovelGraphPlugin,
    onPick: (node: NovelNode) => void,
    exclude: Iterable<string> = [],
    placeholder = "搜索人物 / 势力 / 地点…"
  ) {
    super(app);
    this.plugin = plugin;
    this.onPick = onPick;
    this.exclude = new Set(exclude);
    this.setPlaceholder(placeholder);
    this.emptyStateText = "没有匹配的节点";
  }

  getItems(): NovelNode[] {
    const data = this.plugin.getGraph();
    return data.nodes
      .filter((node) => !this.exclude.has(node.id))
      .sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  }

  getItemText(item: NovelNode): string {
    const label = nodeTypeLabel(this.plugin.settings.nodeTypes, item.type);
    const alias = item.aliases.length ? `　·　${item.aliases.join("/")}` : "";
    return `${item.name}　(${label})${alias}`;
  }

  onChooseItem(item: NovelNode): void {
    this.onPick(item);
  }
}
