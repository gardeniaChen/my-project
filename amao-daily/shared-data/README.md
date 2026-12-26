# 共享数据层（shared-data）

Android 与后续鸿蒙版本共用同一份 JSON 内容，避免双端文案与题库分叉：

| 文件 | 用途 | Android 读取位置 | 鸿蒙读取位置 |
|---|---|---|---|
| `greetings.json` | 分时段问候语 | `assets/` | `resources/rawfile/` |
| `quotes.json` | 暖心语录 / 弹幕 | `assets/` | `resources/rawfile/` |
| `laws.json` | 每日法条 | `assets/` | `resources/rawfile/` |
| `myths.json` | 「戳破会计的谎言」题库 | `assets/` | `resources/rawfile/` |
| `wordcloud.json` | 「会计词云」分组词库（词 / 字号权重 / 注解） | `assets/` | `resources/rawfile/` |

同步方式：构建前将本目录的 JSON 复制到 `app/src/main/assets/` 与 `harmonyos/entry/src/main/resources/rawfile/`，也可在 CI 中自动同步。

业务规则（概览统计、气泡排布、时段问候）位于 `core/src/main/kotlin/com/amao/core/Domain.kt`，为纯 Kotlin，未来可通过 KMP 直接复用或由 ArkTS 按同一规则实现。
