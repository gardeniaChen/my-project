import { App, FuzzySuggestModal, TFile } from "obsidian";

/** 在仓库里挑一个 JSON 文件 */
export class JsonFileSuggest extends FuzzySuggestModal<TFile> {
  constructor(app: App, private onPick: (file: TFile) => void) {
    super(app);
    this.setPlaceholder("搜索 JSON 文件…");
  }

  getItems(): TFile[] {
    return this.app.vault.getFiles().filter((file) => file.extension === "json");
  }

  getItemText(item: TFile): string {
    return item.path;
  }

  onChooseItem(item: TFile): void {
    this.onPick(item);
  }
}
