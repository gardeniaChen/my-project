import { App, Modal, Notice, Setting } from "obsidian";
import { NovelNode, Relation } from "../types";
import {
  relationLabel,
  visibleRelationTypes,
  RelationTypeDef,
} from "../relation-types";

export interface RelationEditOptions {
  title: string;
  /** 可选目标节点（新增时用；编辑时目标锁定） */
  candidates: NovelNode[];
  candidateTypes: (node: NovelNode) => string;
  relationTypes: RelationTypeDef[];
  initial?: Relation;
  onSubmit: (rel: Relation) => Promise<void>;
  onDelete?: () => Promise<void>;
}

/**
 * 新增 / 编辑单条关系。
 * 保存后由调用方负责写回 Markdown 与刷新视图。
 */
export class RelationEditModal extends Modal {
  private opts: RelationEditOptions;

  private target = "";
  private type = "";
  private from = "";
  private to = "";
  private note = "";

  constructor(app: App, opts: RelationEditOptions) {
    super(app);
    this.opts = opts;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: this.opts.title });

    const initial = this.opts.initial;
    this.type = initial?.type ?? this.opts.relationTypes[0]?.id ?? "related_to";
    this.from = initial?.from ?? "";
    this.to = initial?.to ?? "";
    this.note = initial?.note ?? "";
    this.target = initial?.target ?? "";

    // 目标节点
    new Setting(contentEl)
      .setName("目标节点")
      .setDesc(initial ? "目标不可改，需要换人请删掉这条再新建" : "选择关系指向的节点")
      .addDropdown((dropdown) => {
        if (initial) {
          const name = initial.target.replace(/^\[\[|\]\]$/g, "").replace(/^.*\//, "");
          dropdown.addOption(initial.target, name);
          dropdown.setValue(initial.target).setDisabled(true);
          return;
        }
        dropdown.addOption("", "请选择…");
        this.opts.candidates.forEach((node) => {
          const label = `${node.name}（${this.opts.candidateTypes(node)}）`;
          dropdown.addOption(node.name, label);
        });
        dropdown.onChange((value) => {
          this.target = value ? `[[${value}]]` : "";
        });
      });

    // 关系类型
    new Setting(contentEl)
      .setName("关系类型")
      .addDropdown((dropdown) => {
        this.opts.relationTypes.forEach((def) =>
          dropdown.addOption(def.id, `${def.label}（${def.id}）`)
        );
        dropdown.setValue(this.type).onChange((value) => (this.type = value));
      });

    new Setting(contentEl).setName("开始时间").addText((text) =>
      text
        .setPlaceholder("元启三年（可留空）")
        .setValue(this.from)
        .onChange((value) => (this.from = value.trim()))
    );

    new Setting(contentEl).setName("结束时间").addText((text) =>
      text
        .setPlaceholder("可留空")
        .setValue(this.to)
        .onChange((value) => (this.to = value.trim()))
    );

    new Setting(contentEl).setName("备注").addText((text) =>
      text
        .setPlaceholder("因灭门之仇反目（可留空）")
        .setValue(this.note)
        .onChange((value) => (this.note = value.trim()))
    );

    const buttons = contentEl.createDiv({ cls: "novelgraph-modal-actions" });

    const save = buttons.createEl("button", { text: "保存", cls: "mod-cta" });
    save.onclick = () => void this.submit();

    if (this.opts.onDelete) {
      const del = buttons.createEl("button", { text: "删除这条关系", cls: "mod-warning" });
      del.onclick = async () => {
        del.disabled = true;
        try {
          await this.opts.onDelete?.();
          this.close();
        } catch (err) {
          new Notice(`删除失败：${(err as Error).message}`);
          del.disabled = false;
        }
      };
    }
  }

  private async submit(): Promise<void> {
    if (!this.target) {
      new Notice("请选择目标节点");
      return;
    }
    const rel: Relation = { target: this.target, type: this.type };
    if (this.from) rel.from = this.from;
    if (this.to) rel.to = this.to;
    if (this.note) rel.note = this.note;

    try {
      await this.opts.onSubmit(rel);
      this.close();
    } catch (err) {
      new Notice(`保存失败：${(err as Error).message}`);
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

/** 详情面板里显示关系名的小工具，供外部复用 */
export function describeRelation(types: RelationTypeDef[], rel: Relation): string {
  return relationLabel(types, rel.type);
}

export { visibleRelationTypes };
