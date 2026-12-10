# Deploy OpenJobClaw on AWS (one EC2 server)

The whole backend (API, apply worker, job collector, Postgres, Redis, Typesense) runs with Docker
Compose on one server, behind Caddy for automatic HTTPS. Launch mode: free for everyone
(`HIREASIAN_FREE_LAUNCH=1`), no email, live auto-submit off, AI off until Bedrock is approved.

## Cost (estimate, check the AWS price pages)

| Item | Approx. per month |
| --- | --- |
| EC2 `t3.medium` (2 vCPU, 4 GB), Singapore | ~$39 |
| 40 GB gp3 disk | ~$5 |
| S3 (resumes + backups), Elastic IP while attached | ~$1 |
| Bedrock Claude Haiku 5.5 | capped by `AI_MONTHLY_BUDGET_USD` (default $20) |

Set an AWS Budget alert at $50 and $80 before launching.

## Steps

1. **Region and server.** In `ap-southeast-1` (Singapore), launch an EC2 `t3.medium`, Ubuntu
   24.04, 40 GB gp3. Security group: 80 and 443 from anywhere; 22 from your IP only.
   Attach an Elastic IP.
2. **IAM role.** Create an S3 bucket (one for resumes and backups is fine), then a role for EC2
   with `iam-policy.json` (replace `REPLACE_BUCKET`). Attach it to the server. No AWS keys are
   stored anywhere; the API and backups use this role.
3. **DNS.** Point `api.<your-domain>` (A record) at the Elastic IP.
4. **Install Docker** on the server:
   ```bash
   curl -fsSL https://get.docker.com | sh && sudo usermod -aG docker $USER && sudo snap install aws-cli --classic
   ```
   Log out and back in.
5. **Code and secrets.** Copy the repo to the server (git clone or `rsync`), then from its root:
   ```bash
   sh deploy/aws/make-env.sh api.<your-domain> https://<your-web-domain>
   ```
   Edit `.env.production`: fill `SUPABASE_URL`, `SUPABASE_ANON_KEY` (Google/Apple sign-in),
   `HIREASIAN_RESUME_BUCKET`, `BACKUP_S3_URI`. Never commit this file.
6. **Start.**
   ```bash
   docker compose --env-file .env.production -f docker-compose.yml -f deploy/aws/docker-compose.prod.yml up -d --build
   ```
   The API refuses to start if any secret is weak or a dev default. On first start the collector
   loads the 48,768-board employer registry and begins importing jobs from about 39,000 of them;
   first syncs are spread over the first hour.
7. **Check.** `curl https://api.<your-domain>/api/v1/health` returns ok.
8. **Backups.** Install the nightly job (step in `backup.sh`), then run it once by hand and check
   the file lands in S3. Restore: `gunzip -c file.sql.gz | docker compose ... exec -T postgres psql -U hireasian -d hireasian`.
9. **App build.** Build the mobile app with `EXPO_PUBLIC_API_URL=https://api.<your-domain>`,
   `EXPO_PUBLIC_SUPABASE_URL=<supabase url>`, `EXPO_PUBLIC_REQUIRE_HTTPS_API=1`.

## Turning AI on later

After AWS approves Bedrock access to Claude Haiku 5.5 in `us-east-1`: set `AI_ENABLED=true` in
`.env.production` and run the start command again. Rollback: `AI_ENABLED=false`, same command.

## Updating

Pull the new code, then run the start command again. Migrations run on API start.
