import { App, Modal, Notice, Setting, TFile } from "obsidian";
import type NovelGraphPlugin from "../main";
import { inferTypeFromPath } from "../parser/node-parser";
import { findNodeType } from "../types";

interface PendingWrite {
  file: TFile;
  type: string;
}

/**
 * 批量补写 type：把「按文件夹推断出来的类型」一次性写进 frontmatter，
 * 只补缺失的 type，已有 type 的文件一律不动。
 */
export class FillTypesModal extends Modal {
  private plugin: NovelGraphPlugin;
  private pending: PendingWrite[] = [];
  private listEl: HTMLElement | null = null;

  constructor(app: App, plugin: NovelGraphPlugin) {
    super(app);
    this.plugin = plugin;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "批量补写 type" });
    contentEl.createEl("p", {
      text: "只处理「没有 frontmatter.type、但按文件夹能推断出类型」的笔记；已有 type 的不会被改动。",
      cls: "setting-item-description",
    });

    this.scan();

    this.listEl = contentEl.createDiv({ cls: "novelgraph-fill-list" });
    this.renderList();

    new Setting(contentEl)
      .addButton((button) =>
        button
          .setButtonText("放弃")
          .onClick(() => this.close())
      )
      .addButton((button) =>
        button
          .setButtonText(`写入 ${this.pending.length} 个文件`)
          .setCta()
          .setDisabled(this.pending.length === 0)
          .onClick(() => void this.apply())
      );
  }

  private scan(): void {
    const settings = this.plugin.settings;
    if (!settings.inferTypeFromFolder) {
      new Notice("先打开「按文件夹名推断类型」");
      return;
    }
    const root = settings.graphRoot;
    this.pending = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (root && !file.path.startsWith(root + "/")) continue;
      const frontmatter = this.app.metadataCache.getFileCache(file)?.frontmatter;
      if (frontmatter && String(frontmatter.type ?? "").trim()) continue;
      const folderPath = file.path.replace(/\/[^/]+$/, "");
      const type = inferTypeFromPath(folderPath, settings.folderTypeRules);
      if (!type) continue;
      this.pending.push({ file, type });
    }
  }

  private renderList(): void {
    const el = this.listEl;
    if (!el) return;
    el.empty();
    if (!this.pending.length) {
      el.createEl("p", { text: "没有需要补写的笔记。", cls: "novelgraph-hint" });
      return;
    }
    const counts = new Map<string, number>();
    this.pending.forEach((item) => counts.set(item.type, (counts.get(item.type) ?? 0) + 1));
    const summary = [...counts.entries()]
      .map(([type, count]) => `${findNodeType(this.plugin.settings.nodeTypes, type)?.label ?? type} ${count}`)
      .join("　");
    el.createEl("div", { text: `共 ${this.pending.length} 个：${summary}`, cls: "novelgraph-fill-summary" });

    const preview = this.pending.slice(0, 40);
    preview.forEach((item) => {
      const row = el.createDiv({ cls: "novelgraph-fill-row" });
      row.createEl("span", { text: item.type, cls: "novelgraph-fill-type" });
      row.createEl("span", { text: item.file.path, cls: "novelgraph-fill-path" });
    });
    if (this.pending.length > preview.length) {
      el.createEl("p", {
        text: `……还有 ${this.pending.length - preview.length} 个`,
        cls: "novelgraph-hint",
      });
    }
  }

  private async apply(): Promise<void> {
    const total = this.pending.length;
    let done = 0;
    let failed = 0;
    for (const item of this.pending) {
      try {
        await this.app.fileManager.processFrontMatter(item.file, (frontmatter) => {
          if (!frontmatter.type) frontmatter.type = item.type;
        });
        done += 1;
      } catch (error) {
        failed += 1;
      }
    }
    new Notice(failed ? `完成 ${done} 个，失败 ${failed} 个` : `已写入 ${done} 个笔记的 type`);
    this.close();
    await this.plugin.refreshViews();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
