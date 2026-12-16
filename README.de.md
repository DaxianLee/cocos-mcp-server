![vberAI · Cocos Creator MCP](docs/images/cocos-mcp.png)

<div align="center">

[简体中文](README.md) · [English](README.EN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Português](README.pt.md) · [Français](README.fr.md) · **Deutsch** · [Русский](README.ru.md) · [Tiếng Việt](README.vi.md)

</div>

# Cocos Creator mit einem KI-Assistenten steuern

vberAI Cocos MCP verbindet den Assistenten mit dem geöffneten Projekt. Du kannst Szenen untersuchen, Oberflächen erstellen, Prefabs verwalten und Animationen bearbeiten. Alle Werkzeuge funktionieren offline. „vberAI öffnen“ öffnet vberAI Studio im Standardbrowser.

**Cocos Creator 3.8+** · **16 Werkzeuge · 226 Aktionen · 8 Wissensthemen**

Unter macOS wurden beide Importwege und alle 16 Werkzeuge in Creator 3.8.6 getestet. Für 3.8.1 wurden das Laden und die MCP-Kommunikation in der integrierten Laufzeit geprüft. Weitere Patchversionen wurden nicht einzeln getestet.

[Werkzeugkatalog](docs/tools.md) · [vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)

## Weitere MCP-Plugins von vberAI

