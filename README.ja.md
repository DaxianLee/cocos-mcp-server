![vberAI · Cocos Creator MCP](docs/images/cocos-mcp.png)

<div align="center">

[简体中文](README.md) · [English](README.EN.md) · [繁體中文](README.zh-TW.md) · **日本語** · [한국어](README.ko.md) · [Español](README.es.md) · [Português](README.pt.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Tiếng Việt](README.vi.md)

</div>

# AI アシスタントから Cocos Creator を操作

vberAI Cocos MCP は、編集中のプロジェクトを AI アシスタントに接続します。シーン階層の確認、UI の構築、プレハブの管理、アニメーションの編集が可能です。すべてのツールをオフラインで使用できます。「vberAI を開く」を選ぶと、既定のブラウザーで vberAI Studio が開きます。

**Cocos Creator 3.8+** · **16 ツール · 226 アクション · 8 つのナレッジトピック**

macOS の Creator 3.8.6 で両方の導入方法と 16 ツールを実機確認しました。3.8.1 では内蔵ランタイムでの読み込みと MCP 通信を確認しました。他のパッチ版は個別に検証していません。

[ツール一覧](docs/tools.md) · [vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)

## その他の vberAI MCP プラグイン

| GitHub リポジトリ | エンジンのバージョン | インストール方法 |
| --- | --- | --- |
| [Cocos Creator 2.x ↗](https://github.com/DaxianLee/cocos2x-mcp-server) | 2.4.x | Creator を閉じ、展開した `cocos2x-mcp-server` フォルダーをプロジェクトの `packages/` にコピーして、プロジェクトを開き直します。 |
| [Unity ↗](https://github.com/DaxianLee/unity-mcp-server) | 2022.3 LTS / Unity 6 | **Package Manager → +** で **Add / Install package from tarball** を選び、`.tgz` ファイルを展開せずに指定します。 |
| [Godot ↗](https://github.com/DaxianLee/godot-mcp) | 4.5+ | `addons/godot_mcp` をプロジェクト内の同じパスにコピーし、**プロジェクト設定 → プラグイン** で有効にします。 |

## vberAI Studio · 同じロビーを古代エジプトから南の島へ

ボタンの配置を保ったままテーマを変えたいときは、PSD、Figma のデザイン、既存の Cocos プレハブを **vberAI Studio** に取り込み、AI で背景やアイコン、ボタンを描き替えられます。

| 変更前 · 古代エジプト | Studio で変更後 · 南の島 |
| :---: | :---: |
| [![変更前 · 古代エジプト](static/studio/lobby-original.webp)](https://www.vberai.com/zh-CN/studio) | [![Studio で変更後 · 南の島](static/studio/lobby-tropical.webp)](https://www.vberai.com/zh-CN/studio) |

**[自分のゲーム UI で vberAI Studio を試す ↗](https://www.vberai.com/zh-CN/studio)**

1. **Studio で素材を制作**　レイヤー編集、切り抜き、着せ替えに加え、連番アニメーションや音声、効果音を作成。Cocos 用のシーン、プレハブ、画像を書き出せます。
2. **Creator で動作確認**　Cocos MCP でノード、素材の参照、ボタンイベントを確認。次の修正ではプレハブを Studio に戻せます。

> 入室と部屋作成のクリックイベントを確認し、参照切れを一覧にして、実行中のロビーを撮影して。

[vberAI の Cocos・Unity・Godot 向けツールを見る ↗](https://vberai.com/)

## クイックスタート

**オフラインでインストール**

[GitHub Releases](https://github.com/DaxianLee/cocos-mcp-server/releases) から OS 用の ZIP をダウンロードするか、下記の `npm run package` で作成します。依存関係は同梱されており、npm やインストールスクリプトは不要です。

| OS | ZIP · v1.8.7 |
| --- | --- |
| Windows | `cocos-mcp-server-1.8.7-windows.zip` |
| Linux | `cocos-mcp-server-1.8.7-linux.zip` |
| macOS | `cocos-mcp-server-1.8.7-macos.zip` |
| 共通版 | `cocos-mcp-server-1.8.7-universal.zip` |

1. Dashboard で対象プロジェクトを開き、**拡張機能 → 拡張機能マネージャー** を選びます。
   - **フォルダーからインストール**。専用フォルダーに ZIP を展開します。左上のインポートアイコン横の矢印から **Import Extension Folder** を選び、直下に `package.json` があるフォルダーを指定します。
   - **ZIP を直接取り込む場合**は、インポートアイコンから元の ZIP を選びます。旧画面では **Project → ＋** を使います。
2. インストール済みの一覧で **vberAI · Cocos MCP** を有効にします。再インストールの前に旧版をバックアップしてください。

既定ではパネルを開くと vberAI に更新を問い合わせ、新版がある場合はパネルの言語で変更履歴を取得します。アカウント、端末 ID、プロジェクトの内容は送信しません。サーバータブで自動確認を無効にしたり、手動で確認したりできます。ダウンロードページはクリック時のみ開きます。MCP はオフラインでも動作します。

ゲーム画面のみの撮影には Chrome、Chromium または Edge が必要です。Creator 内蔵の Node が 18 未満なら PATH に Node.js 18+ を追加してください。

<details>
<summary><strong>ソースからのインストールと配布用ビルド</strong></summary>

[npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/) を含む [Node.js LTS](https://nodejs.org/en/download) と [Git](https://git-scm.com/downloads) をインストールします。ターミナルを開き直してバージョンを確認し、**ソース用の独立した作業ディレクトリ** から実行します。

Windows では .msi、macOS では .pkg を選び、Linux では各ディストリビューションの手順に従ってください。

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

固定バージョンの復元には `npm ci`、依存パッケージの追加や更新には `npm install` を使います。

拡張機能のフォルダーで `npm run package` を実行すると、4 種類の ZIP と SHA-256 一覧が `releases/` に生成されます。個別の作成も可能です。

- [Windows](scripts/package-windows.ps1) · `npm run package:windows`
- [Linux](scripts/package-linux.sh) · `npm run package:linux`
- [macOS](scripts/package-macos.sh) · `npm run package:macos`
- 共通版 · `npm run package:universal`

作成後に `npm run test:packages` を実行すると、ZIP、インストール、上書き防止を検証できます。

</details>

1. 拡張機能マネージャーで有効にし、**vberAI · Cocos MCP** パネルを開きます。
   - **サーバー起動** → `http://127.0.0.1:3000/mcp`. ポートが使用中の場合は、パネルに表示されたアドレスを使用してください。
   - **クイック設定** → Cursor, Windsurf, Trae CN, VS Code, Kiro, Qoder, Devin, Codex CLI.
2. **手動設定 (Claude CLI + Gemini CLI)** → Claude CLI, Gemini CLI.

自動設定の対象は、このプロジェクトで作成し、変更していない項目のみです。旧版の項目や手動で編集した項目は残ります。接続先を確認するか、パネルが提案するプロジェクト固有の名前で追加してください。

`settings/tool-manager.json` が無効な場合、すべてのツールが停止します。ツールを選び直してください。初回保存時に同じフォルダーに元のファイルの `.bak` コピーを作成します。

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

シーンを開き、まずは読み取り専用の操作を試してください。

> cocos_scene で現在の階層を調べ、Canvas 配下で Button コンポーネントを持つノードのパスを一覧にしてください。シーンは変更しないでください。

<p align="center">
  <img src="docs/images/panel-en.png" alt="vberAI · Cocos MCP" width="650">
</p>

## 接続と安全性

初期設定ではローカル接続のみです。LAN 接続には認証がないため、信頼できるネットワークでのみ有効にしてください。一部の操作ではシーンが自動保存されます。事前にバックアップを取ってください。AI クライアントにはネット接続が必要な場合があります。

- MCP → `http://127.0.0.1:3000/mcp`
- HTTP → `http://127.0.0.1:3000/health`
- [ツール一覧](docs/tools.md) → `tools/list` · `cocos_knowledge` · `cocos_validate`

## 一緒に学びましょう

Aaron（李大仙）です。WeChat またはメールで、Cocos での AI 活用について情報交換しましょう。

[**Aaron@vberai.com**](mailto:Aaron@vberai.com) · [連絡先タブを見る](docs/images/contact-en.png)

<img src="static/contact/wechat.jpg" width="264" alt="WeChat · Aaron (李大仙)">

## ライセンス

学習、情報交換、個人での改変にソースコードを利用できます。本コードおよび派生コードの商用利用・再販売は禁止されています。

[vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)
