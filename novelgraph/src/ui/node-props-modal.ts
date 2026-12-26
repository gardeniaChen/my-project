import { App, Modal, Notice, Setting } from "obsidian";
import type { NovelNode, NodePropsPatch } from "../types";
import type NovelGraphPlugin from "../main";
import { nodeTypeLabel, visibleNodeTypes } from "../types";

/** FR-12：在面板里直接改节点属性，写回 frontmatter */
export class NodePropsModal extends Modal {
  private name: string;
  private aliases: string;
  private type: string;
  private faction: string;
  private status: string;
  private tags: string;

  constructor(
    app: App,
    private plugin: NovelGraphPlugin,
    private node: NovelNode,
    private onSubmit: (patch: NodePropsPatch) => Promise<void>
  ) {
    super(app);
    this.name = node.name;
    this.aliases = node.aliases.join("、");
    this.type = String(node.type);
    this.faction = node.faction ?? "";
    this.status = node.status ?? "";
    this.tags = node.tags.join("、");
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.createEl("h3", { text: "编辑节点属性" });
    contentEl.createEl("p", {
      text: "这些字段写在这篇笔记的 frontmatter 里。改名不会自动更新别人笔记里的 [[旧名]] 链接。",
      cls: "setting-item-description",
    });

    new Setting(contentEl).setName("名称").addText((text) =>
      text.setValue(this.name).onChange((value) => (this.name = value.trim()))
    );

    new Setting(contentEl)
      .setName("别名")
      .setDesc("用顿号、逗号或分号分隔，写进 aliases")
      .addText((text) =>
        text
          .setPlaceholder("玄德、刘皇叔")
          .setValue(this.aliases)
          .onChange((value) => (this.aliases = value))
      );

    new Setting(contentEl).setName("类型").addDropdown((dropdown) => {
      visibleNodeTypes(this.plugin.settings.nodeTypes).forEach((def) =>
        dropdown.addOption(def.id, def.label)
      );
      dropdown.setValue(this.type).onChange((value) => (this.type = value));
    });

    new Setting(contentEl)
      .setName("所属势力")
      .setDesc("写进 faction，可留空")
      .addText((text) =>
        text.setValue(this.faction).onChange((value) => (this.faction = value.trim()))
      );

    new Setting(contentEl)
      .setName("状态")
      .setDesc("如 存活 / 已故 / 失踪，可留空")
      .addText((text) =>
        text.setValue(this.status).onChange((value) => (this.status = value.trim()))
      );

    new Setting(contentEl)
      .setName("标签")
      .setDesc("用顿号、逗号或分号分隔，写进 tags")
      .addText((text) =>
        text.setValue(this.tags).onChange((value) => (this.tags = value))
      );

    const row = contentEl.createDiv({ cls: "novelgraph-modal-actions" });
    const cancel = row.createEl("button", { text: "取消" });
    cancel.onclick = () => this.close();
    const save = row.createEl("button", { cls: "mod-cta", text: "保存" });
    save.onclick = () => void this.submit(save);
  }

  private splitList(value: string): string[] {
    return value
      .split(/[、,;；\n]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  private async submit(button: HTMLButtonElement): Promise<void> {
    if (!this.name) {
      new Notice("名称不能为空");
      return;
    }
    button.disabled = true;
    try {
      await this.onSubmit({
        name: this.name,
        aliases: this.splitList(this.aliases),
        type: this.type,
        faction: this.faction,
        status: this.status,
        tags: this.splitList(this.tags),
      });
      this.close();
    } catch (err) {
      new Notice(`保存失败：${(err as Error).message}`);
      button.disabled = false;
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
