#!/bin/bash
# Sube el código al servidor, construye allí la imagen (cliente + binario AOT) y reinicia el contenedor.
set -euo pipefail
cd "$(dirname "$0")/.."
# deploy.local (fuera de Git): SERVIDOR=usuario@host y RED_WEB=red de Docker del proxy
[ -f deploy.local ] && . ./deploy.local
H=${1:-${SERVIDOR:?Falta SERVIDOR: ponlo en deploy.local o pásalo como argumento}}; R=${RED_WEB:-web}
tar czf - package.json bun.lock tsconfig.json Dockerfile .dockerignore compose.vps.yaml shared client server tools/build.ts public | ssh -o BatchMode=yes "$H" 'mkdir -p /opt/orbita && cd /opt/orbita && rm -rf shared client server public tools && tar xzf - && echo RED_WEB='"$R"' > .env && docker compose -f compose.vps.yaml build -q && docker compose -f compose.vps.yaml up -d && sleep 3 && docker ps --filter name=orbita --format "{{.Names}} {{.Status}}" && docker logs --tail 5 orbita'