| GitHub-Repository | Engine-Version | Installation |
| --- | --- | --- |
| [Cocos Creator 2.x ↗](https://github.com/DaxianLee/cocos2x-mcp-server) | 2.4.x | Schließe Creator, kopiere den entpackten Ordner `cocos2x-mcp-server` nach `packages/` im Projekt und öffne das Projekt erneut. |
| [Unity ↗](https://github.com/DaxianLee/unity-mcp-server) | 2022.3 LTS / Unity 6 | Wähle unter **Package Manager → +** die Option **Add / Install package from tarball** und öffne die `.tgz`-Datei, ohne sie zu entpacken. |
| [Godot ↗](https://github.com/DaxianLee/godot-mcp) | 4.5+ | Kopiere `addons/godot_mcp` an denselben Pfad im Projekt und aktiviere das Plugin unter **Projekteinstellungen → Plugins**. |

## vberAI Studio · Eine Lobby, zwei Welten

Ein neues Thema mit derselben Anordnung der Schaltflächen? Importiere eine PSD-Datei, einen Figma-Entwurf oder ein Cocos-Prefab in **vberAI Studio**. Gestalte Hintergrund, Symbole und Schaltflächen mit KI neu.

| Original · Altes Ägypten | Studio · Tropeninsel |
| :---: | :---: |
| [![Original · Altes Ägypten](static/studio/lobby-original.webp)](https://www.vberai.com/zh-CN/studio) | [![Studio · Tropeninsel](static/studio/lobby-tropical.webp)](https://www.vberai.com/zh-CN/studio) |

**[vberAI Studio mit deiner Spieloberfläche testen ↗](https://www.vberai.com/zh-CN/studio)**

1. **In Studio gestalten**　Bearbeite Ebenen, stelle Sprites frei und erstelle Bildfolgen, Stimmen und Effekte. Exportiere Szenen, Prefabs und Grafiken für Cocos.
2. **In Creator prüfen**　Lass Cocos MCP Knoten, Ressourcen und Klickereignisse prüfen. Für die nächste Änderung öffnest du das Prefab erneut in Studio.

> Prüfe die Klickereignisse für Raumbeitritt und Raumerstellung, liste fehlende Referenzen auf und erstelle einen Screenshot der laufenden Lobby.

[vberAI für Cocos, Unity und Godot entdecken ↗](https://vberai.com/)

## Schnellstart

**Offline installieren**

Lade die ZIP-Datei für dein System von [GitHub Releases](https://github.com/DaxianLee/cocos-mcp-server/releases) herunter oder erstelle sie mit `npm run package`. Die Abhängigkeiten sind enthalten. Für die Installation brauchst du weder npm noch ein Skript.

| OS | ZIP · v1.8.7 |
| --- | --- |
| Windows | `cocos-mcp-server-1.8.7-windows.zip` |
| Linux | `cocos-mcp-server-1.8.7-linux.zip` |
| macOS | `cocos-mcp-server-1.8.7-macos.zip` |
| Universal | `cocos-mcp-server-1.8.7-universal.zip` |

1. Öffne dein Projekt im Dashboard und gehe zu **Extension → Extension Manager**.
   - **Ordner importieren.** Entpacke die ZIP-Datei in einen eigenen Ordner. Klicke oben links auf den Pfeil neben Import und wähle **Import Extension Folder**. Wähle den Ordner, der `package.json` direkt enthält.
   - **ZIP direkt importieren.** Klicke auf Import und wähle die ursprüngliche ZIP-Datei. In älteren Ansichten verwende **Project → +**.
2. Aktiviere **vberAI · Cocos MCP** unter **Installed Extensions**. Sichere vor der Neuinstallation die alte Version.

Beim Öffnen prüft das Panel standardmäßig bei vberAI, ob ein Update vorliegt, und lädt gegebenenfalls die Versionshinweise in der gewählten Sprache. Konto, Gerätekennung und Projektdaten bleiben lokal. Im Server-Tab kannst du die automatische Prüfung ausschalten oder manuell nach Updates suchen. Die Downloadseite öffnet sich nur per Klick. MCP funktioniert offline.

Für Spielaufnahmen brauchst du Chrome, Chromium oder Edge. Bei einer integrierten Node-Version unter 18 muss Node.js 18+ im PATH stehen.

<details>
<summary><strong>Aus dem Quellcode installieren und paketieren</strong></summary>

Installiere [Node.js LTS](https://nodejs.org/en/download) mit [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/) und [Git](https://git-scm.com/downloads). Öffne das Terminal erneut, prüfe die Versionen und starte im **separaten Quellcodeverzeichnis**.

Wähle .msi für Windows, .pkg für macOS oder die Anleitung für deine Linux-Distribution.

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

Mit `npm ci` installierst du die festgelegten Versionen. Zum Hinzufügen oder Aktualisieren von Abhängigkeiten dient `npm install`.

Im Erweiterungsordner erstellt `npm run package` alle vier ZIP-Dateien und SHA-256-Prüfsummen in `releases/`. Du kannst auch nur eine Plattform wählen.

- [Windows](scripts/package-windows.ps1) · `npm run package:windows`
- [Linux](scripts/package-linux.sh) · `npm run package:linux`
- [macOS](scripts/package-macos.sh) · `npm run package:macos`
- Universal · `npm run package:universal`

Prüfe danach mit `npm run test:packages` die ZIP-Dateien, die Installation und den Schutz der alten Version.

</details>

1. Aktiviere die Erweiterung in der Erweiterungsverwaltung und öffne das Panel **vberAI · Cocos MCP**.
   - **Server starten** → `http://127.0.0.1:3000/mcp`. Ist der Port belegt, verwende die im Panel angezeigte Adresse.
   - **Schnellkonfig** → Cursor, Windsurf, Trae CN, VS Code, Kiro, Qoder, Devin, Codex CLI.
2. **Manuelle Konfig (Claude CLI + Gemini CLI)** → Claude CLI, Gemini CLI.

Die automatische Einrichtung verwaltet nur unveränderte Einträge dieses Projekts. Ältere und manuell bearbeitete Einträge bleiben erhalten. Prüfe deren Adressen oder verwende den vorgeschlagenen Projektnamen für einen neuen Eintrag.

Ist `settings/tool-manager.json` ungültig, bleiben alle Werkzeuge deaktiviert. Wähle sie erneut aus. Beim ersten Speichern wird eine `.bak`-Kopie im selben Ordner erstellt.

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

Öffne eine Szene und teste zunächst eine reine Leseabfrage.

> Lies mit cocos_scene die aktuelle Hierarchie. Liste alle Knotenpfade unter Canvas mit einer Button-Komponente auf. Lass die Szene unverändert.

<p align="center">
  <img src="docs/images/panel-en.png" alt="vberAI · Cocos MCP" width="650">
</p>

## Verbindung und Sicherheit

Der Server akzeptiert standardmäßig nur lokale Verbindungen. Im LAN erfolgt keine Prüfung der Clients. Aktiviere den Zugriff nur in vertrauenswürdigen Netzen. Einige Aktionen speichern Szenen automatisch. Sichere dein Projekt vorher. Der KI-Client benötigt eventuell Internetzugriff.

- MCP → `http://127.0.0.1:3000/mcp`
- HTTP → `http://127.0.0.1:3000/health`
- [Werkzeugkatalog](docs/tools.md) → `tools/list` · `cocos_knowledge` · `cocos_validate`

## Voneinander lernen

Ich bin Aaron (李大仙). Schreib mir über WeChat oder per E-Mail, wie du KI in Cocos einsetzt.

[**Aaron@vberai.com**](mailto:Aaron@vberai.com) · [Kontakt-Tab ansehen](docs/images/contact-en.png)

<img src="static/contact/wechat.jpg" width="264" alt="WeChat · Aaron (李大仙)">

## Lizenz

Du darfst den Quellcode zu Lernzwecken untersuchen, diskutieren und für den persönlichen Gebrauch ändern. Kommerzielle Nutzung und Weiterverkauf des Codes und seiner Ableitungen sind untersagt.

[vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)
