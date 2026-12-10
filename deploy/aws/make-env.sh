#!/bin/sh
# Writes .env.production with fresh random secrets. Run once on the server, from the repo root:
#   sh deploy/aws/make-env.sh api.example.com https://app.example.com
# Secrets are never printed. Re-running refuses to overwrite an existing file.
set -eu
[ $# -ge 1 ] || { echo "usage: $0 API_DOMAIN [CORS_ORIGIN,...]" >&2; exit 1; }
[ ! -e .env.production ] || { echo ".env.production already exists; not overwriting" >&2; exit 1; }
rand() { openssl rand -hex 32; }
umask 077
DB_PW=$(rand)
cat > .env.production <<ENV
HIREASIAN_ENV=production
API_DOMAIN=$1
CORS_ORIGINS=${2:-https://$1}
POSTGRES_USER=hireasian
POSTGRES_DB=hireasian
POSTGRES_PASSWORD=$DB_PW
DATABASE_URL=postgresql+psycopg://hireasian:$DB_PW@postgres:5432/hireasian
HIREASIAN_JWT_SECRET=$(rand)
HIREASIAN_OPS_TOKEN=$(rand)
HIREASIAN_WEBHOOK_SECRET=$(rand)
APPLICATION_CONFIRM_WEBHOOK_SECRET=$(rand)
TYPESENSE_API_KEY=$(rand)
# Sign-in with Google / Apple (Supabase project settings)
SUPABASE_URL=
SUPABASE_ANON_KEY=
# AI: off until Bedrock access is approved. Then set AI_ENABLED=true (the server's IAM role is the credential).
AI_ENABLED=false
AI_PROVIDER=bedrock
AI_MODEL=us.anthropic.claude-haiku-5-5
OPENUI_PROVIDER=bedrock
AWS_REGION=us-east-1
AWS_USE_INSTANCE_ROLE=1
AI_DAILY_BUDGET_USD=2
AI_MONTHLY_BUDGET_USD=20
# Resume uploads: S3 bucket in the server's region (the IAM role grants access)
HIREASIAN_RESUME_BUCKET=
# Nightly database backup target, e.g. s3://my-bucket/backups
BACKUP_S3_URI=
ENV
echo "wrote .env.production (mode 600). Fill SUPABASE_*, HIREASIAN_RESUME_BUCKET and BACKUP_S3_URI."
