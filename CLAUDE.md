# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A **Cocos Creator 3.8.6+ editor extension** that runs an MCP server inside the editor process. It is not a standalone npm package — it is installed by copying the whole folder into `<cocos-project>/extensions/cocos-mcp-server/`, and it reads/writes state in the *host project*, not here.

## Commands

```bash
npm install        # runs scripts/preinstall.js first: resolves a real @cocos/creator-types
                   # version for the editor and REWRITES package.json devDependencies
npm run build      # tsc: source/ -> dist/
npm run watch      # tsc -w
```

No test runner, no linter. `.gitignore` excludes `*.test.ts`, `test-*.ts`, `source/test/`, so throwaway checks stay untracked by design.

`dist/` **is committed** — users install the extension without building. A source change is not shipped until `npm run build` is run and `dist/` is committed with it.

After editing, reload via Cocos Creator's extension manager (or restart the editor). TypeScript errors only surface from `npm run build`; the editor loads `dist/` blindly.

## Three runtime contexts

Code is split across processes that cannot share memory. Getting the context wrong is the most common failure mode.

| Entry | Context | Can use |
|---|---|---|
| [source/main.ts](source/main.ts) → `dist/main.js` | editor main process | `Editor.*`, node `fs`/`http`. **Not** `cc` |
| [source/panels/default/index.ts](source/panels/default/index.ts) | panel renderer (Vue 3) | `Editor.Message.request`, DOM |
| [source/scene.ts](source/scene.ts) | scene worker | `require('cc')` — the live engine. **Not** `Editor.Project` |

Tool classes under [source/tools/](source/tools/) run in the main process, so they reach the scene only through IPC.

## Request flow

[source/mcp-server.ts](source/mcp-server.ts) is a hand-rolled JSON-RPC server on node `http` — there is no `@modelcontextprotocol/sdk` dependency. Bound to `127.0.0.1:<port>` (default 3000).

- `POST /mcp` — MCP JSON-RPC: `initialize`, `tools/list`, `tools/call`
- `GET /health`, `GET /api/tools`
- `POST /api/{category}/{tool}` — plain-REST shortcut to the same executors

`load()` in main.ts constructs `ToolManager` then `MCPServer`, and pushes the enabled-tool list in. Settings changes rebuild `MCPServer` wholesale.

## Tool naming — read before adding or renaming a tool

The wire name is `` `${categoryKey}_${tool.name}` `` built in `MCPServer.setupTools()`, and `executeToolCall()` routes by splitting on the **first** `_`: `parts[0]` is the category, the remainder is the method passed to `execute()`.

Two consequences:

1. Tool `name` values inside the classes already repeat their category, so wire names are double-prefixed: `SceneTools`'s `scene_management` is exposed as **`scene_scene_management`**. `assetAdvanced` + `asset_manage` is **`assetAdvanced_asset_manage`**. Search the class's own `name:` literal, not the wire name.
2. A category key containing `_` would break routing permanently. Current keys are camelCase for this reason (`sceneView`, `referenceImage`, `assetAdvanced`).

**Adding a tool class requires registering it in two places** — both hold hardcoded lists:

- `MCPServer.initializeTools()` in [source/mcp-server.ts](source/mcp-server.ts) (import + `this.tools.<key> = new …`)
- `ToolManager.initializeAvailableTools()` in [source/tools/tool-manager.ts](source/tools/tool-manager.ts) (its own `require` block)

Miss the second and the tool works over MCP but never appears in the panel's enable/disable list. Each class implements `ToolExecutor` ([source/types/index.ts](source/types/index.ts)): `getTools()` returns schemas, `execute(name, args)` switches on the name and returns `ToolResponse`. Tools take an `action` discriminator rather than exposing one MCP tool per operation — ~50 tools cover the editor surface.

### Enabled-tool filtering

`ToolManager` persists `{category, name, enabled}` configurations. `MCPServer.setupTools()` treats an **empty** enabled list as "expose everything", so a broken/missing config silently publishes all tools instead of none.

## Panel ↔ main process IPC

A main-process method is only reachable from a panel if it is declared in **both** places:

- exported from the `methods` object in [source/main.ts](source/main.ts)
- listed under `contributions.messages` in [package.json](package.json)

Same contract for scene-worker methods: exported from [source/scene.ts](source/scene.ts) *and* listed in `contributions.scene.methods`.

Known stale entry: `open-tool-manager` → `openToolManager` is declared in package.json but no such method exists in main.ts, and [source/panels/tool-manager/index.ts](source/panels/tool-manager/index.ts) is an unregistered second panel (only `default` is in `package.json` `panels`). Treat both as dead unless wiring them up deliberately.

## Editor API conventions used throughout

```ts
await Editor.Message.request('scene', 'query-node', uuid)
await Editor.Message.request('scene', 'set-property', {
    uuid: nodeUuid,
    path: `__comps__.${componentIndex}.${prop}`,   // component props go through __comps__
    dump: { value, type: 'cc.SpriteFrame' }        // asset refs need the type
})
await Editor.Message.request('asset-db', 'create-asset', path, content)
```

Targets in use: `scene` (~147 calls), `asset-db` (~59), `cocos-mcp-server` (self, from panels), `reference-image`, `builder`, `project`, `hierarchy`.

Some `cc`-level operations have no `Editor.Message` equivalent and fall back to the scene worker:

```ts
Editor.Message.request('scene', 'execute-scene-script', {
    name: 'cocos-mcp-server', method: 'addComponentToNode', args: [uuid, type]
})
```

`set-property` quirks are accumulated in [source/tools/component-tools.ts](source/tools/component-tools.ts) — e.g. `cc.UITransform` `contentSize`/`anchorPoint` must be written as separate `width`/`height` and `anchorX`/`anchorY` paths, colors are 0–255. Preserve these special cases when refactoring.

## Settings live in the host project

[source/settings.ts](source/settings.ts) and `ToolManager` both write under `Editor.Project.path`:

- `<project>/settings/mcp-server.json` — port, autoStart, debug log, maxConnections
- `<project>/settings/tool-manager.json` — tool configurations

Schema changes to these break existing installs; the README instructs users to delete both files when upgrading.

## Fragile areas

- [source/tools/prefab-tools.ts](source/tools/prefab-tools.ts) (3.8k lines) hand-serializes `.prefab` files as Cocos's `__type__`/`__id__` index graph: internal refs become `{"__id__": n}`, external refs become `null`, asset refs keep UUIDs. Index ordering matters — the engine throws on mismatch. Changes here need verification in a real editor, not just a passing `tsc`.
- `fixCommonJsonIssues` in [source/utils/json-utils.ts](source/utils/json-utils.ts) replaces **all** `'` with `"` globally, so it mangles legitimate apostrophes. It only runs as a retry after `JSON.parse` already failed; don't promote it to the primary parse path.

## i18n

`package.json` strings use `i18n:cocos-mcp-server.<key>` resolved from [i18n/en.js](i18n/en.js) / [i18n/zh.js](i18n/zh.js). The panel keeps its **own** inline `translations` map in [source/panels/default/index.ts](source/panels/default/index.ts) — unrelated to `i18n/`, so panel strings must be added there. Panel markup/styles are read at runtime from [static/template/](static/template/) and [static/style/](static/style/), not bundled.

Comments and logs are predominantly Chinese; match the surrounding file.

## Stray files

`tsconfig copy.json` is a byte-identical duplicate of `tsconfig.json`. Only `tsconfig.json` is used.
