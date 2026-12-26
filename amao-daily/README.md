# 阿毛日常 · AmaoDaily

一款面向会计 / 财税从业者的治愈系日常工具 App，风格与功能参考社区晒图：**浅蓝天空 + 卡通校车背景 + 磨砂玻璃卡片 + 马卡龙色气泡**。Android 原生实现，数据层与业务规则独立，预留鸿蒙（HarmonyOS NEXT）版本。

## 已实现功能

| 模块 | 说明 |
|---|---|
| 首页问候 | 按时段问候 + 昵称 + 暖心语录 + 实时日期时间，昵称可在设置中修改 |
| 每日法条 | 按日期轮换财税法条，轻点卡片换下一条；完整法条库可单独浏览 |
| 今日概览 | 待办未完成 / 待办已完成 / 今日收入 / 今日支出，随操作实时联动 |
| 待办 📝 | 新增、勾选完成、删除，本地持久化 |
| 记账 💰 | 收入 / 支出记账，按分存储避免浮点误差，自动汇总到今日概览 |
| 运动 🏃 | 运动项目与时长打卡 |
| 戳破会计的谎言 🫧 | 20 个随机马卡龙气泡（「账面都对得上」「报表我核实过」…），点击戳破、计时、记录最快成绩与通关次数 |
| 会计词云 ☁️ | 三组预设词库（会计日常 / 会计谎言 / 治愈词），字号按权重变化、点击看注解、换一批打乱；可自定义添加/删除自己的词并本地持久化 |
| 我也发一张 | 将今日问候与语录调起系统分享 |
| 设置 ⚙️ | 昵称、游戏纪录、本地数据说明 |

首次启动预置 3 条示例待办（2 未完成 / 1 已完成），首页概览与参考图一致；所有数据仅存本机 `SharedPreferences`，不联网、不上传。

## 技术栈与目录

- **Android**：Kotlin 2.0 + Jetpack Compose (Material3) + Kotlinx Serialization，minSdk 26 / targetSdk 35，纯矢量自绘背景（无任何第三方版权图片）
- **core/**：纯 Kotlin 领域模型与规则（概览统计、时段问候、气泡排布、游戏状态机），无 Android 依赖，便于后续 KMP 复用
- **shared-data/**：Android 与鸿蒙共用的 JSON（问候语、语录、法条、谎言题库、词云词库）
- **harmonyos/**：鸿蒙 ArkTS 骨架与迁移说明

```text
amao-daily/
├── app/                 # Android 应用（Compose UI）
├── core/                # 纯 Kotlin 领域逻辑
├── shared-data/         # 双端共享 JSON 内容
├── harmonyos/           # 鸿蒙版本骨架（复用 shared-data）
└── .github/workflows/   # CI 自动构建 Debug APK
```

## 构建

```bash
# 先同步共享数据（首次或更新 shared-data 后）
cp shared-data/*.json app/src/main/assets/
cp shared-data/*.json harmonyos/entry/src/main/resources/rawfile/

# 使用 Gradle 8.9 + JDK 17
gradle assembleDebug
# 产物：app/build/outputs/apk/debug/app-debug.apk
```

推送到 GitHub 后，Actions 会自动构建并上传 `app-debug.apk` 到 Artifacts，可直接下载安装。

## 鸿蒙版本路线

1. 数据层零成本复用：把 `shared-data/*.json` 复制到 `harmonyos/entry/src/main/resources/rawfile/`，`harmonyos/entry/src/main/ets/pages/Index.ets` 已给出读取示例。
2. 业务规则复用：`core/` 为纯 Kotlin，后续可引入 KMP 增加 HarmonyOS target，或由 ArkTS 按 `Domain.kt` 同等规则实现（逻辑不足 100 行）。
3. UI 迁移：Compose 的卡片 / 气泡布局对应 ArkUI 的 `Column / Stack / Row + ForEach`，视觉参数（配色、圆角、字号）见 `app/src/main/java/com/amao/daily/Theme.kt`。

## 声明

法条内容仅供日常学习提醒，不构成法律或税务意见；实际申报请以最新法律法规与主管税务机关要求为准。背景插画为本项目自绘矢量图形，不含第三方素材。
