import { App, FuzzySuggestModal, TFolder, normalizePath } from "obsidian";

/** 文件夹选择器：列出仓库内全部文件夹（含根），回车或点击即选中 */
export class FolderSuggestModal extends FuzzySuggestModal<TFolder> {
  private readonly onPick: (path: string) => void;

  constructor(app: App, onPick: (path: string) => void, placeholder = "选择文件夹…") {
    super(app);
    this.onPick = onPick;
    this.setPlaceholder(placeholder);
    this.emptyStateText = "没有匹配的文件夹";
  }

  getItems(): TFolder[] {
    const out: TFolder[] = [];
    const walk = (folder: TFolder): void => {
      out.push(folder);
      for (const child of folder.children) {
        // 用 children 判断而不是 instanceof，避免打包后跨包构造器不一致
        if ((child as TFolder).children) walk(child as TFolder);
      }
    };
    walk(this.app.vault.getRoot());
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }

  getItemText(item: TFolder): string {
    if (item.isRoot()) return "/（仓库根，不推荐）";
    const count = this.app.vault
      .getMarkdownFiles()
      .filter((file) => file.path.startsWith(item.path + "/")).length;
    return `${item.path}　·　${count} 个 md`;
  }

  onChooseItem(item: TFolder): void {
    this.onPick(item.isRoot() ? "" : normalizePath(item.path));
  }
}
