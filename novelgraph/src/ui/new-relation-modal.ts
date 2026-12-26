import { App, Modal, Notice, Setting } from "obsidian";
import type NovelGraphPlugin from "../main";
import {
  RELATION_ARROW_LABEL,
  RELATION_ARROWS,
  RELATION_LINE_STYLE_LABEL,
  RELATION_LINE_STYLES,
  RelationArrow,
  RelationLineStyle,
  RelationTypeDef,
} from "../relation-types";

/**
 * 新增自定义关系类型。
 * id 会写进笔记的 relations[].type，创建后不可修改。
 */
export class NewRelationModal extends Modal {
  plugin: NovelGraphPlugin;
  onDone: () => void;

  private id = "";
  private label = "";
  private reverse = "";
  private color = "#8a8a8a";
  private lineStyle: RelationLineStyle = "solid";
  private arrow: RelationArrow = "directed";

  constructor(app: App, plugin: NovelGraphPlugin, onDone: () => void) {
    super(app);
    this.plugin = plugin;
    this.onDone = onDone;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "新增关系类型" });
    contentEl.createEl("p", {
      text: "id 会写进笔记的 relations[].type，创建后不可修改，只能用英文字母、数字与下划线。",
      cls: "setting-item-description",
    });

    new Setting(contentEl)
      .setName("id")
      .setDesc("例如 mentors、owns")
      .addText((text) => {
        text.setPlaceholder("mentors");
        text.inputEl.focus();
        text.onChange((value) => (this.id = value.trim()));
      });

    new Setting(contentEl)
      .setName("显示名")
      .setDesc("图谱连线标签与筛选栏上看到的名称")
      .addText((text) =>
        text.setPlaceholder("例如 引路人").onChange((value) => (this.label = value.trim()))
      );

    new Setting(contentEl)
      .setName("对向关系 id")
      .setDesc("反向补全用，留空表示不配对；填自己即表示对称关系")
      .addText((text) =>
        text.setPlaceholder("例如 mentored_by").onChange((value) => (this.reverse = value.trim()))
      );

    new Setting(contentEl)
      .setName("颜色")
      .addColorPicker((picker) =>
        picker.setValue(this.color).onChange((value) => (this.color = value))
      );

    new Setting(contentEl)
      .setName("线型")
      .addDropdown((dropdown) => {
        RELATION_LINE_STYLES.forEach((style) =>
          dropdown.addOption(style, RELATION_LINE_STYLE_LABEL[style])
        );
        dropdown.setValue(this.lineStyle).onChange((value) => {
          this.lineStyle = value as RelationLineStyle;
        });
      });

    new Setting(contentEl)
      .setName("箭头")
      .addDropdown((dropdown) => {
        RELATION_ARROWS.forEach((arrow) =>
          dropdown.addOption(arrow, RELATION_ARROW_LABEL[arrow])
        );
        dropdown.setValue(this.arrow).onChange((value) => {
          this.arrow = value as RelationArrow;
        });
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
      new Notice("id 只能包含英文字母、数字与下划线，且以字母开头");
      return;
    }
    if (this.plugin.settings.relationTypes.some((t) => t.id === id)) {
      new Notice(`关系类型已存在：${id}`);
      return;
    }

    const def: RelationTypeDef = {
      id,
      label: this.label || id,
      reverse: this.reverse,
      symmetric: this.reverse === id,
      color: this.color,
      lineStyle: this.lineStyle,
      arrow: this.arrow,
      hidden: false,
      builtin: false,
    };

    this.plugin.settings.relationTypes.push(def);
    await this.plugin.saveSettings();
    await this.plugin.refreshViews();
    new Notice(`已添加关系类型：${def.label}（${def.id}）`);
    this.close();
    this.onDone();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
