#!/bin/bash
# Sube el código al VPS, construye allí la imagen (cliente + binario AOT) y reinicia el contenedor.
set -euo pipefail
H=${1:-root@vps1.nomatch.dev}; cd "$(dirname "$0")/.."
tar czf - package.json bun.lock tsconfig.json Dockerfile .dockerignore compose.vps.yaml shared client server tools/build.ts public | ssh -o BatchMode=yes "$H" 'mkdir -p /opt/orbita && cd /opt/orbita && rm -rf shared client server public tools && tar xzf - && docker compose -f compose.vps.yaml build -q && docker compose -f compose.vps.yaml up -d && sleep 3 && docker ps --filter name=orbita --format "{{.Names}} {{.Status}}" && docker logs --tail 5 orbita'
