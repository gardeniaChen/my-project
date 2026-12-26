import { App, PluginSettingTab, Setting, normalizePath } from "obsidian";
import type NovelGraphPlugin from "../main";
import {
  DEFAULT_SETTINGS,
  NODE_SHAPE_LABEL,
  NODE_SHAPES,
  NodeShape,
  NovelGraphSettings,
} from "../types";
import {
  RELATION_ARROW_LABEL,
  RELATION_ARROWS,
  RELATION_LINE_STYLE_LABEL,
  RELATION_LINE_STYLES,
  RelationArrow,
  RelationLabelMode,
  RelationLineStyle,
} from "../relation-types";
import { NewTypeModal } from "./new-type-modal";
import { NewRelationModal } from "./new-relation-modal";
import { FolderSuggestModal } from "./folder-suggest";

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
      text:
        "每个节点类型绑定一个文件夹：只扫描这些文件夹（含子文件夹）里的 md，其他笔记一律不进图。" +
        "点右侧文件夹图标可选，也可直接输入仓库相对路径。留空表示该类型不扫描。",
      cls: "setting-item-description",
    });

    this.renderScanSummary(containerEl);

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

    folderSetting("导出目录", "JSON 导出的目标文件夹", "exportFolder");

    this.renderNodeTypes(containerEl);
    this.renderRelationTypes(containerEl);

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

    containerEl.createEl("h3", { text: "Frontmatter 字符说明" });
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

  /** 扫描诊断：每个类型的目录是否存在、扫到多少 md，以及全图规模 */
  private renderScanSummary(containerEl: HTMLElement): void {
    const mdFiles = this.app.vault.getMarkdownFiles();
    const data = this.plugin.getGraph();

    const box = containerEl.createDiv({ cls: "novelgraph-scan-summary" });
    box.createEl("div", {
      text: `当前识别：${data.nodes.length} 个节点、${data.edges.length} 条关系`,
      cls: "novelgraph-scan-title",
    });

    this.plugin.settings.nodeTypes.forEach((type) => {
      const row = box.createDiv({ cls: "novelgraph-scan-row" });
      const dir = normalizePath((type.dir || "").replace(/^\/+|\/+$/g, ""));
      let stateText = "";
      let count = 0;
      if (!dir) {
        stateText = "目录未设置，不扫描";
      } else {
        const exists = !!this.app.vault.getAbstractFileByPath(dir);
        count = mdFiles.filter((file) => file.path.startsWith(dir + "/")).length;
        stateText = exists ? `${count} 个 md` : "目录不存在";
      }
      row.createEl("span", { text: type.label, cls: "novelgraph-scan-label" });
      row.createEl("span", {
        text: dir ? dir : "（空）",
        cls: "novelgraph-scan-dir",
      });
      const badge = row.createEl("span", { text: stateText, cls: "novelgraph-scan-count" });
      if (count === 0) badge.addClass("is-warning");
    });

    new Setting(containerEl)
      .setName("重新扫描")
      .setDesc("改完目录后强制重建索引并刷新已打开的图谱视图。")
      .addButton((button) =>
        button.setButtonText("立即刷新").onClick(async () => {
          await this.plugin.refreshViews();
          this.display();
        })
      );
  }

  /** 节点类型注册表管理区：显示名 / 目录 / 颜色 / 形状 / 显示隐藏 / 删除 */
  private renderNodeTypes(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "节点类型" });
    containerEl.createEl("p", {
      text:
        "type 是写进 Frontmatter 的稳定标识，创建后不可修改；内置类型只能隐藏不能删除。" +
        "隐藏的类型不扫描、不进图，但笔记文件会原样保留。",
      cls: "setting-item-description",
    });

    this.plugin.settings.nodeTypes.forEach((type) => {
      const setting = new Setting(containerEl)
        .setName(`${type.label}　·　type: ${type.id}${type.builtin ? "（内置）" : ""}`)
        .addText((text) =>
          text
            .setPlaceholder("显示名")
            .setValue(type.label)
            .onChange(async (value) => {
              type.label = value.trim() || type.id;
              await this.plugin.saveSettings();
              await this.plugin.refreshViews();
            })
        )
        .addText((text) =>
          text
            .setPlaceholder("扫描目录")
            .setValue(type.dir)
            .onChange(async (value) => {
              type.dir = value.trim().replace(/^\/+|\/+$/g, "");
              await this.plugin.saveSettings();
              await this.plugin.refreshViews();
            })
        )
        .addExtraButton((button) =>
          button
            .setIcon("folder-open")
            .setTooltip("选择文件夹")
            .onClick(() => {
              new FolderSuggestModal(this.app, async (path) => {
                type.dir = path;
                await this.plugin.saveSettings();
                await this.plugin.refreshViews();
                this.display();
              }).open();
            })
        )
        .addColorPicker((picker) =>
          picker.setValue(type.color).onChange(async (value) => {
            type.color = value;
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
          })
        )
        .addDropdown((dropdown) => {
          NODE_SHAPES.forEach((shape) => dropdown.addOption(shape, NODE_SHAPE_LABEL[shape]));
          dropdown.setValue(type.shape).onChange(async (value) => {
            type.shape = value as NodeShape;
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
          });
        })
        .addToggle((toggle) =>
          toggle
            .setTooltip("显示 / 隐藏该类节点")
            .setValue(!type.hidden)
            .onChange(async (value) => {
              type.hidden = !value;
              await this.plugin.saveSettings();
              await this.plugin.refreshViews();
            })
        );

      setting.addExtraButton((button) =>
        button
          .setIcon("trash")
          .setTooltip(type.builtin ? "内置类型不可删除，请用左侧开关隐藏" : "删除该类型")
          .setDisabled(type.builtin)
          .onClick(async () => {
            this.plugin.settings.nodeTypes = this.plugin.settings.nodeTypes.filter(
              (t) => t.id !== type.id
            );
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
            this.display();
          })
      );

      if (type.hidden) setting.settingEl.addClass("novelgraph-type-hidden");
    });

    new Setting(containerEl)
      .setName("添加节点类型")
      .setDesc("自定义 type 值、目录、颜色与形状，与内置类型同等对待")
      .addButton((button) =>
        button
          .setButtonText("添加")
          .setCta()
          .onClick(() => new NewTypeModal(this.app, this.plugin, () => this.display()).open())
      );
  }

  /** 关系类型注册表管理区：显示名 / 颜色 / 线型 / 箭头 / 对向关系 / 隐藏 / 删除 */
  private renderRelationTypes(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "关系类型" });
    containerEl.createEl("p", {
      text:
        "关系类型决定连线的颜色、线型与箭头；对向关系用于自动补全反向边。" +
        "隐藏（停用）后不画线，但仍参与校验与反补。",
      cls: "setting-item-description",
    });

    new Setting(containerEl)
      .setName("边标签显示")
      .setDesc("显示类型名、只显示方向图标，或完全隐藏标签")
      .addDropdown((dropdown) => {
        dropdown.addOption("label", "显示类型名");
        dropdown.addOption("icon", "只显示图标（→ ↔ —）");
        dropdown.addOption("none", "完全隐藏");
        dropdown.setValue(this.plugin.settings.relationLabelMode).onChange(async (value) => {
          this.plugin.settings.relationLabelMode = value as RelationLabelMode;
          await this.plugin.saveSettings();
          await this.plugin.refreshViews();
        });
      });

    new Setting(containerEl)
      .setName("正文链接也进图")
      .setDesc("正文里的 [[链接]] 与 ![[嵌入]] 统一记为「相关」关系；关掉后只认 Frontmatter 的 relations")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.includeBodyLinks).onChange(async (value) => {
          this.plugin.settings.includeBodyLinks = value;
          await this.plugin.saveSettings();
          await this.plugin.refreshViews();
        })
      );

    new Setting(containerEl)
      .setName("线宽跟随关系权重")
      .setDesc("按 relations[].weight 映射到 1.2~3.0px；关闭后统一 1.6px")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.edgeWidthByWeight).onChange(async (value) => {
          this.plugin.settings.edgeWidthByWeight = value;
          await this.plugin.saveSettings();
          await this.plugin.refreshViews();
        })
      );

    this.plugin.settings.relationTypes.forEach((rel) => {
      const setting = new Setting(containerEl)
        .setName(`${rel.label}　·　${rel.id}${rel.builtin ? "（内置）" : ""}`)
        .addText((text) =>
          text
            .setPlaceholder("显示名")
            .setValue(rel.label)
            .onChange(async (value) => {
              rel.label = value.trim() || rel.id;
              await this.plugin.saveSettings();
              await this.plugin.refreshViews();
            })
        )
        .addText((text) =>
          text
            .setPlaceholder("对向 id")
            .setValue(rel.reverse)
            .onChange(async (value) => {
              rel.reverse = value.trim();
              rel.symmetric = rel.reverse === rel.id;
              await this.plugin.saveSettings();
              await this.plugin.refreshViews();
            })
        )
        .addColorPicker((picker) =>
          picker.setValue(rel.color).onChange(async (value) => {
            rel.color = value;
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
          })
        )
        .addDropdown((dropdown) => {
          RELATION_LINE_STYLES.forEach((style) =>
            dropdown.addOption(style, RELATION_LINE_STYLE_LABEL[style])
          );
          dropdown.setValue(rel.lineStyle).onChange(async (value) => {
            rel.lineStyle = value as RelationLineStyle;
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
          });
        })
        .addDropdown((dropdown) => {
          RELATION_ARROWS.forEach((arrow) =>
            dropdown.addOption(arrow, RELATION_ARROW_LABEL[arrow])
          );
          dropdown.setValue(rel.arrow).onChange(async (value) => {
            rel.arrow = value as RelationArrow;
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
          });
        })
        .addToggle((toggle) =>
          toggle
            .setTooltip("显示 / 停用该关系")
            .setValue(rel.hidden !== true)
            .onChange(async (value) => {
              rel.hidden = !value;
              await this.plugin.saveSettings();
              await this.plugin.refreshViews();
            })
        );

      setting.addExtraButton((button) =>
        button
          .setIcon("trash")
          .setTooltip(rel.builtin ? "内置关系不可删除，请用左侧开关停用" : "删除该关系类型")
          .setDisabled(rel.builtin === true)
          .onClick(async () => {
            this.plugin.settings.relationTypes = this.plugin.settings.relationTypes.filter(
              (t) => t.id !== rel.id
            );
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
            this.display();
          })
      );

      if (rel.hidden) setting.settingEl.addClass("novelgraph-type-hidden");
    });

    new Setting(containerEl)
      .setName("添加关系类型")
      .setDesc("自定义 id、显示名、对向关系、颜色、线型与箭头")
      .addButton((button) =>
        button
          .setButtonText("添加")
          .setCta()
          .onClick(() =>
            new NewRelationModal(this.app, this.plugin, () => this.display()).open()
          )
      );
  }
}
