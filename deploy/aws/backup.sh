#!/bin/sh
# Nightly Postgres backup to S3. Install from the repo root with:
#   (crontab -l 2>/dev/null; echo "15 3 * * * cd $PWD && sh deploy/aws/backup.sh >> backup.log 2>&1") | crontab -
set -eu
. ./.env.production
[ -n "${BACKUP_S3_URI:-}" ] || { echo "BACKUP_S3_URI not set" >&2; exit 1; }
f="hireasian-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
docker compose --env-file .env.production -f docker-compose.yml -f deploy/aws/docker-compose.prod.yml \
  exec -T postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner | gzip > "/tmp/$f"
aws s3 cp "/tmp/$f" "$BACKUP_S3_URI/$f" --only-show-errors
rm -f "/tmp/$f"
echo "$(date -u) backup ok $f"
