![vberAI · Cocos Creator MCP](docs/images/cocos-mcp.png)

<div align="center">

**简体中文** · [English](README.EN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Português](README.pt.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Tiếng Việt](README.vi.md)

</div>

# 用 AI 操作 Cocos Creator

**vberAI Cocos MCP** 把 AI 助手接到你正在编辑的项目。让它读取场景层级、搭建 UI、批量调整动画，再用快照检查结果。你可以在 Creator 里直接查看每一步的变化。

**Cocos Creator 3.8+**　·　**16 个工具**　·　**226 个操作**　·　**8 个知识主题**

在 macOS 上用 Creator 3.8.6 实测了两种导入方式和 16 个工具。3.8.1 已验证内置运行时加载与 MCP 通信。其他补丁版本尚未逐一实测。

[快速开始](#快速开始)　/　[完整工具表](docs/tools.md)　/　[常见问题](#常见问题)　/　[vberAI Studio ↗](https://www.vberai.com/zh-CN/studio)　/　[反馈问题 ↗](https://github.com/DaxianLee/cocos-mcp-server/issues)

> [!TIP]
> **所有工具均可离线运行。** 安装后直接启动本地 MCP 服务。点击面板右上角的「打开 vberAI」，即可在系统浏览器中访问 [vberAI Studio](https://www.vberai.com/zh-CN/studio)。

## 其他 vberAI MCP 插件

| GitHub 仓库 | 引擎版本 | 安装方式 |
| --- | --- | --- |
| [Cocos Creator 2.x ↗](https://github.com/DaxianLee/cocos2x-mcp-server) | 2.4.x | 关闭 Creator，将安装包中的 `cocos2x-mcp-server` 文件夹复制到项目的 `packages/`，再重新打开项目。 |
| [Unity ↗](https://github.com/DaxianLee/unity-mcp-server) | 2022.3 LTS / Unity 6 | 在 **Package Manager → +** 中选择 **Add / Install package from tarball**，直接选取 `.tgz` 文件，无需解压。 |
| [Godot ↗](https://github.com/DaxianLee/godot-mcp) | 4.5+ | 将 `addons/godot_mcp` 复制到项目中的同名路径，在 **项目设置 → 插件** 中启用。 |

## vberAI Studio · 同一个大厅，从古埃及到热带海岛

想给游戏换个主题，又不想把大厅的按钮重新摆一遍？在 **vberAI Studio** 导入 PSD、Figma 设计稿或已有的 Cocos 预制体，用 AI 重绘背景、图标和按钮。对比下图，两版大厅保留了相同的主要入口，画风却完全不同。

| 原版 · 古埃及 | Studio 换肤 · 热带海岛 |
| :---: | :---: |
| [![原版 · 古埃及](static/studio/lobby-original.webp)](https://www.vberai.com/zh-CN/studio) | [![Studio 换肤 · 热带海岛](static/studio/lobby-tropical.webp)](https://www.vberai.com/zh-CN/studio) |

**[用自己的游戏界面试试 vberAI Studio ↗](https://www.vberai.com/zh-CN/studio)**

1. **在 Studio 里完成美术**　按图层调整素材、抠图和换肤，还能制作序列帧动画、配音和音效。把满意的版本导出为 Cocos 场景、预制体和美术资源。
2. **在 Creator 里验证交互**　让 Cocos MCP 检查真实节点、资源引用和按钮事件。下一轮改稿还可以把场景或预制体带回 Studio 编辑。

> 检查大厅里“加入房间”和“创建房间”的点击事件，列出缺失的资源引用，再截一张运行画面。

[探索 vberAI 的 Cocos、Unity 和 Godot 工具 ↗](https://vberai.com/)

## 快速开始

### 1. 安装到项目

**离线安装**

从 [GitHub Releases](https://github.com/DaxianLee/cocos-mcp-server/releases) 下载对应系统的 ZIP，或按下方说明运行 `npm run package` 自行打包。安装包已含运行依赖，使用者无需安装 npm 或执行脚本。

| OS | ZIP · v1.8.7 |
| --- | --- |
| Windows | `cocos-mcp-server-1.8.7-windows.zip` |
| Linux | `cocos-mcp-server-1.8.7-linux.zip` |
| macOS | `cocos-mcp-server-1.8.7-macos.zip` |
| 通用版 | `cocos-mcp-server-1.8.7-universal.zip` |

1. 在 Dashboard 打开目标项目，进入 **扩展 → 扩展管理器**。
2. 选择以下一种方式导入。
   - **从扩展目录安装**。将 ZIP 完整解压到独立文件夹。点管理器左上角「导入」图标旁的下拉箭头，选择 **导入扩展文件夹**，选中直接包含 `package.json` 的目录。
   - **直接导入 ZIP**。点击「导入」图标选择原始压缩包，无需解压。旧版界面请用 **项目 → ＋**。
3. 在 **已安装扩展** 中确认 **vberAI · Cocos MCP** 已启用。若提示重新安装，请先确认已备份旧版。

默认在打开面板时向 vberAI 查询版本，有新版时按面板语言请求更新日志。插件不发送账号、设备标识或项目内容。在「服务器」中可关闭自动检查，或点击「检查更新」手动查看。下载页仅在点击后打开，断网不会影响 MCP 工具。

纯画面截图需要 Chrome、Chromium 或 Edge。Creator 内置 Node 低于 18 时，还需在 PATH 中提供 Node.js 18+。

<details>
<summary><strong>源码安装与打包</strong></summary>

安装 [Node.js LTS](https://nodejs.org/en/download)（含 [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/)）和 [Git](https://git-scm.com/downloads)，重新打开终端。先检查版本，再从 **独立的源码工作目录** 执行以下命令。

Windows 选用 .msi，macOS 选用 .pkg，Linux 按下载页选择对应发行版的安装方式。

```bash
node --version
npm --version
git --version

git clone https://github.com/DaxianLee/cocos-mcp-server.git
cd cocos-mcp-server
npm ci
npm run build
npm run package
```

首次安装用 `npm ci` 按锁文件还原依赖。需要新增或更新依赖时改用 `npm install`，无需重复执行两者。

通用 ZIP 同时含三套安装脚本。四份 ZIP 的扩展内容相同，使用扩展管理器导入时无需执行脚本。打包完成后，从 `releases/` 选择对应的 ZIP，按上方步骤在扩展管理器中导入。同目录提供 SHA-256 校验清单。也可以只打包一个系统。

- [Windows](scripts/package-windows.ps1) · `npm run package:windows`
- [Linux](scripts/package-linux.sh) · `npm run package:linux`
- [macOS](scripts/package-macos.sh) · `npm run package:macos`
- 通用版 · `npm run package:universal`

打包后运行 `npm run test:packages`，检查压缩包、安装过程和旧版保护。

</details>

<details>
<summary>从旧版本升级</summary>

先停服并关闭编辑器，备份旧扩展目录和项目的 `settings/`。将旧扩展移出 `extensions/` 后再安装，避免两个同名扩展同时加载。已有的端口和自动启动偏好会沿用。旧版的细分工具已合并到 `cocos_*` 工具，请在「工具管理」中核对启用状态，再刷新 AI 客户端的工具列表。

</details>

### 2. 启动并连接

1. 在 Creator 的扩展管理器中启用插件，打开 **扩展 → vberAI · Cocos MCP → 打开 MCP 面板**。
2. 点击 **启动服务器**。默认地址为 `http://127.0.0.1:3000/mcp`。端口被占用时，复制面板显示的实际地址。
3. 打开 **一键配置**，选择客户端。配置完成后，在客户端重新连接 MCP 服务。

| 客户端 | 连接方式 |
| --- | --- |
| Cursor、Windsurf、Trae CN、VS Code、Kiro、Qoder、Devin、Codex CLI | 在一键配置页添加到已有配置文件，也可以复制配置自行合并 |
| Claude CLI、Gemini CLI | 选择用户级或项目级，复制生成的命令到终端执行 |
| 其他支持 Streamable HTTP 的客户端 | 新增 HTTP 服务，填入面板提供的完整 `/mcp` 地址 |

自动配置只维护本项目创建且未经改动的条目。旧版或手工配置会保留。请核对原地址，或用面板生成的项目专属名称重新添加。

若 `settings/tool-manager.json` 无效，插件会停用所有工具。请在「工具管理」中重新选择。首次保存时，原文件会在同目录备份为 `.bak` 文件。

<details>
<summary>手动配置示例 · Cursor JSON / Codex TOML</summary>

将对应条目并入已有配置，保留其他服务。多个项目同时运行时，请分别设置名称和端口。

```json
{
  "mcpServers": {
    "cocos-creator": {
      "url": "http://127.0.0.1:3000/mcp"
    }
  }
}
```

```toml
[mcp_servers.cocos-creator]
url = "http://127.0.0.1:3000/mcp"
```

</details>

### 3. 先试一次只读查询

在 Creator 里打开一个场景，把下面这句话发给 AI 助手。

> 使用 cocos_scene 读取当前场景层级，找出 Canvas 下所有带 Button 组件的节点。按路径列出它们，先不要修改场景。

<p align="center">
  <img src="docs/images/panel-zh.png" alt="vberAI Cocos MCP 中文面板，离线模式下服务已启动，可复制连接地址、配置端口并管理工具" width="680">
</p>

## 从场景检查到 UI 搭建

| 想做什么 | 可以这样问 | 相关工具 |
| --- | --- | --- |
| 找到布局问题 | 检查结算页的按钮触控区和文字大小，列出没有分配图片的精灵。 | `cocos_scene` · `cocos_validate` · `cocos_view` |
| 搭建一个弹窗 | 在 Canvas 下新建暂停弹窗，包含标题、继续按钮和退出按钮。沿用项目里的字体。 | `cocos_builder` · `cocos_template` · `cocos_label` |
| 批量调整控件 | 找到选关页的关卡卡片，统一按钮尺寸并绑定已有的选关回调。 | `cocos_node` · `cocos_component` · `cocos_composite` |
| 排查丢失的图片 | 列出背包预制体依赖的贴图，检查是否有失效引用。 | `cocos_asset` · `cocos_prefab` |
| 验证动画效果 | 列出角色的 Spine 动画和皮肤，检查入场动画，再为当前场景截图。 | `cocos_animation` · `cocos_spine` · `cocos_capture` |
| 查组件与编辑器信息 | 查询 Label 的可用属性，再读取编辑器最近的报错。 | `cocos_knowledge` · `cocos_editor` |

[查看全部工具、操作名和源码入口 →](docs/tools.md)

<details>
<summary>开发者示例 · 用 JSON-RPC 查询 cc.Label 的属性</summary>

完成 MCP 初始化后，向面板的 `/mcp` 地址发送以下请求。知识库随插件分发，查询时无需访问外部服务。

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "cocos_knowledge",
    "arguments": { "topic": "component_properties", "query": "cc.Label" }
  }
}
```

大多数工具使用 `action` 选择操作，`cocos_knowledge` 使用 `topic`。调用 `tools/list` 可获取当前启用工具的参数定义。

</details>

<details>
<summary>面板导览 · 工具筛选、配置方案与客户端接入</summary>

在 **工具管理** 中按工具名或描述搜索。筛选后，「全选」和「取消全选」只影响当前结果。点击 **配置方案** 可以创建、导入和切换多套工具组合。

<img src="docs/images/tools-zh.png" width="680" alt="工具管理页，包含搜索、配置方案和 16 个工具的独立开关">

在 **一键配置** 中选择「自动配置」修改现有客户端配置，或选择「手动配置」复制 CLI 命令。将指针停在文件夹图标上，可先查看目标路径。

<img src="docs/images/clients-zh.png" width="680" alt="客户端配置页，包含本地服务地址、客户端列表、复制配置和打开配置按钮">

</details>

## 离线使用与项目安全

- **本地运行**。启动插件、调用工具和查询内置知识库均无需联网。你选择的 AI 客户端或模型可能需要联网。
- **默认仅本机可访问**。局域网开关会让同一网络中的其他设备也能操作编辑器。MCP 接口不验证调用者身份，请只在可信网络开启。
- **诊断日志**仅在内存中保留最近 500 条，停服后清空。读取 Creator 项目日志需要显式调用相应工具。
- **写入操作会改变项目**，部分操作会自动保存场景。建议先备份或使用版本控制，在「工具管理」中关闭用不到的工具。

## 常见问题

**客户端连不上？** 先在浏览器访问 [默认健康检查地址](http://127.0.0.1:3000/health)。如果面板显示其他端口，请相应替换。返回 `status: ok` 后，确认客户端连接的是 `/mcp`，传输方式为 Streamable HTTP。

**一键配置找不到文件？** 先在客户端创建配置文件，或使用「复制配置」手动合并。面板不会为未安装的客户端创建配置文件。

**需要截取纯游戏画面？** `cocos_capture` 的内容截图模式需要本机装有 Chrome、Chromium 或 Edge。项目没有 Web 构建时，首次截图会尝试调用 Creator 构建项目。

## 开发与验证

| 命令 | 用途 |
| --- | --- |
| `npm run build` / `npm run watch` | 编译 TypeScript 并校验工具定义，或启动持续编译 |
| `npm run build:prod` | 生成可读的 CommonJS 文件，省略源码映射 |
| `npm test` | 验证工具、本地 HTTP 通信、Studio 入口、面板语言和工具文档 |
| `npm run test:regression` | 验证组件知识与类型解析 |
| `npm run docs:tools` | 编译后按照工具定义更新目录 |

仅在专用测试项目内运行 `npm run test:online`。它会连接运行中的 Creator 并修改场景，可用 `MCP_PORT` 指定端口，用 `MCP_EXPECTED_PROJECT` 指定工程绝对路径。请先打开已保存且含 Canvas 的测试场景。

[服务入口](source/main.ts) · [MCP 通信](source/mcp-server.ts) · [工具注册](source/tools/cocos/cocos-tools.ts) · [界面源码](source/panels/default/index.ts)

## 联系我，互相学习

我是 Aaron（李大仙）。欢迎加微信或发邮件，聊聊你在 Cocos 里用 AI 解决了什么问题，还有哪些步骤值得一起改进。

[**Aaron@vberai.com**](mailto:Aaron@vberai.com) · [查看「联系我」选项卡](docs/images/contact-zh.png)

<img src="static/contact/wechat.jpg" width="264" alt="WeChat · Aaron (李大仙)">

## 关于项目

由 **LiDaxian 与 vberAI** 维护。请通过 [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues) 反馈问题，附上 Creator 版本、复现步骤和已去除个人信息的报错片段。

### 使用条款

本项目提供源代码，允许学习、交流和自行修改。项目代码及其衍生代码不得用于商业用途或转售。
