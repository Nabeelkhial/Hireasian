#!/bin/zsh
set -euo pipefail
cd /Users/nabeelkhayal/OpenJobClaw
echo "Rebuilding api + worker..."
docker compose --env-file .env.docker up -d --build api worker
echo
echo "Health:"
curl -s http://127.0.0.1:8000/api/v1/health; echo
curl -s http://127.0.0.1:8000/api/v1/ops/stack; echo
echo
echo "Done. Press Return to close."
read -r _
