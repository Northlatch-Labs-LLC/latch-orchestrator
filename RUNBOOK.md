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
- Email: founder@northlatch.com / Password: copper-falcon-meadow-77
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
- The installed APK still defaults to `latch.gridframes.app`. Either change
  the endpoint in the app (Account → Cluster → custom endpoint
  `https://latch.xlaunch.work/api/v1`) and sign in again, or install the
  next APK build (source default is now latch.xlaunch.work).
- Task execution needs `LATCH_API_KEY` (your unified gateway key) in the
  service env — until then task launches fail with a clean gateway 401.

## Backup / restore
- v1 state archive (pre-migration, audit chain of 12 records, restore-drill
  verified): `/data/latch-orchestrator/backups/state-2026-09-29.tar.gz` on
  the gridframes host — kept until founder sign-off, then delete.
- Current instance: fresh ledger (new deployment = new genesis). Volume
  backup via the machine: gf-host → `ssh xlaunch@10.52.174.110` →
  `docker exec latch-orchestrator… tar czf - -C /data .`
  Platform-managed scheduled volume backups: follow-up (supported by the
  platform; not yet configured).

## Rollback a bad release
Build the new image on the gridframes host (support path: rsync source +
SEA binary → docker build) → `docker save | ssh xlaunch@10.52.174.110
docker load` → retag → restart the service from the dashboard/API.
