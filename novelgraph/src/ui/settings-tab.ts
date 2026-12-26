import { App, PluginSettingTab, Setting } from "obsidian";
import type NovelGraphPlugin from "../main";
import { DEFAULT_SETTINGS, NovelGraphSettings } from "../types";

export class NovelGraphSettingTab extends PluginSettingTab {
  plugin: NovelGraphPlugin;

  constructor(app: App, plugin: NovelGraphPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "NovelGraph 设置" });
    containerEl.createEl("p", {
      text: "目录使用仓库相对路径，例如 小说/人物。留空表示不启用该目录扫描。",
      cls: "setting-item-description",
    });

    const folderSetting = (
      name: string,
      desc: string,
      key: keyof NovelGraphSettings
    ) => {
      new Setting(containerEl)
        .setName(name)
        .setDesc(desc)
        .addText((text) =>
          text
            .setPlaceholder(DEFAULT_SETTINGS[key] as string)
            .setValue(this.plugin.settings[key] as string)
            .onChange(async (value) => {
              (this.plugin.settings[key] as string) = value.trim().replace(/^\/+|\/+$/g, "");
              await this.plugin.saveSettings();
            })
        );
    };

    folderSetting("人物目录", "type: character 的笔记目录，新建人物默认写入这里", "characterFolder");
    folderSetting("势力目录", "type: faction 的笔记目录", "factionFolder");
    folderSetting("地点目录", "type: location 的笔记目录", "locationFolder");
    folderSetting("事件目录", "type: event 的笔记目录", "eventFolder");
    folderSetting("导出目录", "JSON 导出的目标文件夹", "exportFolder");

    new Setting(containerEl)
      .setName("自动补全反向关系")
      .setDesc("例如 A 写了 child_of B，图中自动生成 B 的 parent_of A。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.autoReverse).onChange(async (value) => {
          this.plugin.settings.autoReverse = value;
          await this.plugin.saveSettings();
          await this.plugin.refreshViews();
        })
      );

    new Setting(containerEl)
      .setName("显示孤立节点")
      .setDesc("关闭后，未建立任何关系的人物不会出现在图谱中。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showIsolated).onChange(async (value) => {
          this.plugin.settings.showIsolated = value;
          await this.plugin.saveSettings();
          await this.plugin.refreshViews();
        })
      );

    new Setting(containerEl)
      .setName("记住节点位置")
      .setDesc("拖动节点后保存坐标，下次打开保持布局。坐标保存在插件数据里，不写入 Markdown。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.persistLayout).onChange(async (value) => {
          this.plugin.settings.persistLayout = value;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("默认布局")
      .setDesc("首次打开图谱时的自动布局算法")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("cose", "力导向（cose）")
          .addOption("concentric", "同心圆")
          .addOption("breadthfirst", "层级树")
          .addOption("grid", "网格")
          .setValue(this.plugin.settings.defaultLayout)
          .onChange(async (value) => {
            this.plugin.settings.defaultLayout = value as NovelGraphSettings["defaultLayout"];
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
          })
      );

    new Setting(containerEl)
      .setName("清空已保存的节点位置")
      .setDesc("布局乱掉时可以重置")
      .addButton((button) =>
        button.setButtonText("清空").onClick(async () => {
          this.plugin.layout = {};
          await this.plugin.saveLayout();
          await this.plugin.refreshViews();
        })
      );

    containerEl.createEl("h3", { text: "Frontmatter 示例" });
    containerEl.createEl("pre", {
      text: `---
type: character
name: 林玄
aliases: [玄公子]
faction: "[[青云宗]]"
status: alive
tags: [核心人物]
relations:
  - target: "[[林远山]]"
    type: child_of
    from: "元启三年"
  - target: "[[萧无尘]]"
    type: enemy
    from: "元启五年"
---`,
    });
  }
}
