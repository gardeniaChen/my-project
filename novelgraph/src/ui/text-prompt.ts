import { App, Modal, Notice, Setting } from "obsidian";

export interface TextPromptOptions {
  title: string;
  desc?: string;
  value?: string;
  placeholder?: string;
  ctaText?: string;
  onSubmit: (value: string) => Promise<void> | void;
}

/** 一行输入的通用弹窗 */
export class TextPromptModal extends Modal {
  private value: string;

  constructor(app: App, private opts: TextPromptOptions) {
    super(app);
    this.value = opts.value ?? "";
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.createEl("h3", { text: this.opts.title });
    if (this.opts.desc) {
      contentEl.createEl("p", { text: this.opts.desc, cls: "setting-item-description" });
    }
    new Setting(contentEl).addText((text) =>
      text
        .setPlaceholder(this.opts.placeholder ?? "")
        .setValue(this.value)
        .onChange((value) => (this.value = value.trim()))
    );

    const row = contentEl.createDiv({ cls: "novelgraph-modal-actions" });
    const cancel = row.createEl("button", { text: "取消" });
    cancel.onclick = () => this.close();
    const ok = row.createEl("button", { cls: "mod-cta", text: this.opts.ctaText ?? "确定" });
    ok.onclick = async () => {
      ok.disabled = true;
      try {
        await this.opts.onSubmit(this.value);
        this.close();
      } catch (err) {
        new Notice((err as Error).message);
        ok.disabled = false;
      }
    };
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

/** 结果清单弹窗（导入报告、批量改名结果） */
export class MessageModal extends Modal {
  constructor(app: App, private title: string, private lines: string[]) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.createEl("h3", { text: this.title });
    const list = contentEl.createEl("ul");
    this.lines.forEach((line) => list.createEl("li", { text: line }));
    const row = contentEl.createDiv({ cls: "novelgraph-modal-actions" });
    const ok = row.createEl("button", { cls: "mod-cta", text: "知道了" });
    ok.onclick = () => this.close();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
