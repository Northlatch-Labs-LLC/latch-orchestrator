# Latch v1 — Runbook

## Your credentials
- Email: founder@northlatch.com
- Password: copper-falcon-meadow-77  (rotate: change OPERATOR_PASSWORD in
  /data/latch-orchestrator/.env on gf-host, then `docker compose ... up -d --force-recreate orchestrator`)
- Android signing: card on the Mac Desktop (LATCH-ANDROID-SIGNING.txt)

## Install the phone app (once)
1. Copy ~/Desktop/Latch-1.0.0.apk to your phone (Drive/USB/any way).
2. Open it on the phone → Android asks to allow installs from that source → allow.
3. Latch appears on your home screen. Open → sign in with the credentials above.

## Use
- Web: https://latch.gridframes.app (same login). Demo Mode button = offline tour.
- Launch a task (+ New) → it runs on the real engine; p0/p1 park at the
  approval gate → Approvals tab → approve/reject.

## Backup (state + audit + workspaces)
ssh gf-host 'sudo docker exec latch-orchestrator tar czf - -C /data . > /data/latch-orchestrator/backups/state-$(date +%F).tar.gz'
Keep a copy of: that backups dir, android/latch-release.keystore (on this Mac),
and /data/latch-orchestrator/.env.

## Restore (tested 2026-09-29 — see docs/LIVE-PROOF-V1.md)
docker compose down orchestrator → replace the volume contents from the tar → up -d.
The audit ledger self-verifies on boot (GET /api/v1/audit → chainOk).

## Rollback a bad release
docker tag localhost:5000/northlatch/latch-orchestrator:<previous> …:1.0.0 → recreate.
