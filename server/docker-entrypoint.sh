#!/usr/bin/env sh
set -e
echo "[server] Running migrations..."
pnpm prisma migrate deploy
echo "[server] Starting app..."
exec "$@"