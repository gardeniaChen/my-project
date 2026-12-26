# 更新与维护机制

回答三个问题：改代码时怎么即时生效、自己手机上怎么更新、别人用你的插件时怎么更新。

## 结论先看

| 场景 | 能自动吗 | 手段 |
| --- | --- | --- |
| 本机开发，改代码就生效 | ✅ | 软链接 + `npm run dev` + Hot Reload 插件 |
| 自己设备上更新 | ⚠️ 半自动 | Release 附件手动覆盖，或 BRAT |
| 别人用时自动更新 | ✅ | 只能进官方社区插件市场 |

Obsidian 对**未进入官方市场**的插件没有内建自动更新：它只是从 `.obsidian/plugins/<id>/` 读取 `main.js` 执行，没有轮询新版本的机制。所以“自动更新”本质上取决于你走哪条分发路径。

## 一、开发阶段：真正的热重载

### 1. 把应用目录挂到测试库

```bash
# macOS / Linux
ln -s /path/to/my-project/novelgraph /path/to/测试库/.obsidian/plugins/novelgraph
```

```bat
:: Windows（需开发者模式，或用目录联接）
mklink /J "C:\测试库\.obsidian\plugins\novelgraph" "C:\path\my-project\novelgraph"
```

用软链接而不是复制，构建产物就直接落在插件目录，永远不用再手动拷三个文件。

### 2. 开监听构建

```bash
cd my-project/novelgraph
npm run dev
```

esbuild 进入 watch 模式，改 `src` 下任何文件都会重新生成 `main.js`。

### 3. 装 Hot Reload 插件

社区插件 **Hot Reload**（仓库 `pjeby/hot-reload`）会监视 `main.js` 的修改时间，一变就卸载再加载插件。

于是链条变成：

```text
修改 .ts → 保存 → esbuild 重编译 → Hot Reload 重载 → 界面更新
```

不装它也行，改完用命令面板的 `Reload app without saving`（通常是 `Ctrl/Cmd + R`），但会闪一下。

### 注意：数据不会丢

`data.json`（你的目录设置、节点坐标）在插件目录里，重载或替换 `main.js` **不会**碰它。只要 `manifest.json` 的 `id` 不改，配置就一直跟着。

## 二、自己设备上的更新

### 方式 A：手动覆盖（最稳）

1. 仓库 **Releases** → 下载最新附件（或 Actions → Artifact）
2. 解压，拿 `main.js` / `manifest.json` / `styles.css`
3. 覆盖 `.obsidian/plugins/novelgraph/` 下同名文件（**不要删 `data.json`**）
4. Obsidian 里 `Reload app` 或重启

### 方式 B：插件内检查更新

命令面板执行 `NovelGraph: 检查更新`。它会请求：

```text
https://api.github.com/repos/gardeniaChen/my-project/releases
```

对比最新 tag 与本地 `manifest.version`，有新版本就弹通知并打开下载页。

- 只在手动执行时联网，不带任何本地内容
- 未登录的 GitHub API 每小时 60 次，自用完全够
- 仓库私有或没有 Release 时会直接告诉你原因

### 方式 C：BRAT（半自动）

装社区插件 **BRAT**（`TfTHacker/obsidian42-brat`），添加仓库。它从 GitHub Release 拉取更新，点一下就能装新版本。

**限制（重要）**：BRAT 传统上要求 `manifest.json` 在**仓库根目录**，而本插件在 `my-project/novelgraph/` 子目录。两种应对：

1. 先试 Release 附件方式（附件里确实有三个文件），部分版本能识别
2. 识别不了就把 NovelGraph 拆成独立公开仓库，`manifest.json` 放根目录

另外 BRAT 看的是仓库的 **latest release**。如果同一仓库还有其他应用也发版，可能拉错附件。多个应用共存时，建议一个插件一个仓库。

## 三、给别人用：只有市场一条路

进官方社区插件市场后，用户端才有真正的自动更新（Obsidian 会提示并一键升级）。

入场条件：

1. 插件仓库**公开**，`manifest.json` 在仓库根目录，`id` 全局唯一
2. Release 的 **tag 就是纯版本号**（`0.2.0`），附件挂 `main.js` / `manifest.json` / `styles.css`
3. 向 `obsidianmd/obsidian-releases` 提交 PR，把插件加进 `community-plugins.json`
4. 通过审核后上架

本仓库的 `release-novelgraph.yml` 同时支持两种 tag：

| tag 形式 | 用在哪 |
| --- | --- |
| `novelgraph-v0.2.0` | 多应用共存的仓库，避免和其他应用撞号 |
| `0.2.0` | 进市场必须用这种 |

### 为什么不自己做 updater

写一个“下载并覆盖自己”的逻辑看似可行，实际坑很多：

- 插件运行中写自己的 `main.js`，Windows 上会被文件锁拦住
- 手机端沙盒写权限不稳，沙盒路径也可能变
- 下载内容不校验就是供应链风险，校验就要维护签名/哈希
- 失败一次就是插件直接加载不了，用户得手动救

所以自研 updater 只在“确认没其他路”时才考虑，且必须先写磁盘备份再替换。

## 四、版本与兼容纪律

### 1. `id` 永远不能改

`"id": "novelgraph"` 是插件身份。改成别的，Obsidian 当成全新插件，用户原 `data.json` 全部丢失，还会两个插件并存。`name` 可以改，`id` 不行。

### 2. 加功能：新字段必须可选

```ts
// 好：旧笔记没这个字段也能跑
note?: string;
weight?: number;
```

新增的 Frontmatter 字段一律给默认值，不能要求作者回头批量改手稿。

### 3. 改 / 删功能：先兼容读，再移除

```text
v0.3.0  新增新字段，同时继续读旧字段
v0.4.0  旧字段标为弃用，读取时给 info 提示
v0.5.0  彻底移除旧字段读取，CHANGELOG 标 BREAKING CHANGE
```

中间至少留一个大版本，给用户时间迁移。

### 4. 发版必做的事

1. `npm version patch|minor|major`（同步 `manifest.json` 与 `versions.json`）
2. 写 `CHANGELOG.md` 的对应版本段
3. 打 tag 并推送，让 Actions 构建发布
4. 在自己的测试库装一遍新版本，确认旧数据能读

Release workflow 会卡两件事：**tag 与 manifest 版本不一致**、**CHANGELOG 里缺该版本段**（后者是警告）。

## 五、排查清单

| 现象 | 先查什么 |
| --- | --- |
| 装了不出现 | 目录名是否 `novelgraph`、三个文件是否同级、是否套了两层目录 |
| 提示 Failed to load plugin | 控制台报错；多半是 `main.js` 构建失败或 `manifest.json` 不是合法 JSON |
| 更新后设置丢了 | `data.json` 是否被删；`manifest.json` 的 `id` 是否被改 |
| 检查更新报 HTTP 404 | 仓库私有、或还没有 Release |
| 检查更新报 HTTP 403 | 同一 IP 请求次数超了免费额度，等一小时 |
| CI 构建红 | 看是 typecheck、build 还是产物自检那一步；本地先跑 `npm run build` |
