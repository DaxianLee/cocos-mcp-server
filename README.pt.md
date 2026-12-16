![vberAI · Cocos Creator MCP](docs/images/cocos-mcp.png)

<div align="center">

[简体中文](README.md) · [English](README.EN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · **Português** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Tiếng Việt](README.vi.md)

</div>

# Controle o Cocos Creator com seu assistente de IA

O vberAI Cocos MCP conecta o assistente ao projeto aberto para inspecionar cenas, criar interfaces, gerenciar prefabs e editar animações. Todas as ferramentas funcionam offline. “Abrir vberAI” abre o vberAI Studio no navegador padrão.

**Cocos Creator 3.8+** · **16 ferramentas · 226 ações · 8 tópicos de referência**

No macOS, testamos os dois métodos de importação e as 16 ferramentas no Creator 3.8.6. Na versão 3.8.1, verificamos o carregamento e a comunicação MCP no ambiente integrado. As outras versões de manutenção não foram testadas individualmente.

[Catálogo de ferramentas](docs/tools.md) · [vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)

## Outros plugins MCP da vberAI

| Repositório no GitHub | Versão do motor | Instalação |
| --- | --- | --- |
| [Cocos Creator 2.x ↗](https://github.com/DaxianLee/cocos2x-mcp-server) | 2.4.x | Feche o Creator, copie a pasta extraída `cocos2x-mcp-server` para `packages/` no projeto e abra o projeto novamente. |
| [Unity ↗](https://github.com/DaxianLee/unity-mcp-server) | 2022.3 LTS / Unity 6 | Em **Package Manager → +**, escolha **Add / Install package from tarball** e selecione o arquivo `.tgz` sem descompactá-lo. |
| [Godot ↗](https://github.com/DaxianLee/godot-mcp) | 4.5+ | Copie `addons/godot_mcp` para o mesmo caminho no projeto e ative o plugin em **Configurações do projeto → Plugins**. |

## vberAI Studio · Um lobby, dois mundos

Quer mudar o tema sem reposicionar os botões? Importe um PSD, um layout do Figma ou um prefab do Cocos no **vberAI Studio**. Use IA para redesenhar o fundo, os ícones e os botões.

| Original · Egito Antigo | Com Studio · Ilha tropical |
| :---: | :---: |
| [![Original · Egito Antigo](static/studio/lobby-original.webp)](https://www.vberai.com/zh-CN/studio) | [![Com Studio · Ilha tropical](static/studio/lobby-tropical.webp)](https://www.vberai.com/zh-CN/studio) |

**[Experimente o vberAI Studio com a interface do seu jogo ↗](https://www.vberai.com/zh-CN/studio)**

1. **Crie no Studio**　Edite camadas, recorte sprites e crie animações quadro a quadro, vozes e efeitos sonoros. Exporte cenas, prefabs e imagens para o Cocos.
2. **Teste no Creator**　Peça ao Cocos MCP para conferir nós, referências e eventos dos botões. Na próxima revisão, abra o prefab novamente no Studio.

> Confira os cliques em Entrar e Criar sala, liste as referências ausentes e capture a tela do lobby em execução.

[Conheça o vberAI para Cocos, Unity e Godot ↗](https://vberai.com/)

## Primeiros passos

**Instalação offline**

Baixe o ZIP para seu sistema em [GitHub Releases](https://github.com/DaxianLee/cocos-mcp-server/releases) ou crie-o com `npm run package`. As dependências já estão incluídas. A instalação dispensa npm e scripts.

| OS | ZIP · v1.8.7 |
| --- | --- |
| Windows | `cocos-mcp-server-1.8.7-windows.zip` |
| Linux | `cocos-mcp-server-1.8.7-linux.zip` |
| macOS | `cocos-mcp-server-1.8.7-macos.zip` |
| Universal | `cocos-mcp-server-1.8.7-universal.zip` |

1. Abra o projeto no Dashboard e acesse **Extension → Extension Manager**.
   - **Importar a pasta.** Extraia o ZIP em uma pasta separada. No canto superior esquerdo, abra a seta ao lado de Import, escolha **Import Extension Folder** e selecione a pasta que contém `package.json` diretamente.
   - **Importar o ZIP.** Clique em Import e selecione o ZIP original. Em interfaces anteriores, use **Project → +**.
2. Ative **vberAI · Cocos MCP** em **Installed Extensions**. Faça uma cópia da versão anterior antes de confirmar a reinstalação.

Por padrão, ao abrir o painel, a extensão consulta a vberAI e solicita as notas de uma nova versão no idioma do painel. A extensão não envia informações de conta, ID do dispositivo nem conteúdo do projeto. Na aba Servidor, você pode desativar a verificação automática ou verificar manualmente. A página de download só abre com um clique. O MCP funciona offline.

A captura do jogo requer Chrome, Chromium ou Edge. Se o Node do Creator for anterior à versão 18, inclua Node.js 18+ no PATH.

<details>
<summary><strong>Instalação pelo código e empacotamento</strong></summary>

Instale [Node.js LTS](https://nodejs.org/en/download) com [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/) e [Git](https://git-scm.com/downloads). Reabra o terminal, confira as versões e execute os comandos em uma **pasta separada para o código-fonte**.

Escolha .msi no Windows, .pkg no macOS ou as instruções da sua distribuição Linux.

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

Use `npm ci` para instalar as versões fixadas ou `npm install` para adicionar ou atualizar dependências.

Execute `npm run package` na pasta da extensão para gerar os quatro ZIPs e as somas SHA-256 em `releases/`, ou escolha uma plataforma.

- [Windows](scripts/package-windows.ps1) · `npm run package:windows`
- [Linux](scripts/package-linux.sh) · `npm run package:linux`
- [macOS](scripts/package-macos.sh) · `npm run package:macos`
- Universal · `npm run package:universal`

Após gerar os pacotes, execute `npm run test:packages` para verificar os ZIPs, a instalação e a proteção da versão anterior.

</details>

1. Ative a extensão no gerenciador e abra o painel **vberAI · Cocos MCP**.
   - **Iniciar servidor** → `http://127.0.0.1:3000/mcp`. Se a porta estiver ocupada, use o endereço exibido no painel.
   - **Config rápida** → Cursor, Windsurf, Trae CN, VS Code, Kiro, Qoder, Devin, Codex CLI.
2. **Config manual (Claude CLI + Gemini CLI)** → Claude CLI, Gemini CLI.

A configuração automática gerencia apenas entradas criadas por este projeto que continuam inalteradas. Entradas antigas ou editadas manualmente são preservadas. Confira os endereços ou adicione uma entrada com o nome sugerido no painel.

Se `settings/tool-manager.json` for inválido, todas as ferramentas serão desativadas. Selecione-as novamente. Ao salvar pela primeira vez, uma cópia `.bak` do original será criada na mesma pasta.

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

Abra uma cena e teste esta consulta somente de leitura.

> Use cocos_scene para ler a hierarquia atual. Liste os caminhos dos nós em Canvas com o componente Button. Mantenha a cena intacta.

<p align="center">
  <img src="docs/images/panel-en.png" alt="vberAI · Cocos MCP" width="650">
</p>

## Conexão e segurança

Por padrão, o servidor aceita apenas conexões locais. O acesso via LAN não autentica os clientes. Ative-o apenas em redes confiáveis. Algumas operações salvam a cena automaticamente. Faça um backup antes de editar. O cliente de IA pode precisar de internet.

- MCP → `http://127.0.0.1:3000/mcp`
- HTTP → `http://127.0.0.1:3000/health`
- [Catálogo de ferramentas](docs/tools.md) → `tools/list` · `cocos_knowledge` · `cocos_validate`

## Vamos aprender juntos

Sou Aaron (李大仙). Fale comigo pelo WeChat ou por e-mail e conte como você usa IA no Cocos.

[**Aaron@vberai.com**](mailto:Aaron@vberai.com) · [Ver a aba de contato](docs/images/contact-en.png)

<img src="static/contact/wechat.jpg" width="264" alt="WeChat · Aaron (李大仙)">

## Licença

O código pode ser estudado, compartilhado para discussão e modificado para uso pessoal. O uso comercial e a revenda do código e de seus derivados são proibidos.

[vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)
