# 鸿蒙版本（HarmonyOS NEXT）预留骨架

本目录为后续鸿蒙版本预留，遵循「**共享数据 + 共享规则 + 各端原生 UI**」策略：

- `shared-data/*.json` → 复制到 `entry/src/main/resources/rawfile/`，双端共用同一份法条、谎言题库、问候语与语录。
- `core/src/main/kotlin/com/amao/core/Domain.kt` → 纯 Kotlin 规则；后续可选 KMP 接入 HarmonyOS target，或用 ArkTS 按同等规则实现。
- `entry/src/main/ets/pages/Index.ets` → ArkTS 页面骨架，演示 rawfile JSON 读取与首页 / 气泡游戏的基本组件结构。

正式开发时请在 DevEco Studio 中新建 HarmonyOS NEXT 工程（Stage 模型，API 12+），把本目录的 `entry/src/main/ets` 与 `rawfile` 合入，并按 Android 版 `Theme.kt` 的配色还原 ArkUI 样式。
