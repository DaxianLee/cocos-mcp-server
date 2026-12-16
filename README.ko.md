![vberAI · Cocos Creator MCP](docs/images/cocos-mcp.png)

<div align="center">

[简体中文](README.md) · [English](README.EN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · **한국어** · [Español](README.es.md) · [Português](README.pt.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Tiếng Việt](README.vi.md)

</div>

# AI 도우미로 Cocos Creator 제어하기

vberAI Cocos MCP로 현재 프로젝트의 씬 구조를 살펴보고 UI를 만들거나 프리팹과 애니메이션을 편집할 수 있습니다. 모든 도구를 오프라인으로 사용할 수 있습니다. ‘vberAI 열기’를 선택하면 기본 브라우저에서 vberAI Studio가 열립니다.

**Cocos Creator 3.8+** · **도구 16개 · 작업 226개 · 지식 주제 8개**

macOS용 Creator 3.8.6에서 두 가지 설치 방법과 도구 16개를 테스트했습니다. 3.8.1에서는 내장 런타임 로딩과 MCP 통신을 확인했습니다. 다른 패치 버전은 개별적으로 테스트하지 않았습니다.

[도구 목록](docs/tools.md) · [vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)

## 다른 vberAI MCP 플러그인

| GitHub 저장소 | 엔진 버전 | 설치 방법 |
| --- | --- | --- |
| [Cocos Creator 2.x ↗](https://github.com/DaxianLee/cocos2x-mcp-server) | 2.4.x | Creator를 닫고 압축을 푼 `cocos2x-mcp-server` 폴더를 프로젝트의 `packages/`에 복사한 다음 프로젝트를 다시 엽니다. |
| [Unity ↗](https://github.com/DaxianLee/unity-mcp-server) | 2022.3 LTS / Unity 6 | **Package Manager**에서 **+** 버튼을 누르고 **Add / Install package from tarball**을 선택한 다음 `.tgz` 파일을 압축 해제 없이 지정합니다. |
| [Godot ↗](https://github.com/DaxianLee/godot-mcp) | 4.5+ | `addons/godot_mcp`를 프로젝트의 같은 경로에 복사한 뒤 **프로젝트 설정 → 플러그인**에서 활성화합니다. |

## vberAI Studio · 같은 로비를 고대 이집트에서 열대 섬으로

버튼 배치는 그대로 두고 테마를 바꿔 보세요. PSD, Figma 디자인 또는 기존 Cocos 프리팹을 **vberAI Studio**로 가져와 AI로 배경과 아이콘, 버튼을 다시 그릴 수 있습니다.

| 원본 · 고대 이집트 | Studio 적용 · 열대 섬 |
| :---: | :---: |
| [![원본 · 고대 이집트](static/studio/lobby-original.webp)](https://www.vberai.com/zh-CN/studio) | [![Studio 적용 · 열대 섬](static/studio/lobby-tropical.webp)](https://www.vberai.com/zh-CN/studio) |

**[내 게임 UI로 vberAI Studio 체험하기 ↗](https://www.vberai.com/zh-CN/studio)**

1. **Studio에서 아트 제작**　레이어 편집과 배경 제거, 스킨 변경부터 프레임 애니메이션, 음성, 효과음까지 제작하고 Cocos 씬, 프리팹, 이미지로 내보내세요.
2. **Creator에서 동작 확인**　Cocos MCP로 노드, 에셋 참조와 버튼 이벤트를 검사하세요. 다음 수정 때는 프리팹을 Studio로 다시 가져올 수 있습니다.

> 방 참가와 방 만들기 버튼의 클릭 이벤트를 확인하고 누락된 에셋 참조를 나열한 다음 실행 화면을 캡처해 줘.

[Cocos, Unity, Godot용 vberAI 도구 보기 ↗](https://vberai.com/)

## 빠른 시작

**오프라인 설치**

[GitHub Releases](https://github.com/DaxianLee/cocos-mcp-server/releases) 에서 운영체제에 맞는 ZIP을 받거나 아래의 `npm run package` 명령으로 빌드하세요. 실행에 필요한 패키지가 포함되어 있어 npm이나 설치 스크립트가 필요 없습니다.

| OS | ZIP · v1.8.7 |
| --- | --- |
| Windows | `cocos-mcp-server-1.8.7-windows.zip` |
| Linux | `cocos-mcp-server-1.8.7-linux.zip` |
| macOS | `cocos-mcp-server-1.8.7-macos.zip` |
| 공용 | `cocos-mcp-server-1.8.7-universal.zip` |

1. Dashboard에서 프로젝트를 열고 **확장 → 확장 관리자**로 이동하세요.
   - **폴더로 설치**하려면 ZIP을 별도 폴더에 풉니다. 왼쪽 위 가져오기 아이콘 옆 화살표에서 **Import Extension Folder**를 선택하고 `package.json` 파일이 바로 보이는 폴더를 지정하세요.
   - **ZIP을 직접 가져오려면** 가져오기 아이콘을 눌러 원본 ZIP을 선택하세요. 이전 화면에서는 **Project → ＋**를 사용하세요.
2. 설치된 확장 목록에서 **vberAI · Cocos MCP** 를 활성화하세요. 재설치 전에 기존 버전을 백업하세요.

기본적으로 패널을 열 때 vberAI에서 새 버전을 확인하고 새 버전이 있으면 패널 언어로 변경 내역을 요청합니다. 계정, 기기 ID, 프로젝트 내용은 전송하지 않습니다. 서버 탭에서 자동 확인을 끄거나 수동으로 확인할 수 있습니다. 다운로드 페이지는 클릭할 때만 열립니다. MCP 도구는 오프라인에서도 작동합니다.

게임 화면만 캡처하려면 Chrome, Chromium 또는 Edge가 필요합니다. Creator 내장 Node가 18 미만이면 PATH에 Node.js 18+를 추가하세요.

<details>
<summary><strong>소스 설치와 패키징</strong></summary>

[npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/)이 포함된 [Node.js LTS](https://nodejs.org/en/download)와 [Git](https://git-scm.com/downloads)을 설치하세요. 터미널을 다시 열어 버전을 확인한 뒤 **별도의 소스 작업 폴더**에서 실행하세요.

Windows는 .msi, macOS는 .pkg를 선택하고 Linux는 배포판 안내를 따르세요.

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

잠긴 버전은 `npm ci`로 설치하세요. 의존성을 추가하거나 업데이트할 때는 `npm install`을 사용하세요.

확장 폴더에서 `npm run package`를 실행하면 `releases/`에 공용 ZIP 및 세 운영체제용 ZIP과 SHA-256 목록이 생성됩니다. 개별 패키징도 가능합니다.

- [Windows](scripts/package-windows.ps1) · `npm run package:windows`
- [Linux](scripts/package-linux.sh) · `npm run package:linux`
- [macOS](scripts/package-macos.sh) · `npm run package:macos`
- 공용 · `npm run package:universal`

패키징 후 `npm run test:packages` 명령으로 ZIP, 설치 및 덮어쓰기 방지를 확인하세요.

</details>

1. 확장 관리자에서 플러그인을 활성화하고 **vberAI · Cocos MCP** 패널을 여세요.
   - **서버 시작** → `http://127.0.0.1:3000/mcp`. 포트가 사용 중이면 패널에 표시된 실제 주소를 사용하세요.
   - **빠른 설정** → Cursor, Windsurf, Trae CN, VS Code, Kiro, Qoder, Devin, Codex CLI.
2. **수동 구성 (Claude CLI + Gemini CLI)** → Claude CLI, Gemini CLI.

자동 설정은 이 프로젝트에서 생성하고 수정하지 않은 항목만 관리합니다. 이전 버전의 항목과 직접 편집한 항목은 유지됩니다. 주소를 확인하거나 패널에서 제안하는 프로젝트별 이름으로 새 항목을 추가하세요.

`settings/tool-manager.json`이 올바르지 않으면 모든 도구가 꺼집니다. 필요한 도구를 다시 선택하세요. 처음 저장할 때 같은 폴더에 원본의 `.bak` 사본이 생성됩니다.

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

씬을 연 뒤 AI 도우미에게 읽기 전용 작업을 요청해 보세요.

> cocos_scene으로 현재 씬 계층을 확인하고 Canvas 아래에서 Button 컴포넌트가 있는 노드의 경로를 나열해 줘. 씬은 변경하지 마.

<p align="center">
  <img src="docs/images/panel-en.png" alt="vberAI · Cocos MCP" width="650">
</p>

## 연결과 안전

기본 설정은 로컬 연결만 허용합니다. LAN 모드에서는 호출자를 인증하지 않으므로 신뢰할 수 있는 네트워크에서만 사용하세요. 일부 작업은 씬을 자동 저장하므로 프로젝트를 먼저 백업하세요. AI 클라이언트는 인터넷 연결이 필요할 수 있습니다.

- MCP → `http://127.0.0.1:3000/mcp`
- HTTP → `http://127.0.0.1:3000/health`
- [도구 목록](docs/tools.md) → `tools/list` · `cocos_knowledge` · `cocos_validate`

## 함께 배워요

Aaron(李大仙)입니다. WeChat이나 이메일로 Cocos에서 AI를 활용한 경험을 나눠 주세요.

[**Aaron@vberai.com**](mailto:Aaron@vberai.com) · [연락하기 탭 보기](docs/images/contact-en.png)

<img src="static/contact/wechat.jpg" width="264" alt="WeChat · Aaron (李大仙)">

## 라이선스

학습, 정보 교류 및 개인적인 수정을 위해 소스 코드를 사용할 수 있습니다. 이 프로젝트의 코드와 파생 코드는 상업적 사용 및 재판매가 금지됩니다.

[vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)
