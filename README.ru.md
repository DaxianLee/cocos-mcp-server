![vberAI · Cocos Creator MCP](docs/images/cocos-mcp.png)

<div align="center">

[简体中文](README.md) · [English](README.EN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Português](README.pt.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Русский** · [Tiếng Việt](README.vi.md)

</div>

# Управляйте Cocos Creator через ИИ-ассистента

vberAI Cocos MCP подключает ассистента к открытому проекту. Изучайте иерархию сцен, создавайте интерфейсы, работайте с префабами и анимацией. Все инструменты доступны без интернета. Кнопка «Открыть vberAI» открывает vberAI Studio в браузере по умолчанию.

**Cocos Creator 3.8+** · **16 инструментов · 226 действий · 8 справочных тем**

В macOS на Creator 3.8.6 проверены оба способа импорта и все 16 инструментов. Для 3.8.1 проверены загрузка и связь MCP во встроенной среде. Остальные исправления отдельно не тестировались.

[Каталог инструментов](docs/tools.md) · [vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)

## Другие плагины MCP от vberAI

| Репозиторий GitHub | Версия движка | Установка |
| --- | --- | --- |
| [Cocos Creator 2.x ↗](https://github.com/DaxianLee/cocos2x-mcp-server) | 2.4.x | Закройте Creator, скопируйте распакованную папку `cocos2x-mcp-server` в каталог `packages/` проекта и снова откройте проект. |
| [Unity ↗](https://github.com/DaxianLee/unity-mcp-server) | 2022.3 LTS / Unity 6 | В меню **Package Manager → +** выберите **Add / Install package from tarball** и укажите файл `.tgz`, не распаковывая его. |
| [Godot ↗](https://github.com/DaxianLee/godot-mcp) | 4.5+ | Скопируйте `addons/godot_mcp` по тому же пути в проекте и включите плагин в разделе **Настройки проекта → Плагины**. |

## vberAI Studio · Одно лобби, два мира

Хотите сменить стиль, сохранив расположение кнопок? Импортируйте PSD, макет Figma или префаб Cocos в **vberAI Studio**. Перерисуйте фон, значки и кнопки с помощью ИИ.

| Исходный вариант · Древний Египет | После Studio · Тропический остров |
| :---: | :---: |
| [![Исходный вариант · Древний Египет](static/studio/lobby-original.webp)](https://www.vberai.com/zh-CN/studio) | [![После Studio · Тропический остров](static/studio/lobby-tropical.webp)](https://www.vberai.com/zh-CN/studio) |

**[Попробовать vberAI Studio на интерфейсе своей игры ↗](https://www.vberai.com/zh-CN/studio)**

1. **Создавайте в Studio**　Редактируйте слои, вырезайте спрайты, создавайте покадровую анимацию, озвучку и звуки. Экспортируйте сцены, префабы и графику для Cocos.
2. **Проверяйте в Creator**　Попросите Cocos MCP проверить узлы, ссылки и события кнопок. Для дальнейших правок верните префаб в Studio.

> Проверь обработчики входа и создания комнаты, перечисли недостающие ресурсы и сделай снимок запущенного лобби.

[Инструменты vberAI для Cocos, Unity и Godot ↗](https://vberai.com/)

## Быстрый старт

**Установка без сети**

Скачайте ZIP для своей системы из [GitHub Releases](https://github.com/DaxianLee/cocos-mcp-server/releases) или соберите его командой `npm run package`. Все зависимости включены. Для установки не нужны npm и скрипты.

| OS | ZIP · v1.8.7 |
| --- | --- |
| Windows | `cocos-mcp-server-1.8.7-windows.zip` |
| Linux | `cocos-mcp-server-1.8.7-linux.zip` |
| macOS | `cocos-mcp-server-1.8.7-macos.zip` |
| Универсальный | `cocos-mcp-server-1.8.7-universal.zip` |

1. Откройте проект в Dashboard и выберите **Extension → Extension Manager**.
   - **Импорт папки.** Распакуйте ZIP в отдельную папку. Нажмите стрелку рядом с Import в левом верхнем углу, выберите **Import Extension Folder** и укажите папку, в которой непосредственно лежит `package.json`.
   - **Импорт ZIP.** Нажмите Import и выберите исходный архив. В прежнем интерфейсе используйте **Project → +**.
2. Включите **vberAI · Cocos MCP** в **Installed Extensions**. Перед переустановкой сохраните копию предыдущей версии.

По умолчанию при открытии панели расширение проверяет наличие новой версии на vberAI и запрашивает список изменений на языке панели. Данные аккаунта, идентификатор устройства и содержимое проекта не передаются. На вкладке сервера можно отключить автопроверку или проверить обновления вручную. Страница загрузки открывается только по нажатию. MCP работает без интернета.

Для снимков игры нужен Chrome, Chromium или Edge. Если встроенная версия Node ниже 18, добавьте Node.js 18+ в PATH.

<details>
<summary><strong>Установка из исходников и сборка архивов</strong></summary>

Установите [Node.js LTS](https://nodejs.org/en/download) с [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/) и [Git](https://git-scm.com/downloads). Откройте терминал заново, проверьте версии и выполните команды из **отдельной папки для исходного кода**.

Выберите .msi для Windows, .pkg для macOS или инструкцию для вашего дистрибутива Linux.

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

Команда `npm ci` устанавливает зафиксированные версии. Для добавления или обновления зависимостей используйте `npm install`.

В каталоге расширения выполните `npm run package`, чтобы создать четыре ZIP и контрольные суммы SHA-256 в `releases/`, или выберите одну платформу.

- [Windows](scripts/package-windows.ps1) · `npm run package:windows`
- [Linux](scripts/package-linux.sh) · `npm run package:linux`
- [macOS](scripts/package-macos.sh) · `npm run package:macos`
- Универсальный · `npm run package:universal`

После сборки выполните `npm run test:packages` для проверки архивов, установки и защиты от перезаписи.

</details>

1. Включите плагин в менеджере расширений и откройте панель **vberAI · Cocos MCP**.
   - **Запустить сервер** → `http://127.0.0.1:3000/mcp`. Если порт занят, используйте адрес из панели.
   - **Быстрая настройка** → Cursor, Windsurf, Trae CN, VS Code, Kiro, Qoder, Devin, Codex CLI.
2. **Ручная настройка (Claude CLI + Gemini CLI)** → Claude CLI, Gemini CLI.

Автоматическая настройка управляет только неизменёнными записями этого проекта. Старые и отредактированные вручную записи сохраняются. Проверьте их адреса или добавьте запись с именем, предложенным на панели.

Если файл `settings/tool-manager.json` повреждён, все инструменты отключаются. Выберите их заново. При первом сохранении в той же папке появится резервная копия с расширением `.bak`.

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

Откройте сцену и начните с запроса без изменений.

> С помощью cocos_scene прочитай иерархию сцены. Перечисли пути узлов под Canvas с компонентом Button. Ничего не меняй.

<p align="center">
  <img src="docs/images/panel-en.png" alt="vberAI · Cocos MCP" width="650">
</p>

## Подключение и безопасность

По умолчанию доступны только локальные подключения. В режиме LAN сервер не проверяет клиентов. Включайте его только в доверенной сети. Некоторые операции автоматически сохраняют сцену. Сделайте резервную копию проекта. Клиенту ИИ может потребоваться интернет.

- MCP → `http://127.0.0.1:3000/mcp`
- HTTP → `http://127.0.0.1:3000/health`
- [Каталог инструментов](docs/tools.md) → `tools/list` · `cocos_knowledge` · `cocos_validate`

## Давайте учиться друг у друга

Я Аарон (李大仙). Напишите мне в WeChat или по электронной почте, как вы используете ИИ в Cocos.

[**Aaron@vberai.com**](mailto:Aaron@vberai.com) · [Посмотреть вкладку контактов](docs/images/contact-en.png)

<img src="static/contact/wechat.jpg" width="264" alt="WeChat · Aaron (李大仙)">

## Лицензия

Исходный код доступен для изучения, обсуждения и личных изменений. Коммерческое использование и перепродажа кода и его производных запрещены.

[vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)
