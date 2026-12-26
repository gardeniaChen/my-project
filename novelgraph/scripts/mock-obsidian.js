/**
 * 冒烟测试用的 obsidian 模块替身。
 * 只实现 src/parser 与 src/graph 实际用到的最小 API。
 */
export class TFile {}

export function normalizePath(p) {
  return String(p).replace(/\/+/g, "/").replace(/^\//, "").replace(/\/+$/, "");
}

export class Plugin {}
export class ItemView {}
export class PluginSettingTab {}
export class Setting {}
export class Modal {}
export class Notice {}
export class WorkspaceLeaf {}
