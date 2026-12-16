![vberAI · Cocos Creator MCP](docs/images/cocos-mcp.png)

<div align="center">

[简体中文](README.md) · [English](README.EN.md) · **繁體中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Português](README.pt.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Tiếng Việt](README.vi.md)

</div>

# 用 AI 操作 Cocos Creator

vberAI Cocos MCP 讓 AI 助理讀取場景、建立 UI、管理預製體、編輯動畫，並在編輯器內檢查結果。所有工具都能離線使用。點選「開啟 vberAI」，即可在預設瀏覽器中開啟 vberAI Studio。

**Cocos Creator 3.8+** · **16 個工具 · 226 項操作 · 8 個知識主題**

已在 macOS 的 Creator 3.8.6 實測兩種匯入方式與 16 個工具。3.8.1 已驗證內建執行環境載入與 MCP 通訊。其餘修補版本尚未逐一測試。

[完整工具表](docs/tools.md) · [vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)

## 其他 vberAI MCP 外掛程式

| GitHub 儲存庫 | 引擎版本 | 安裝方式 |
| --- | --- | --- |
| [Cocos Creator 2.x ↗](https://github.com/DaxianLee/cocos2x-mcp-server) | 2.4.x | 關閉 Creator，將安裝包中的 `cocos2x-mcp-server` 資料夾複製到專案的 `packages/`，再重新開啟專案。 |
| [Unity ↗](https://github.com/DaxianLee/unity-mcp-server) | 2022.3 LTS / Unity 6 | 在 **Package Manager → +** 選擇 **Add / Install package from tarball**，直接選取 `.tgz` 檔案，無須解壓縮。 |
| [Godot ↗](https://github.com/DaxianLee/godot-mcp) | 4.5+ | 將 `addons/godot_mcp` 複製到專案中的相同路徑，在 **專案設定 → 外掛程式** 中啟用。 |

## vberAI Studio · 同一座遊戲大廳，從古埃及到熱帶海島

想換主題又不想重排按鈕？將 PSD、Figma 設計稿或現有的 Cocos 預製體匯入 **vberAI Studio**，用 AI 重繪背景、圖示與按鈕。下方兩版保留相同的主要入口，呈現不同美術風格。

| 原版 · 古埃及 | Studio 換膚 · 熱帶海島 |
| :---: | :---: |
| [![原版 · 古埃及](static/studio/lobby-original.webp)](https://www.vberai.com/zh-CN/studio) | [![Studio 換膚 · 熱帶海島](static/studio/lobby-tropical.webp)](https://www.vberai.com/zh-CN/studio) |

**[用自己的遊戲介面試試 vberAI Studio ↗](https://www.vberai.com/zh-CN/studio)**

1. **在 Studio 製作美術**　逐層編輯、去背與換膚，還能製作序列幀動畫、配音和音效。匯出 Cocos 場景、預製體與美術資源。
2. **在 Creator 驗證互動**　請 Cocos MCP 檢查節點、資源參照與按鈕事件。下次改稿可將預製體帶回 Studio。

> 檢查加入房間與建立房間的點擊事件，列出缺失的資源參照，再擷取執行畫面。

[探索 vberAI 的 Cocos、Unity 與 Godot 工具 ↗](https://vberai.com/)

## 快速開始

**離線安裝**

從 [GitHub Releases](https://github.com/DaxianLee/cocos-mcp-server/releases) 下載符合系統的 ZIP，或依下方說明執行 `npm run package` 自行打包。套件已包含執行依賴，無須安裝 npm 或執行指令碼。

| OS | ZIP · v1.8.7 |
| --- | --- |
| Windows | `cocos-mcp-server-1.8.7-windows.zip` |
| Linux | `cocos-mcp-server-1.8.7-linux.zip` |
| macOS | `cocos-mcp-server-1.8.7-macos.zip` |
| 通用版 | `cocos-mcp-server-1.8.7-universal.zip` |

1. 在 Dashboard 開啟目標專案，選擇 **擴充功能 → 擴充功能管理員**。
   - **從資料夾安裝**。完整解壓縮到獨立資料夾，點左上角「匯入」旁的箭頭，選擇 **匯入擴充功能資料夾**，再選取直接包含 `package.json` 的目錄。
   - **也可直接匯入 ZIP**。點「匯入」選取原始壓縮檔。舊版介面使用 **專案 → ＋**。
2. 在 **已安裝的擴充功能** 中啟用 **vberAI · Cocos MCP**。確認重新安裝前請先備份舊版。

預設在開啟面板時向 vberAI 查詢版本，有新版時依面板語言取得更新日誌。外掛不傳送帳號、裝置識別碼或專案內容。在伺服器頁籤可關閉自動檢查或手動檢查更新。下載頁僅在點擊後開啟，離線時仍可使用 MCP 工具。

純畫面截圖需安裝 Chrome、Chromium 或 Edge。若 Creator 內建 Node 低於 18，請在 PATH 中提供 Node.js 18+。

<details>
<summary><strong>從原始碼安裝與打包</strong></summary>

安裝 [Node.js LTS](https://nodejs.org/en/download)（含 [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/)）及 [Git](https://git-scm.com/downloads)，重新開啟終端機。檢查版本後，在 **獨立的原始碼工作目錄** 執行指令。

Windows 選用 .msi，macOS 選用 .pkg，Linux 請依下載頁的發行版指示操作。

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

使用 `npm ci` 安裝鎖定的版本。新增或更新相依套件時改用 `npm install`。

在擴充套件目錄執行 `npm run package`，產生通用 ZIP、三個系統的 ZIP 與 SHA-256 校驗檔至 `releases/`，也可分別打包。

- [Windows](scripts/package-windows.ps1) · `npm run package:windows`
- [Linux](scripts/package-linux.sh) · `npm run package:linux`
- [macOS](scripts/package-macos.sh) · `npm run package:macos`
- 通用版 · `npm run package:universal`

打包後執行 `npm run test:packages`，檢查壓縮檔、安裝及舊版保護。

</details>

1. 在擴充管理員中啟用外掛，開啟 **vberAI · Cocos MCP** 面板。
   - **啟動伺服器** → `http://127.0.0.1:3000/mcp`. 如果連接埠被占用，請使用面板顯示的實際位址。
   - **一鍵設定** → Cursor, Windsurf, Trae CN, VS Code, Kiro, Qoder, Devin, Codex CLI.
2. **手動設定 (Claude CLI + Gemini CLI)** → Claude CLI, Gemini CLI.

自動設定僅維護本專案建立且未經修改的項目。舊版或手動設定會保留。請核對原位址，或使用面板產生的專案專屬名稱重新新增。

若 `settings/tool-manager.json` 無效，所有工具將停用。請在「工具管理」中重新選取。首次儲存時會在同一資料夾建立原始檔案的 `.bak` 備份。

<details>
<summary>Streamable HTTP · Cursor JSON / Codex TOML</summary>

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

開啟場景後，請 AI 先執行唯讀查詢。

> 使用 cocos_scene 讀取目前的場景階層，列出 Canvas 下所有含 Button 元件的節點路徑。先不要修改場景。

<p align="center">
  <img src="docs/images/panel-en.png" alt="vberAI · Cocos MCP" width="650">
</p>

## 連線與安全

預設僅限本機連線。區域網路模式不驗證呼叫端，請只在可信任的網路中啟用。部分操作會自動儲存場景，建議先備份專案。AI 用戶端可能需要網路。

- MCP → `http://127.0.0.1:3000/mcp`
- HTTP → `http://127.0.0.1:3000/health`
- [完整工具表](docs/tools.md) → `tools/list` · `cocos_knowledge` · `cocos_validate`

## 聯絡我，互相學習

我是 Aaron（李大仙）。歡迎透過微信或電子郵件，分享你在 Cocos 裡運用 AI 的經驗。

[**Aaron@vberai.com**](mailto:Aaron@vberai.com) · [查看「聯絡我」分頁](docs/images/contact-zh.png)

<img src="static/contact/wechat.jpg" width="264" alt="WeChat · Aaron (李大仙)">

## 使用條款

原始碼可供學習、交流和自行修改。專案程式碼與衍生程式碼禁止商用或轉售。

[vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)
