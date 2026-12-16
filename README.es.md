![vberAI · Cocos Creator MCP](docs/images/cocos-mcp.png)

<div align="center">

[简体中文](README.md) · [English](README.EN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Español** · [Português](README.pt.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Tiếng Việt](README.vi.md)

</div>

# Controla Cocos Creator con tu asistente de IA

Con vberAI Cocos MCP puedes consultar la escena abierta, crear interfaces, gestionar prefabs y editar animaciones desde tu asistente. Todas las herramientas funcionan sin conexión. «Abrir vberAI» abre vberAI Studio en el navegador predeterminado.

**Cocos Creator 3.8+** · **16 herramientas · 226 acciones · 8 temas de consulta**

En macOS probamos ambas formas de importación y las 16 herramientas en Creator 3.8.6. En 3.8.1 verificamos la carga y la comunicación MCP en el entorno integrado. No probamos cada versión de mantenimiento.

[Catálogo de herramientas](docs/tools.md) · [vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)

## Otros plugins MCP de vberAI

| Repositorio de GitHub | Versión del motor | Instalación |
| --- | --- | --- |
| [Cocos Creator 2.x ↗](https://github.com/DaxianLee/cocos2x-mcp-server) | 2.4.x | Cierra Creator, copia la carpeta descomprimida `cocos2x-mcp-server` en `packages/` dentro del proyecto y vuelve a abrirlo. |
| [Unity ↗](https://github.com/DaxianLee/unity-mcp-server) | 2022.3 LTS / Unity 6 | En **Package Manager → +**, elige **Add / Install package from tarball** y selecciona el archivo `.tgz` sin descomprimirlo. |
| [Godot ↗](https://github.com/DaxianLee/godot-mcp) | 4.5+ | Copia `addons/godot_mcp` en la misma ruta del proyecto y activa el complemento en **Ajustes del proyecto → Plugins**. |

## vberAI Studio · Un vestíbulo, dos mundos

¿Quieres cambiar de tema sin volver a colocar los botones? Importa un PSD, un diseño de Figma o un prefab de Cocos en **vberAI Studio** y usa la IA para redibujar el fondo, los iconos y los botones.

| Original · Antiguo Egipto | Con Studio · Isla tropical |
| :---: | :---: |
| [![Original · Antiguo Egipto](static/studio/lobby-original.webp)](https://www.vberai.com/zh-CN/studio) | [![Con Studio · Isla tropical](static/studio/lobby-tropical.webp)](https://www.vberai.com/zh-CN/studio) |

**[Prueba vberAI Studio con la interfaz de tu juego ↗](https://www.vberai.com/zh-CN/studio)**

1. **Crea en Studio**　Edita capas, recorta sprites y crea animaciones por fotogramas, voces y efectos de sonido. Exporta escenas, prefabs y gráficos para Cocos.
2. **Comprueba en Creator**　Pide a Cocos MCP que revise nodos, referencias y eventos de botones. Puedes volver a abrir el prefab en Studio para retocarlo.

> Revisa los clics de Unirse y Crear sala, enumera las referencias rotas y captura el vestíbulo en ejecución.

[Descubre vberAI para Cocos, Unity y Godot ↗](https://vberai.com/)

## Primeros pasos

**Instalación sin conexión**

Descarga el ZIP de tu sistema desde [GitHub Releases](https://github.com/DaxianLee/cocos-mcp-server/releases) o créalo con `npm run package`. Incluye las dependencias de ejecución. No necesitas npm ni scripts de instalación.

| OS | ZIP · v1.8.7 |
| --- | --- |
| Windows | `cocos-mcp-server-1.8.7-windows.zip` |
| Linux | `cocos-mcp-server-1.8.7-linux.zip` |
| macOS | `cocos-mcp-server-1.8.7-macos.zip` |
| Universal | `cocos-mcp-server-1.8.7-universal.zip` |

1. Abre tu proyecto en Dashboard y elige **Extension → Extension Manager**.
   - **Importar una carpeta.** Extrae el ZIP en una carpeta propia. Abre la flecha junto a Import arriba a la izquierda, elige **Import Extension Folder** y selecciona la carpeta que contiene directamente `package.json`.
   - **Importar el ZIP.** Pulsa Import y selecciona el ZIP original. En interfaces anteriores, usa **Project → +**.
2. Activa **vberAI · Cocos MCP** en **Installed Extensions**. Haz una copia de la versión anterior antes de confirmar la reinstalación.

Al abrir el panel, la extensión consulta por defecto si hay una nueva versión en vberAI y solicita sus notas en el idioma del panel. No envía datos de cuenta, identificadores de dispositivo ni contenido del proyecto. En Servidor puedes desactivar la consulta automática o buscar actualizaciones manualmente. La página de descarga solo se abre al hacer clic. MCP funciona sin conexión.

La captura del juego requiere Chrome, Chromium o Edge. Si Creator integra Node anterior a 18, añade Node.js 18+ al PATH.

<details>
<summary><strong>Instalación desde el código y empaquetado</strong></summary>

Instala [Node.js LTS](https://nodejs.org/en/download) con [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/) y [Git](https://git-scm.com/downloads). Vuelve a abrir la terminal, comprueba las versiones y ejecuta los comandos desde una **carpeta independiente para el código fuente**.

Elige .msi para Windows, .pkg para macOS o las instrucciones de tu distribución de Linux.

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

Usa `npm ci` para instalar las versiones fijadas o `npm install` para añadir o actualizar dependencias.

Ejecuta `npm run package` en la extensión para generar cuatro ZIP y sus sumas SHA-256 en `releases/`, o elige un sistema.

- [Windows](scripts/package-windows.ps1) · `npm run package:windows`
- [Linux](scripts/package-linux.sh) · `npm run package:linux`
- [macOS](scripts/package-macos.sh) · `npm run package:macos`
- Universal · `npm run package:universal`

Tras el empaquetado, ejecuta `npm run test:packages` para comprobar los ZIP, la instalación y la protección de versiones anteriores.

</details>

1. Activa el complemento en el gestor de extensiones y abre el panel **vberAI · Cocos MCP**.
   - **Iniciar servidor** → `http://127.0.0.1:3000/mcp`. Si el puerto está ocupado, usa la dirección que aparece en el panel.
   - **Config rápida** → Cursor, Windsurf, Trae CN, VS Code, Kiro, Qoder, Devin, Codex CLI.
2. **Config manual (Claude CLI + Gemini CLI)** → Claude CLI, Gemini CLI.

La configuración automática solo gestiona las entradas creadas por este proyecto que no se hayan modificado. Se conservan las antiguas y las editadas a mano. Revisa sus direcciones o añade una entrada con el nombre propuesto en el panel.

Si `settings/tool-manager.json` no es válido, se desactivan todas las herramientas. Selecciónalas de nuevo. Al guardar por primera vez se crea una copia `.bak` en la misma carpeta.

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

Abre una escena y prueba esta consulta de solo lectura.

> Usa cocos_scene para leer la jerarquía actual. Enumera las rutas de los nodos bajo Canvas que tengan un componente Button. Deja la escena intacta.

<p align="center">
  <img src="docs/images/panel-en.png" alt="vberAI · Cocos MCP" width="650">
</p>

## Conexión y seguridad

Por defecto solo se aceptan conexiones locales. El acceso LAN no autentica a los clientes. Actívalo solo en redes de confianza. Algunas operaciones guardan la escena automáticamente. Haz una copia de seguridad antes de editar. El cliente de IA puede necesitar internet.

- MCP → `http://127.0.0.1:3000/mcp`
- HTTP → `http://127.0.0.1:3000/health`
- [Catálogo de herramientas](docs/tools.md) → `tools/list` · `cocos_knowledge` · `cocos_validate`

## Aprendamos juntos

Soy Aaron (李大仙). Escríbeme por WeChat o correo y cuéntame cómo usas la IA en Cocos.

[**Aaron@vberai.com**](mailto:Aaron@vberai.com) · [Ver la pestaña de contacto](docs/images/contact-en.png)

<img src="static/contact/wechat.jpg" width="264" alt="WeChat · Aaron (李大仙)">

## Licencia

Puedes estudiar, comentar y modificar el código para uso personal. Se prohíben el uso comercial y la reventa del código y sus derivados.

[vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)
