import { App, Modal, Notice, Setting, TFile, normalizePath } from "obsidian";
import type NovelGraphPlugin from "../main";
import { appendRelationsTx } from "../io/transaction";
import { relationReverse } from "../relation-types";
import {
  defaultNodeTypeId,
  NodeTypeDef,
  nodeTypeDir,
  visibleNodeTypes,
} from "../types";

function folderForType(types: NodeTypeDef[], type: string, root: string): string {
  // 类型不再绑目录：优先用类型自定义的落盘子目录，否则跟随图谱根目录，其次仓库根
  return nodeTypeDir(types, type) || root || "";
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

export interface NewNodeCreateOptions {
  /** 强制落盘目录（画布长按时用"当前目录"），不传则按类型子目录 → 扫描根 → 仓库根 */
  folder?: string;
  /** 创建后把节点摆在这个坐标 */
  position?: { x: number; y: number };
  /** 创建后自动挂到这个父节点下 */
  parent?: { id: string; name: string };
  /** 父关系类型，默认 parent_of（新节点写 child_of） */
  relationType?: string;
  /** 创建后是否跳转到笔记，默认 true；画布上新建时传 false 留在图里 */
  openAfterCreate?: boolean;
  /** 创建完成后的回调（已保存、已刷新视图） */
  onCreated?: (id: string) => void | Promise<void>;
}

export class NewNodeModal extends Modal {
  plugin: NovelGraphPlugin;
  private name = "";
  private type = "";
  private options: NewNodeCreateOptions;

  constructor(app: App, plugin: NovelGraphPlugin, options: NewNodeCreateOptions = {}) {
    super(app);
    this.plugin = plugin;
    this.options = options;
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

    if (!this.type) {
      this.type = defaultNodeTypeId(this.plugin.settings.nodeTypes);
    }

    new Setting(contentEl).setName("类型").addDropdown((dropdown) => {
      visibleNodeTypes(this.plugin.settings.nodeTypes).forEach((t) => {
        dropdown.addOption(t.id, t.label);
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

    const folder =
      this.options.folder !== undefined
        ? this.options.folder
        : folderForType(this.plugin.settings.nodeTypes, this.type, this.plugin.settings.graphRoot);
    const safeName = name.replace(/[\\/:*?"<>|]/g, "");
    // 没配根目录也没配子目录时，落在仓库根
    const path = normalizePath(folder ? `${folder}/${safeName}.md` : `${safeName}.md`);

    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) {
      new Notice(`文件已存在：${path}`);
      this.close();
      this.app.workspace.getLeaf(true).openFile(existing);
      return;
    }

    // 目录不存在时先创建
    if (folder) {
      const folderPath = normalizePath(folder);
      if (!this.app.vault.getAbstractFileByPath(folderPath)) {
        await this.app.vault.createFolder(folderPath).catch(() => undefined);
      }
    }

    const file = await this.app.vault.create(path, buildTemplate(name, this.type));
    const id = file.path.replace(/\.md$/, "");

    // 记位置：长按画布新建时直接落在按下的地方
    if (this.options.position) {
      this.plugin.layout[id] = { x: this.options.position.x, y: this.options.position.y };
      this.plugin.scheduleSaveLayout();
    }

    if (this.options.parent) {
      await this.linkToParent(file, safeName);
    }

    new Notice(`已创建：${path}`);
    this.close();
    await this.plugin.refreshViews();
    if (this.options.openAfterCreate !== false) {
      await this.app.workspace.getLeaf(true).openFile(file);
    }
    if (this.options.onCreated) {
      await this.options.onCreated(id);
    }
  }

  /** 新节点写 child_of 指向父；父文件按开关写 parent_of */
  private async linkToParent(file: TFile, name: string): Promise<void> {
    const parent = this.options.parent;
    if (!parent) return;
    const settings = this.plugin.settings;
    const relationType = this.options.relationType ?? "parent_of";
    const reverse = relationReverse(settings.relationTypes, relationType);
    if (!reverse) {
      new Notice(`关系类型「${relationType}」没有对应的反向类型，只写了单向`);
    }

    const patches = [
      { file, add: [{ target: `[[${parent.name}]]`, type: reverse ?? relationType }] },
    ];

    if (settings.bidirectionalAppend) {
      const parentFile = this.app.vault.getAbstractFileByPath(`${parent.id}.md`);
      if (parentFile instanceof TFile) {
        patches.push({
          file: parentFile,
          add: [{ target: `[[${name}]]`, type: relationType }],
        });
      }
    }

    const result = await appendRelationsTx(this.app, patches);
    if (!result.ok) {
      new Notice(`节点建好了，但关系没写进去：${result.error ?? "未知错误"}`);
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
