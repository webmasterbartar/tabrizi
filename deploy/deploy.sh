#!/usr/bin/env bash
# اجرا از ریشه repo روی همان سرور — بدون SSH/scp
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${APP_DIR:-$(cd "$SCRIPT_DIR/.." && pwd)}"

echo "=== Tabrizi deploy ==="
echo "Directory: $APP_DIR"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker not found. Install: https://docs.docker.com/engine/install/"
  exit 1
fi

cd "$APP_DIR"

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo ""
  echo "Created .env — edit secrets then run again:"
  echo "  nano $APP_DIR/.env"
  echo ""
  echo "Required: POSTGRES_PASSWORD, JWT_SECRET, ADMIN_PHONES, ANA_GOLD_ACCESS_TOKEN"
  exit 1
fi

if ! ls platform/font/*.woff2 >/dev/null 2>&1; then
  echo "WARNING: platform/font/ is empty — run ./platform/scripts/download-fonts.sh"
fi

docker compose pull postgres 2>/dev/null || true
docker compose build
docker compose up -d

echo ""
echo "Waiting for platform health..."
for _ in $(seq 1 30); do
  if curl -sf "http://127.0.0.1:${PLATFORM_PORT:-3000}/api/v1/health" >/dev/null 2>&1; then
    echo "Platform is up."
    curl -s "http://127.0.0.1:${PLATFORM_PORT:-3000}/api/v1/health" | head -c 500
    echo ""
    break
  fi
  sleep 2
done

echo ""
echo "Logs: docker compose logs -f platform"
echo "Nginx sample: deploy/nginx/tabrizi.conf"
