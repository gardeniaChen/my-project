import { App, Modal, Notice, Setting, TFile, normalizePath } from "obsidian";
import type NovelGraphPlugin from "../main";
import { NODE_TYPE_LABEL, NovelGraphSettings } from "../types";

function folderForType(settings: NovelGraphSettings, type: string): string {
  switch (type) {
    case "faction":
      return settings.factionFolder;
    case "location":
      return settings.locationFolder;
    case "event":
      return settings.eventFolder;
    default:
      return settings.characterFolder;
  }
}

function buildTemplate(name: string, type: string): string {
  const lines = [
    "---",
    `type: ${type}`,
    `name: ${name}`,
    "aliases: []",
  ];

  if (type === "character") {
    lines.push('faction: ""');
    lines.push("status: alive");
  }
  lines.push("tags: []");
  lines.push("relations: []");
  lines.push("---", "", `# ${name}`, "", "## 简介", "", "", "## 人物关系", "", "", "## 出场章节", "", "");

  return lines.join("\n");
}

export class NewNodeModal extends Modal {
  plugin: NovelGraphPlugin;
  private name = "";
  private type = "character";

  constructor(app: App, plugin: NovelGraphPlugin) {
    super(app);
    this.plugin = plugin;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "新建图谱节点" });

    new Setting(contentEl).setName("名称").addText((text) => {
      text.setPlaceholder("例如：林玄");
      text.onChange((value) => (this.name = value.trim()));
      text.inputEl.focus();
      text.inputEl.onkeydown = (evt) => {
        if (evt.key === "Enter") this.submit();
      };
    });

    new Setting(contentEl).setName("类型").addDropdown((dropdown) => {
      Object.entries(NODE_TYPE_LABEL).forEach(([value, label]) => {
        dropdown.addOption(value, label);
      });
      dropdown.setValue(this.type).onChange((value) => (this.type = value));
    });

    new Setting(contentEl).addButton((button) =>
      button
        .setButtonText("创建")
        .setCta()
        .onClick(() => this.submit())
    );
  }

  private async submit(): Promise<void> {
    const name = this.name;
    if (!name) {
      new Notice("请填写名称");
      return;
    }

    const folder = folderForType(this.plugin.settings, this.type);
    if (!folder) {
      new Notice("请先在设置中配置该类型的目录");
      return;
    }

    const path = normalizePath(`${folder}/${name.replace(/[\\/:*?"<>|]/g, "")}.md`);

    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) {
      new Notice(`文件已存在：${path}`);
      this.close();
      this.app.workspace.getLeaf(true).openFile(existing);
      return;
    }

    // 目录不存在时先创建
    const folderPath = normalizePath(folder);
    if (!this.app.vault.getAbstractFileByPath(folderPath)) {
      await this.app.vault.createFolder(folderPath).catch(() => undefined);
    }

    const file = await this.app.vault.create(path, buildTemplate(name, this.type));
    new Notice(`已创建：${path}`);
    this.close();
    await this.app.workspace.getLeaf(true).openFile(file);
    await this.plugin.refreshViews();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
