#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
npm ci --include=dev --ignore-scripts --no-audit --no-fund
npm run package:linux
