#!/usr/bin/env bash
# ==============================================================================
# Script Oficial de Deploy na VPS - ANAVEL API (Isolado do Renacred)
# Local na VPS: /opt/anavel/deploy.sh
# ==============================================================================

set -e

APP_DIR="/opt/anavel"
SERVER_DIR="/opt/anavel/server"
NGINX_CONF_DEST="/etc/icontainer/apps/openresty/openresty/conf/conf.d/api.anavel.com.br.conf"

echo "=== ANAVEL - INICIANDO DEPLOY NA VPS ==="
echo "Data/Hora: $(date '+%Y-%m-%d %H:%M:%S')"

cd "$APP_DIR"

echo "[1/5] Atualizando codigo-fonte via Git..."
git fetch origin main
git reset --hard origin/main
git log -1 --oneline

echo "[2/5] Atualizando configuracao OpenResty (api.anavel.com.br -> :3003)..."
if [ -f "$APP_DIR/nginx-anavel.conf" ]; then
    cp "$APP_DIR/nginx-anavel.conf" "$NGINX_CONF_DEST"
    docker exec ic-openresty-H2ty openresty -t
    docker exec ic-openresty-H2ty openresty -s reload
fi

echo "[3/5] Reconstruindo imagem Docker (anavel-api)..."
cd "$SERVER_DIR"
if [ ! -f "$SERVER_DIR/.env" ]; then
    echo "ERRO: $SERVER_DIR/.env nao encontrado!"
    exit 1
fi
docker compose build

echo "[4/5] Reiniciando container anavel-api..."
docker rm -f anavel-api 2>/dev/null || true
docker compose up -d --remove-orphans --force-recreate

echo "[5/5] Validando saude da API em http://127.0.0.1:3003/health..."
sleep 3
HEALTH_RESPONSE=$(curl -s http://127.0.0.1:3003/health || echo "FAIL")

if [[ "$HEALTH_RESPONSE" == *"online"* ]]; then
    echo "OK: $HEALTH_RESPONSE"
    docker ps | grep anavel-api
    exit 0
else
    echo "FALHA no Healthcheck: $HEALTH_RESPONSE"
    docker logs --tail 30 anavel-api
    exit 1
fi
