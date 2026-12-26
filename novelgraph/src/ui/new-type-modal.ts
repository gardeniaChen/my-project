import { App, Modal, Notice, Setting } from "obsidian";
import type NovelGraphPlugin from "../main";
import {
  NODE_SHAPE_LABEL,
  NODE_SHAPES,
  NodeShape,
  NodeTypeDef,
} from "../types";

/**
 * 新增自定义节点类型。
 * id 一经创建即写入 Frontmatter，后续不可修改，因此在这里做严格校验。
 */
export class NewTypeModal extends Modal {
  plugin: NovelGraphPlugin;
  onDone: () => void;

  private id = "";
  private label = "";
  private dir = "";
  private color = "#8a8a8a";
  private shape: NodeShape = "ellipse";

  constructor(app: App, plugin: NovelGraphPlugin, onDone: () => void) {
    super(app);
    this.plugin = plugin;
    this.onDone = onDone;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "新增节点类型" });
    contentEl.createEl("p", {
      text: "type 值会写进 Frontmatter，创建后不可修改，只能用英文字母、数字与下划线。",
      cls: "setting-item-description",
    });

    new Setting(contentEl)
      .setName("type 值")
      .setDesc("写进笔记 Frontmatter 的 type 字段，例如 artifact")
      .addText((text) => {
        text.setPlaceholder("artifact");
        text.inputEl.focus();
        text.onChange((value) => (this.id = value.trim()));
      });

    new Setting(contentEl)
      .setName("显示名")
      .setDesc("图谱与筛选栏上看到的名称")
      .addText((text) =>
        text.setPlaceholder("例如 道具").onChange((value) => (this.label = value.trim()))
      );

    new Setting(contentEl)
      .setName("目录")
      .setDesc("该类笔记所在目录，留空表示暂不扫描")
      .addText((text) =>
        text
          .setPlaceholder("例如 小说/道具")
          .onChange((value) => (this.dir = value.trim().replace(/^\/+|\/+$/g, "")))
      );

    new Setting(contentEl)
      .setName("颜色")
      .addColorPicker((picker) =>
        picker.setValue(this.color).onChange((value) => (this.color = value))
      );

    new Setting(contentEl)
      .setName("形状")
      .addDropdown((dropdown) => {
        NODE_SHAPES.forEach((shape) => dropdown.addOption(shape, NODE_SHAPE_LABEL[shape]));
        dropdown.setValue(this.shape).onChange((value) => (this.shape = value as NodeShape));
      });

    new Setting(contentEl).addButton((button) =>
      button
        .setButtonText("创建")
        .setCta()
        .onClick(() => this.submit())
    );
  }

  private async submit(): Promise<void> {
    const id = this.id.trim();
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(id)) {
      new Notice("type 值只能包含英文字母、数字与下划线，且以字母开头");
      return;
    }
    if (this.plugin.settings.nodeTypes.some((t) => t.id === id)) {
      new Notice(`类型已存在：${id}`);
      return;
    }

    const def: NodeTypeDef = {
      id,
      label: this.label || id,
      dir: this.dir,
      color: this.color,
      shape: this.shape,
      weight: 50,
      hidden: false,
      builtin: false,
    };

    this.plugin.settings.nodeTypes.push(def);
    await this.plugin.saveSettings();
    await this.plugin.refreshViews();
    new Notice(`已添加类型：${def.label}（${def.id}）`);
    this.close();
    this.onDone();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
