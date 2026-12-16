![vberAI · Cocos Creator MCP](docs/images/cocos-mcp.png)

<div align="center">

[简体中文](README.md) · [English](README.EN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Português](README.pt.md) · **Français** · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Tiếng Việt](README.vi.md)

</div>

# Pilotez Cocos Creator avec votre assistant IA

vberAI Cocos MCP relie votre assistant au projet ouvert pour examiner une scène, créer des interfaces, gérer des prefabs et modifier des animations. Tous les outils fonctionnent hors ligne. « Ouvrir vberAI » lance vberAI Studio dans votre navigateur par défaut.

**Cocos Creator 3.8+** · **16 outils · 226 actions · 8 thèmes de référence**

Sous macOS, nous avons testé les deux modes d’importation et les 16 outils dans Creator 3.8.6. Le chargement et la communication MCP ont été vérifiés avec le moteur intégré de 3.8.1. Les autres versions correctives n’ont pas été testées individuellement.

[Catalogue des outils](docs/tools.md) · [vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)

## Autres extensions MCP de vberAI

| Dépôt GitHub | Version du moteur | Installation |
| --- | --- | --- |
| [Cocos Creator 2.x ↗](https://github.com/DaxianLee/cocos2x-mcp-server) | 2.4.x | Fermez Creator, copiez le dossier décompressé `cocos2x-mcp-server` dans le dossier `packages/` du projet, puis rouvrez le projet. |
| [Unity ↗](https://github.com/DaxianLee/unity-mcp-server) | 2022.3 LTS / Unity 6 | Dans **Package Manager → +**, choisissez **Add / Install package from tarball**, puis sélectionnez le fichier `.tgz` sans le décompresser. |
| [Godot ↗](https://github.com/DaxianLee/godot-mcp) | 4.5+ | Copiez `addons/godot_mcp` au même emplacement dans le projet, puis activez l’extension dans **Paramètres du projet → Extensions**. |

## vberAI Studio · Un même salon, deux univers

Envie de changer le décor sans déplacer les boutons ? Importez un PSD, une maquette Figma ou un prefab Cocos dans **vberAI Studio**. Redessinez le fond, les icônes et les boutons avec l’IA.

| Original · Égypte antique | Avec Studio · Île tropicale |
| :---: | :---: |
| [![Original · Égypte antique](static/studio/lobby-original.webp)](https://www.vberai.com/zh-CN/studio) | [![Avec Studio · Île tropicale](static/studio/lobby-tropical.webp)](https://www.vberai.com/zh-CN/studio) |

**[Essayez vberAI Studio avec l’interface de votre jeu ↗](https://www.vberai.com/zh-CN/studio)**

1. **Créez dans Studio**　Retouchez les calques, détourez les sprites et créez animations image par image, voix et sons. Exportez les scènes, les prefabs et les visuels pour Cocos.
2. **Testez dans Creator**　Demandez à Cocos MCP de vérifier les nœuds, les références et les clics. Rouvrez le prefab dans Studio pour la prochaine retouche.

> Vérifie les clics des boutons Rejoindre et Créer une salle, liste les références manquantes et capture le salon en cours d’exécution.

[Découvrir vberAI pour Cocos, Unity et Godot ↗](https://vberai.com/)

## Démarrage rapide

**Installation hors ligne**

Téléchargez le ZIP de votre système depuis [GitHub Releases](https://github.com/DaxianLee/cocos-mcp-server/releases) ou créez-le avec `npm run package`. Les dépendances sont incluses. L’installation ne nécessite ni npm ni script.

| OS | ZIP · v1.8.7 |
| --- | --- |
| Windows | `cocos-mcp-server-1.8.7-windows.zip` |
| Linux | `cocos-mcp-server-1.8.7-linux.zip` |
| macOS | `cocos-mcp-server-1.8.7-macos.zip` |
| Universel | `cocos-mcp-server-1.8.7-universal.zip` |

1. Ouvrez le projet dans Dashboard, puis choisissez **Extension → Extension Manager**.
   - **Importer un dossier.** Extrayez le ZIP dans un dossier dédié. En haut à gauche, ouvrez la flèche à côté d’Import, choisissez **Import Extension Folder** et sélectionnez le dossier contenant directement `package.json`.
   - **Importer le ZIP.** Cliquez sur Import et sélectionnez le ZIP d’origine. Sur les anciennes interfaces, utilisez **Project → +**.
2. Activez **vberAI · Cocos MCP** dans **Installed Extensions**. Sauvegardez l’ancienne version avant de confirmer la réinstallation.

Par défaut, à l’ouverture du panneau, l’extension vérifie les mises à jour sur vberAI et demande les notes de version dans la langue du panneau. Elle ne transmet ni compte, ni identifiant d’appareil, ni contenu du projet. L’onglet Serveur permet de désactiver la vérification automatique ou de la lancer manuellement. La page de téléchargement s’ouvre uniquement sur clic. MCP fonctionne hors ligne.

La capture du jeu nécessite Chrome, Chromium ou Edge. Si la version de Node intégrée à Creator est inférieure à 18, ajoutez Node.js 18+ au PATH.

<details>
<summary><strong>Installation depuis les sources et création des archives</strong></summary>

Installez [Node.js LTS](https://nodejs.org/en/download) avec [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/) et [Git](https://git-scm.com/downloads). Rouvrez le terminal, vérifiez les versions et exécutez les commandes dans un **dossier de travail distinct pour le code source**.

Choisissez .msi sous Windows, .pkg sous macOS ou les instructions de votre distribution Linux.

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

Utilisez `npm ci` pour les versions verrouillées ou `npm install` pour ajouter ou mettre à jour une dépendance.

Exécutez `npm run package` dans le dossier de l’extension pour créer les quatre ZIP et leurs empreintes SHA-256 dans `releases/`, ou choisissez une plateforme.

- [Windows](scripts/package-windows.ps1) · `npm run package:windows`
- [Linux](scripts/package-linux.sh) · `npm run package:linux`
- [macOS](scripts/package-macos.sh) · `npm run package:macos`
- Universel · `npm run package:universal`

Après la création des archives, lancez `npm run test:packages` pour vérifier les ZIP, l’installation et la protection de la version précédente.

</details>

1. Activez le module dans le gestionnaire des extensions et ouvrez le panneau **vberAI · Cocos MCP**.
   - **Démarrer le serveur** → `http://127.0.0.1:3000/mcp`. Si le port est occupé, utilisez l’adresse affichée dans le panneau.
   - **Config rapide** → Cursor, Windsurf, Trae CN, VS Code, Kiro, Qoder, Devin, Codex CLI.
2. **Config manuelle (Claude CLI + Gemini CLI)** → Claude CLI, Gemini CLI.

La configuration automatique gère uniquement les entrées créées par ce projet et restées intactes. Les entrées anciennes ou modifiées à la main sont conservées. Vérifiez leurs adresses ou ajoutez une entrée avec le nom proposé dans le panneau.

Si `settings/tool-manager.json` est invalide, tous les outils sont désactivés. Sélectionnez-les à nouveau. Le premier enregistrement crée une copie `.bak` dans le même dossier.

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

Ouvrez une scène et essayez cette requête en lecture seule.

> Avec cocos_scene, lis la hiérarchie actuelle. Liste les chemins des nœuds sous Canvas qui possèdent un composant Button. Laisse la scène intacte.

<p align="center">
  <img src="docs/images/panel-en.png" alt="vberAI · Cocos MCP" width="650">
</p>

## Connexion et sécurité

Par défaut, seules les connexions locales sont acceptées. Le mode réseau local ne vérifie pas l’identité des clients. Activez-le uniquement sur un réseau de confiance. Certaines opérations enregistrent la scène automatiquement. Sauvegardez votre projet au préalable. Le client IA peut avoir besoin d’Internet.

- MCP → `http://127.0.0.1:3000/mcp`
- HTTP → `http://127.0.0.1:3000/health`
- [Catalogue des outils](docs/tools.md) → `tools/list` · `cocos_knowledge` · `cocos_validate`

## Apprenons ensemble

Je m’appelle Aaron (李大仙). Contactez-moi sur WeChat ou par e-mail pour échanger sur vos projets Cocos avec l’IA.

[**Aaron@vberai.com**](mailto:Aaron@vberai.com) · [Voir l’onglet de contact](docs/images/contact-en.png)

<img src="static/contact/wechat.jpg" width="264" alt="WeChat · Aaron (李大仙)">

## Licence

Le code est fourni à des fins d’étude, de discussion et de modification personnelle. L’utilisation commerciale et la revente du code ou de ses dérivés sont interdites.

[vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)
