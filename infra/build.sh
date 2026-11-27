#!/usr/bin/env bash
# Build the Lambda package (server/ + production dependencies) into build/server.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf build/server && mkdir -p build/server
cp server/*.js server/package.json server/package-lock.json build/server/
cp -r server/routes build/server/routes
rm -f build/server/*.test.js
(cd build/server && npm ci --omit=dev --no-audit --no-fund --silent)
# Drop files not needed at runtime (type declarations, source maps). This also avoids
# Windows path-length (260 chars) errors when SAM uploads deeply nested node_modules paths.
find build/server/node_modules -type d -name dist-types -prune -exec rm -rf {} + 2>/dev/null || true
find build/server/node_modules \( -name "*.d.ts" -o -name "*.map" \) -delete 2>/dev/null || true
