#!/usr/bin/env bash
# The distribution renames this shared installer for macOS and Linux.
set -euo pipefail
fail() { printf '%s\n' "$1" >&2; exit 1; }
[[ $# -eq 1 && -n "$1" ]] || fail "Usage: bash $0 /path/to/CocosProject"
bundle="$(cd -- "$(dirname -- "$0")" && pwd -P)"
[[ -f "$bundle/dist/main.js" && -f "$bundle/package.json" && -d "$bundle/node_modules" ]] ||
    fail "Run the installer from the root of the extracted extension ZIP."
project="$(cd -- "$1" && pwd -P)" || fail "Project folder not found."
[[ -d "$project/assets" && -f "$project/package.json" ]] || fail "Select a Creator project with assets/ and package.json."
extensions="$project/extensions"
[[ ! -L "$extensions" ]] || fail "Refusing to install through an extensions symlink."
mkdir -p -- "$extensions"
target="$extensions/cocos-mcp-server"
[[ ! -e "$target" && ! -L "$target" ]] || fail "Extension already exists. Close Creator, back it up and move it outside extensions first."
# Reserve a new destination. Never merge into an existing installation.
mkdir -- "$target"
trap 'rm -rf -- "$target"' EXIT
for item in dist i18n node_modules static scripts package.json README.md logo64.png; do
    cp -R "$bundle/$item" "$target/"
done
trap - EXIT
printf 'Installed %s\nEnable vberAI · Cocos MCP in Creator Extension Manager.\n' "$target"
