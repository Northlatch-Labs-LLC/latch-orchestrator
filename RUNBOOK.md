# Latch v1 — Runbook

## Where Latch lives (since 2026-09-29)
- **URL: https://latch.xlaunch.work** (Northlatch zone, behind Cloudflare →
  gridframes edge → Latch's own machine). `latch.gridframes.app` 301s here.
- **Account:** team **Orchestrator** (ops@northlatch.dev) on gridframes.app —
  the $25/mo Team plan. Latch is its only workload.
- **Machine:** `gf-29-latch` (Incus VM, size m-2: 1 vCPU / 2 GB / 20 GB,
  10.52.174.110, Docker 29.8.1), rented under the Orchestrator account.
- **Workload:** platform *service* `latch-orchestrator`
  (uuid `2s1psnxzm09ysgxnzniqfg4b`, project `latch`) — container capped at
  1.0 CPU / 1536 MB, persistent volume `latch_orchestrator_data:/data`,
  port 8785. Image `latch-orchestrator:1.0.0` (engine 1.0.0-alpha.1 SEA
  binary baked in).

## Your credentials (unchanged)
- Email: founder@northlatch.com / Password: **known only to the founder** —
  set and rotated by the founder in the gridframes dashboard (Orchestrator →
  project latch → service latch-orchestrator → env → OPERATOR_PASSWORD),
  never created, seen, stored, or transmitted by the agent.
- Rotate: update the service env on gridframes (Orchestrator → project
  latch → service latch-orchestrator → env) and restart the service.
- Android signing: card on the Mac Desktop (LATCH-ANDROID-SIGNING.txt).

## Operating it
- Dashboard: log into gridframes.app as ops@northlatch.dev → Orchestrator →
  project latch (start/stop/restart, logs, terminal into the container).
- Agent/API: bearer token (stored 0600 on the ops Mac at
  `~/.northlatch/gridframes-api-token`) — REST `/api/v1/*` +
  MCP endpoint `https://gridframes.app/mcp` (45 tools).

## Phone app
- **Current APK: `~/Desktop/Latch-1.0.1.apk`** (signed, Northlatch cert) —
  defaults to `https://latch.xlaunch.work/api/v1`; install over the old one.
- The previous APK defaults to the old address: either update the endpoint
  in-app (Account → Cluster) or install 1.0.1.
- Task execution needs `LATCH_API_KEY` (your unified gateway key) in the
  service env — until then task launches fail with a clean gateway 401.

## Backup / restore
- **On-machine daily backup (automatic):** root cron on gf-29-latch, 03:30,
  `/var/backups/latch/state-YYYY-MM-DD.tar.gz`, 7-day rotation. Verified
  live 2026-09-29.
- v1 state archive (pre-migration, audit chain of 12 records, restore-drill
  verified): `/data/latch-orchestrator/backups/state-2026-09-29.tar.gz` on
  the gridframes host — kept until founder sign-off, then delete.
- Current instance: fresh ledger (new deployment = new genesis).
- Restore: stop the service, replace the volume contents from a tar
  (`docker exec latch-orchestrator… tar xzf - -C /data`), start; the audit
  ledger self-verifies on boot (GET /api/v1/audit → chainOk).

## Rollback a bad release
Build the new image on the gridframes host (support path: rsync source +
SEA binary → docker build) → `docker save | ssh xlaunch@10.52.174.110
docker load` → retag → restart the service from the dashboard/API.
