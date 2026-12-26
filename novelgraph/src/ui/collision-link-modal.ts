import { App, Modal, Setting } from "obsidian";
import type NovelGraphPlugin from "../main";
import { visibleRelationTypes } from "../relation-types";

/** FR-19：拖拽两个节点撞到一起后，选择要写哪条关系 */
export class CollisionLinkModal extends Modal {
  constructor(
    app: App,
    private plugin: NovelGraphPlugin,
    private parent: { id: string; name: string },
    private child: { id: string; name: string },
    private onSubmit: (relationType: string) => void
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.createEl("h3", { text: "建立关系" });
    contentEl.createEl("p", {
      text: `${this.child.name} 挂到 ${this.parent.name} 下`,
      cls: "setting-item-description",
    });

    const relations = visibleRelationTypes(this.plugin.settings.relationTypes).filter(
      (def) => def.arrow !== "undirected"
    );
    let selected = relations.some((def) => def.id === "parent_of")
      ? "parent_of"
      : relations[0]?.id ?? "parent_of";

    new Setting(contentEl).setName("关系类型").addDropdown((dropdown) => {
      relations.forEach((def) => dropdown.addOption(def.id, def.label));
      dropdown.setValue(selected).onChange((value) => {
        selected = value;
      });
    });

    const row = contentEl.createDiv({ cls: "modal-button-container" });
    const cancel = row.createEl("button", { text: "取消" });
    cancel.onclick = () => this.close();
    const ok = row.createEl("button", { cls: "mod-cta", text: "写入" });
    ok.onclick = () => {
      const value = selected;
      this.close();
      this.onSubmit(value);
    };
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
