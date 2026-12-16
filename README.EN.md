![vberAI · Cocos Creator MCP](docs/images/cocos-mcp.png)

<div align="center">

[简体中文](README.md) · **English** · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Português](README.pt.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Tiếng Việt](README.vi.md)

</div>

# Control Cocos Creator from your AI assistant

**vberAI Cocos MCP** connects an AI assistant to the project open in Cocos Creator. Inspect a scene, build a UI hierarchy, edit animation keys and check the result with a screenshot, all inside the editor.

**Cocos Creator 3.8+**　·　**16 tools**　·　**226 actions**　·　**8 knowledge topics**

On macOS we tested both import paths and all 16 tools in Creator 3.8.6. We checked runtime loading and MCP communication on 3.8.1. Other patch releases have not been tested individually.

[Quick start](#quick-start)　/　[Tool reference](docs/tools.md)　/　[Troubleshooting](#troubleshooting)　/　[vberAI Studio ↗](https://www.vberai.com/zh-CN/studio)　/　[Report an issue ↗](https://github.com/DaxianLee/cocos-mcp-server/issues)

> [!TIP]
> **All tools run locally.** Start the MCP server directly after installation. Select **Open vberAI** in the top right of the panel to visit [vberAI Studio](https://www.vberai.com/zh-CN/studio) in your default browser.

## Other vberAI MCP plugins

| GitHub repository | Engine version | Installation |
| --- | --- | --- |
| [Cocos Creator 2.x ↗](https://github.com/DaxianLee/cocos2x-mcp-server) | 2.4.x | Close Creator. Copy `cocos2x-mcp-server` from the extracted package into the project’s `packages/` folder, then reopen the project. |
| [Unity ↗](https://github.com/DaxianLee/unity-mcp-server) | 2022.3 LTS / Unity 6 | In **Package Manager → +**, choose **Add / Install package from tarball** and select the `.tgz` file without extracting it. |
| [Godot ↗](https://github.com/DaxianLee/godot-mcp) | 4.5+ | Copy `addons/godot_mcp` to the same path in your project and enable it under **Project Settings → Plugins**. |

## vberAI Studio · One lobby, two worlds

Need a new theme without rebuilding the menu? Bring a PSD, a Figma design or an existing Cocos prefab into **vberAI Studio**. Redraw the backdrop, icons and buttons with AI. The same room controls work as the visual anchor for both designs below.

| Original · Ancient Egypt | Studio reskin · Tropical island |
| :---: | :---: |
| [![Original · Ancient Egypt](static/studio/lobby-original.webp)](https://www.vberai.com/zh-CN/studio) | [![Studio reskin · Tropical island](static/studio/lobby-tropical.webp)](https://www.vberai.com/zh-CN/studio) |

**[Try vberAI Studio with your own game UI ↗](https://www.vberai.com/zh-CN/studio)**

1. **Create in Studio**　Edit layers, cut out sprites, reskin the UI and create frame sequences, voices and sound effects. Export scenes, prefabs and art for Cocos.
2. **Check it in Creator**　Ask Cocos MCP to inspect nodes, asset references and button events. Bring the prefab back into Studio for the next art pass.

> Check the Join Room and Create Room click handlers, list missing asset references and capture a screenshot of the running lobby.

[Explore vberAI tools for Cocos, Unity and Godot ↗](https://vberai.com/)

## Quick start

### 1. Install in your project

**Offline installation**

Download the ZIP for your OS from [GitHub Releases](https://github.com/DaxianLee/cocos-mcp-server/releases) or build it with `npm run package` below. Runtime dependencies are bundled. No npm or installer script is required.

| OS | ZIP · v1.8.7 |
| --- | --- |
| Windows | `cocos-mcp-server-1.8.7-windows.zip` |
| Linux | `cocos-mcp-server-1.8.7-linux.zip` |
| macOS | `cocos-mcp-server-1.8.7-macos.zip` |
| Universal | `cocos-mcp-server-1.8.7-universal.zip` |

1. Open your project in Dashboard and choose **Extension → Extension Manager**.
   - **Install from a folder.** Extract the ZIP into its own folder. Open the arrow next to Import in the upper left, choose **Import Extension Folder** and select the folder directly containing `package.json`.
   - **Or import the ZIP.** Click Import and select the original ZIP. Older layouts use **Project → +**.
2. Check that **vberAI · Cocos MCP** is enabled under **Installed Extensions**. Back up the previous version before confirming a reinstall.

By default, opening the panel checks vberAI for a newer version and fetches release notes in the panel language when one is available. The extension sends no account, device ID or project data. In the Server tab you can turn off automatic checks or check manually. Only a click opens the download page. MCP tools work offline.

Content-only screenshots need Chrome, Chromium or Edge. If Creator embeds Node below 18, also put Node.js 18+ on PATH.

<details>
<summary><strong>Build from source</strong></summary>

Install [Node.js LTS](https://nodejs.org/en/download) with [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/) and install [Git](https://git-scm.com/downloads). Reopen your terminal, check the versions, then run the commands from a **separate source directory**.

Choose the .msi installer for Windows, .pkg for macOS or the instructions for your Linux distribution.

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

Use `npm ci` for the locked dependencies. Use `npm install` instead when adding or updating dependencies.

The universal ZIP contains all three installation scripts. All four ZIPs ship the same extension.

From the extension directory, run `npm run package` to create all four ZIPs and SHA-256 checksums in `releases/`, or build one platform below.

- [Windows](scripts/package-windows.ps1) · `npm run package:windows`
- [Linux](scripts/package-linux.sh) · `npm run package:linux`
- [macOS](scripts/package-macos.sh) · `npm run package:macos`
- Universal · `npm run package:universal`

After packaging, run `npm run test:packages` to check the ZIPs, installation and overwrite protection.

</details>

<details>
<summary>Upgrading from an earlier release</summary>

Stop the server and close Creator. Back up your extension and project settings, then move the previous copy outside `extensions/` before installing. Your port and auto-start preferences carry over. Earlier tools are grouped under the new `cocos_*` names. Review the Tools tab and refresh the client's tool list.

</details>

### 2. Start the server and connect

1. Enable the plugin in Extension Manager. Open **Extensions → vberAI · Cocos MCP → Open MCP Panel**.
2. Click **Start Server**. The default endpoint is `http://127.0.0.1:3000/mcp`. If that port is busy, copy the address shown in the panel.
3. Open **Quick setup**, choose a client and reconnect its MCP session.

| Client | Connection |
| --- | --- |
| Cursor, Windsurf, Trae CN, VS Code, Kiro, Qoder, Devin, Codex CLI | Add the server to an existing configuration file or copy the entry for a manual merge |
| Claude CLI, Gemini CLI | Select user or project scope and run the generated command in your terminal |
| Other Streamable HTTP clients | Add an HTTP server with the full `/mcp` address from the panel |

Automatic setup only manages unchanged entries created by this project. Older or manually edited entries are preserved. Check their addresses or add a new entry with the project name suggested in the panel.

If `settings/tool-manager.json` is invalid, all tools start disabled. Select the tools you need in Tools. The first save creates a `.bak` copy of the original in the same folder.

<details>
<summary>Manual setup · Cursor JSON / Codex TOML</summary>

Merge the relevant entry into your existing configuration. Use separate names and ports for concurrent projects.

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

### 3. Try a read-only request

Open a scene in Creator and ask your assistant the following.

> Use cocos_scene to inspect the current hierarchy. List the paths of all nodes under Canvas with a Button component. Leave the scene unchanged.

<p align="center">
  <img src="docs/images/panel-en.png" alt="The vberAI Cocos MCP panel running offline with a local URL, port settings and tool controls" width="680">
</p>

## Workflows

| Task | Example prompt | Tools |
| --- | --- | --- |
| Audit a layout | Flag small buttons, hard-to-read labels and sprites with missing images on the results screen. | `cocos_scene` · `cocos_validate` · `cocos_view` |
| Build a menu | Create a pause dialog under Canvas with a title, Resume and Exit buttons. Use the project's font. | `cocos_builder` · `cocos_template` · `cocos_label` |
| Edit in bulk | Match the button sizes on the level cards and bind the existing level selection handler. | `cocos_node` · `cocos_component` · `cocos_composite` |
| Trace missing images | List textures used by the inventory prefab and check for broken references. | `cocos_asset` · `cocos_prefab` |
| Check animation | List the character's Spine skins and animations, inspect the entrance clip and take a screenshot. | `cocos_animation` · `cocos_spine` · `cocos_capture` |
| Debug a label | Look up available Label properties and read the latest editor errors. | `cocos_knowledge` · `cocos_editor` |

[Browse all tools, actions and implementations →](docs/tools.md)

<details>
<summary>JSON-RPC example · Look up cc.Label properties</summary>

After MCP initialization, send this request to `/mcp`. The reference ships with the plugin.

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

Most tools use `action`. The knowledge tool uses `topic`. Call `tools/list` for the input schemas currently enabled in your project.

</details>

<details>
<summary>Panel guide · Tools, profiles and client setup</summary>

Search by tool name or description in **Tools**. With a search active, bulk changes affect the results only. Select **Profiles** to create, import or switch between saved sets.

<img src="docs/images/tools-en.png" width="680" alt="Tools tab showing all 16 tools, search and per-tool switches">

Use **Quick setup → Automatic** for existing client files or **Manual** for CLI commands. Hover over the folder button to see the destination path before opening a file.

<img src="docs/images/clients-en.png" width="680" alt="Client setup with the server address, supported editors, copy and open controls">

</details>

## Offline use and project safety

- **Local operation.** Startup, editor tools and the bundled reference work offline. Your AI client or model may need an internet connection.
- **Loopback by default.** LAN access lets other devices operate the editor. The MCP endpoint does not authenticate callers. Only enable LAN access on a trusted network.
- **Diagnostics.** Cocos MCP keeps up to 500 entries in memory and clears them when stopped. It reads Creator project logs only when a tool requests them.
- **Project changes.** Some actions save the scene automatically. Back up your work or use version control, and disable unneeded tools in Tools.

## Troubleshooting

**Can’t connect?** Check [server health](http://127.0.0.1:3000/health), substituting the port shown in the panel. Once it returns `status: ok`, confirm that your client uses Streamable HTTP and the `/mcp` endpoint.

**Missing client configuration?** Create a configuration file in the client first or merge the copied entry manually. The extension skips missing files.

**Need a game-only screenshot?** Content capture requires a local Chrome, Chromium or Edge installation. If there is no web build yet, the first capture attempts a Creator build.

## Development

| Command | Purpose |
| --- | --- |
| `npm run build` / `npm run watch` | Compile and validate schemas, or watch for changes |
| `npm run build:prod` | Compile readable CommonJS without source maps |
| `npm test` | Check tools, loopback HTTP, the Studio link, panel languages and the catalogue |
| `npm run test:regression` | Check component knowledge and type parsing |
| `npm run docs:tools` | Regenerate the tool reference after building |

Run `npm run test:online` only in a disposable test project. It changes the active scene in a running editor. Open a saved test scene containing a Canvas. Set `MCP_PORT` to choose the port and `MCP_EXPECTED_PROJECT` to the absolute project path to guard against changes to another project.

[Extension entry](source/main.ts) · [MCP transport](source/mcp-server.ts) · [Tool registry](source/tools/cocos/cocos-tools.ts) · [Panel](source/panels/default/index.ts)

## Let’s learn together

I’m Aaron (李大仙). Scan the WeChat code or email me. I’d love to hear how you use AI in Cocos and which steps still take too long.

[**Aaron@vberai.com**](mailto:Aaron@vberai.com) · [Preview the Contact me tab](docs/images/contact-en.png)

<img src="static/contact/wechat.jpg" width="264" alt="WeChat · Aaron (李大仙)">

## About the project

Maintained by **LiDaxian and vberAI**. When reporting a problem in [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues), include your Creator version, steps to reproduce and a short error excerpt with personal information removed.

### License

The source is available for study, discussion and personal modification. Commercial use and resale of the code or derivative works are prohibited.
