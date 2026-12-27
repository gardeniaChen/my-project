import { App, PluginSettingTab, Setting, setIcon } from "obsidian";
import type NovelGraphPlugin from "../main";
import {
  DEFAULT_SETTINGS,
  NODE_SHAPE_LABEL,
  NODE_SHAPES,
  NodeShape,
  NodeTypeDef,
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
import { exportConfigText, mergeConfig } from "../io/config-io";
import { renameNodeType } from "../io/type-rename";
import { MessageModal, TextPromptModal } from "./text-prompt";
import { JsonFileSuggest } from "./json-file-suggest";
import { NewRelationModal } from "./new-relation-modal";
import { FolderSuggestModal } from "./folder-suggest";
import { FillTypesModal } from "./fill-types-modal";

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
        "只需选一个图谱根目录：插件扫描该文件夹（含子文件夹）里的全部笔记。" +
        "每个笔记属于哪一类，完全由 frontmatter 的 type 字段决定，不看它在哪个目录。",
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

    this.renderForce(containerEl);
    this.renderAppend(containerEl);
    this.renderConfigIO(containerEl);
    this.renderFolderInference(containerEl);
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

  /** 扫描范围（单一根目录）+ 各类节点统计 */
  private renderScanSummary(containerEl: HTMLElement): void {
    const s = this.plugin.settings;
    const data = this.plugin.getGraph();

    new Setting(containerEl)
      .setName("图谱根目录")
      .setDesc(
        "只扫这个文件夹（含子文件夹）。留空 = 整个仓库。类型只认 frontmatter 的 type，" +
          "没写 type 的笔记不会进图。"
      )
      .addText((text) =>
        text
          .setPlaceholder("留空 = 整个仓库")
          .setValue(s.graphRoot)
          .onChange(async (value) => {
            s.graphRoot = value.trim().replace(/^\/+|\/+$/g, "");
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
              s.graphRoot = path;
              await this.plugin.saveSettings();
              await this.plugin.refreshViews();
              this.display();
            }, "选择图谱根目录").open();
          })
      )
      .addExtraButton((button) =>
        button
          .setIcon("rotate-ccw")
          .setTooltip("清空，回到整个仓库")
          .onClick(async () => {
            s.graphRoot = "";
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
            this.display();
          })
      );

    const box = containerEl.createDiv({ cls: "novelgraph-scan-summary" });
    box.createEl("div", {
      text: `扫描范围：${s.graphRoot || "整个仓库"}　·　识别 ${data.nodes.length} 个节点、${data.edges.length} 条关系`,
      cls: "novelgraph-scan-title",
    });

    s.nodeTypes.forEach((type) => {
      const count = data.nodes.filter((node) => node.type === type.id).length;
      const row = box.createDiv({ cls: "novelgraph-scan-row" });
      row.createEl("span", { text: type.label, cls: "novelgraph-scan-label" });
      row.createEl("span", { text: `type: ${type.id}`, cls: "novelgraph-scan-dir" });
      const badge = row.createEl("span", { text: `${count} 个节点`, cls: "novelgraph-scan-count" });
      if (count === 0) badge.addClass("is-warning");
    });

    const known = new Set(s.nodeTypes.map((type) => type.id));
    const unknown = data.nodes.filter((node) => !known.has(node.type));
    if (unknown.length > 0) {
      const line = box.createDiv({ cls: "novelgraph-scan-row" });
      line.createEl("span", { text: "未注册类型", cls: "novelgraph-scan-label" });
      line.createEl("span", {
        text: [...new Set(unknown.map((node) => node.type))].join("、"),
        cls: "novelgraph-scan-dir",
      });
      const badge = line.createEl("span", {
        text: `${unknown.length} 个节点`,
        cls: "novelgraph-scan-count is-warning",
      });
      badge.setAttribute("title", "在「节点类型」里新建同 id 的类型即可正常配色");
    }

    new Setting(containerEl)
      .setName("重新扫描")
      .setDesc("改完根目录后重建索引并刷新已打开的图谱视图。")
      .addButton((button) =>
        button.setButtonText("立即刷新").onClick(async () => {
          await this.plugin.refreshViews();
          this.display();
        })
      );
  }

  /** 力度与动效：与视图右上角浮层同一组参数 */
  private renderForce(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "力度与动效" });
    containerEl.createEl("p", {
      text:
        "控制图谱怎么铺开：向心力让整体往中心收，排斥力让节点彼此推开，吸引力让有关系的节点靠近，连线长度决定边的视觉长度。" +
        "调完会自动重排（过渡动画可在下面关掉）。",
      cls: "setting-item-description",
    });

    const f = this.plugin.settings.force;

    const slider = (
      name: string,
      desc: string,
      min: number,
      max: number,
      step: number,
      value: number,
      apply: (next: number) => void | Promise<void>
    ) => {
      new Setting(containerEl)
        .setName(name)
        .setDesc(desc)
        .addSlider((s) =>
          s
            .setLimits(min, max, step)
            .setValue(value)
            .setDynamicTooltip()
            .onChange(async (next) => {
              await apply(next);
            })
        );
    };

    const save = async () => {
      await this.plugin.saveSettings();
      await this.plugin.refreshViews();
    };

    slider("图谱向心力", "0~1，越大越聚拢", 0, 1, 0.01, f.gravity, async (v) => {
      f.gravity = v;
      await save();
    });
    slider("节点间的排斥力", "1~5，越大节点越分散", 1, 5, 0.1, f.repulsion, async (v) => {
      f.repulsion = v;
      await save();
    });
    slider("相连节点间的吸引力", "1~5，越大有关系的节点贴得越近", 1, 5, 0.1, f.attraction, async (v) => {
      f.attraction = v;
      await save();
    });
    slider("连线长度", "60~400，边的视觉长度（同心圆布局下影响圈层间距）", 60, 400, 10, f.edgeLength, async (v) => {
      f.edgeLength = v;
      await save();
    });

    new Setting(containerEl)
      .setName("动效")
      .setDesc("布局过渡与镜头动画；设备卡顿可以关掉")
      .addToggle((toggle) =>
        toggle.setValue(f.animate).onChange(async (value) => {
          f.animate = value;
          await save();
        })
      );
  }

  /** 配置导入导出 */
  private renderConfigIO(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "配置导入导出" });
    containerEl.createEl("p", {
      text:
        "把节点类型、关系类型、力度、槽位、推断规则等整套配置导出成一个 JSON。换设备、换仓库时导回去即可，不用重配。" +
        "导入采用「同 id 覆盖、本机独有保留」，不会把本机新建的类型冲掉。",
      cls: "setting-item-description",
    });

    new Setting(containerEl)
      .setName("导出配置")
      .setDesc("写到导出目录下的 novelgraph-config.json")
      .addButton((button) =>
        button.setButtonText("导出").onClick(async () => {
          await this.plugin.exportConfig();
        })
      );

    new Setting(containerEl)
      .setName("导入配置")
      .setDesc("选一个 novelgraph-config.json，导完会列出改了什么")
      .addButton((button) =>
        button.setButtonText("选择文件").onClick(() => {
          new JsonFileSuggest(this.app, async (file) => {
            await this.plugin.importConfig(file);
            this.display();
          }).open();
        })
      );
  }

  /** 批量追加：槽位数与反向写入 */
  private renderAppend(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "批量追加" });
    containerEl.createEl("p", {
      text:
        "详情面板底部是一排槽位，一次可以把多个节点挂到当前节点下。" +
        "写入走事务：任意一个文件失败会全部回滚，不会留下「A 有子、B 没父」的半截数据。",
      cls: "setting-item-description",
    });

    new Setting(containerEl)
      .setName("槽位数量")
      .setDesc("1~10，默认 5。面板窄的话建议 3~4。")
      .addSlider((slider) =>
        slider
          .setLimits(1, 10, 1)
          .setValue(this.plugin.settings.appendSlots)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.appendSlots = value;
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
          })
      );

    new Setting(containerEl)
      .setName("拖拽碰撞建边")
      .setDesc(
        "把两个节点拖到一起、松手时弹出关系选择，确认后直接写进笔记。已相连的节点不会触发，避免误加重复边。"
      )
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.collisionLink).onChange(async (value) => {
          this.plugin.settings.collisionLink = value;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("同时写反向关系")
      .setDesc(
        "开启后，给 A 添加子节点 B 时，B 的笔记里也会写一条指向 A 的关系（成对写入，一起成功或一起回滚）。"
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.bidirectionalAppend)
          .onChange(async (value) => {
            this.plugin.settings.bidirectionalAppend = value;
            await this.plugin.saveSettings();
          })
      );
  }

  /** 目录推断：没写 type 的笔记按文件夹名归类 */
  private renderFolderInference(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "类型识别" });
    containerEl.createEl("p", {
      text:
        "笔记写了 frontmatter.type 就按它归类；没写时按所在文件夹名推断（见下表）。" +
        "两条都不满足的笔记不进入图谱。",
      cls: "setting-item-description",
    });

    new Setting(containerEl)
      .setName("按文件夹名推断类型")
      .setDesc("例如文件夹叫「人物」或「角色」，里面的笔记自动算人物，不用逐个写 type。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.inferTypeFromFolder).onChange(async (value) => {
          this.plugin.settings.inferTypeFromFolder = value;
          await this.plugin.saveSettings();
          await this.plugin.refreshViews();
          this.display();
        })
      );

    const box = containerEl.createDiv({ cls: "novelgraph-rules" });
    const types = this.plugin.settings.nodeTypes;

    this.plugin.settings.folderTypeRules.forEach((rule, index) => {
      new Setting(box)
        .addDropdown((dropdown) => {
          types.forEach((type) => dropdown.addOption(type.id, type.label));
          if (!types.some((type) => type.id === rule.type)) {
            dropdown.addOption(rule.type, `${rule.type}（未注册）`);
          }
          dropdown.setValue(rule.type).onChange(async (value) => {
            rule.type = value;
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
          });
        })
        .addText((text) =>
          text
            .setPlaceholder("关键词，逗号分隔：人物,角色,character")
            .setValue(rule.keywords.join(","))
            .onChange(async (value) => {
              rule.keywords = value
                .split(/[,，、\s]+/)
                .map((item) => item.trim())
                .filter(Boolean);
              await this.plugin.saveSettings();
              await this.plugin.refreshViews();
            })
        )
        .addExtraButton((button) =>
          button
            .setIcon("trash")
            .setTooltip("删除这条规则")
            .onClick(async () => {
              this.plugin.settings.folderTypeRules.splice(index, 1);
              await this.plugin.saveSettings();
              await this.plugin.refreshViews();
              this.display();
            })
        );
    });

    new Setting(box).addButton((button) =>
      button.setButtonText("+ 添加规则").onClick(async () => {
        this.plugin.settings.folderTypeRules.push({
          type: types[0]?.id ?? "character",
          keywords: [],
        });
        await this.plugin.saveSettings();
        this.display();
      })
    );

    new Setting(containerEl)
      .setName("把推断结果写进笔记")
      .setDesc("一次把认定结果写进 frontmatter.type，之后就算文件挪位置也不会认错。写前会列出清单让你确认。")
      .addButton((button) =>
        button.setButtonText("批量补写 type").onClick(() => {
          new FillTypesModal(this.app, this.plugin).open();
        })
      );
  }

  /** 节点类型注册表管理区：显示名 / 多个扫描目录 / 颜色 / 形状 / 显示隐藏 / 删除 */
  private renderNodeTypes(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "节点类型" });
    containerEl.createEl("p", {
      text:
        "type 是写进 Frontmatter 的稳定标识，创建后不可修改；内置类型只能隐藏不能删除。" +
        "类型不需要绑目录——笔记写在仓库哪里都行，只要 frontmatter 的 type 对上就会归到这一类。",
      cls: "setting-item-description",
    });

    this.plugin.settings.nodeTypes.forEach((type) => {
      const card = containerEl.createDiv({ cls: "novelgraph-type-card" });

      const setting = new Setting(card)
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
          .setIcon("pencil")
          .setTooltip("改 type id（会同步改写全库 frontmatter 里的 type）")
          .onClick(() => {
            new TextPromptModal(this.app, {
              title: `改类型 id：${type.label}`,
              desc:
                `当前 id：${type.id}。改成新 id 后会扫描全库，把所有 frontmatter 里 type: ${type.id} 的笔记一并改写，` +
                "只动 frontmatter 里的 type，其余字节不动；关系类型不受影响。",
              value: type.id,
              ctaText: "改名并改写全库",
              onSubmit: async (value) => {
                const target = value.trim();
                if (!target) throw new Error("新 id 不能为空");
                if (target === type.id) return;
                const result = await renameNodeType(this.app, this.plugin.settings, type.id, target);
                await this.plugin.saveSettings();
                await this.plugin.refreshViews();
                this.display();
                new MessageModal(this.app, "类型改写完成", [
                  `已改写 ${result.changed} 篇笔记的 type：${type.id} → ${target}`,
                  ...(result.failed.length
                    ? [`失败 ${result.failed.length} 个：`, ...result.failed.slice(0, 10)]
                    : ["没有失败项"]),
                ]).open();
              },
            }).open();
          })
      );

      setting.addExtraButton((button) =>
        button
          .setIcon("trash")
          .setTooltip(type.builtin ? "内置类型不可删除，请用左侧开关隐藏" : "删除该类型")
          .onClick(async () => {
            if (type.builtin) return;
            this.plugin.settings.nodeTypes = this.plugin.settings.nodeTypes.filter(
              (item) => item.id !== type.id
            );
            await this.plugin.saveSettings();
            await this.plugin.refreshViews();
            this.display();
          })
      );

    });

    new Setting(containerEl)
      .setName("新增节点类型")
      .setDesc("例如「法器」「功法」，只配配色和形状，不涉及目录。")
      .addButton((button) =>
        button.setButtonText("新建类型").onClick(() => {
          new NewTypeModal(this.app, this.plugin, () => this.display()).open();
        })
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
