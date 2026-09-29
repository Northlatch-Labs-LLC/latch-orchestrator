#!/bin/sh
# GridFrames deploy driver — run ON gf-host from /data/latch-orchestrator/source.
# Idempotent: rebuilds the image, regenerates secrets only once, recreates the
# stack. Rollback: docker compose down (volume persists state + audit chain).
set -eu

cd /data/latch-orchestrator/source

ENV_FILE=/data/latch-orchestrator/.env
if [ ! -f "$ENV_FILE" ]; then
  echo "generating $ENV_FILE (0600, root)"
  umask 077
  ORCH_TOKEN="orch_$(openssl rand -hex 24)"
  cat > "$ENV_FILE" <<EOF
ORCHESTRATOR_API_KEY=$ORCH_TOKEN
EXECUTOR=latch
LATCH_GATEWAY_URL=https://gateway.xlaunch.work
EOF
  chmod 600 "$ENV_FILE"
  echo "operator token (save it — this is the app's key):"
  echo "  $ORCH_TOKEN"
  echo "NOTE: set LATCH_API_KEY=<unified gateway key> in $ENV_FILE for live task execution."
fi

echo "building image (includes PWA build + latch-harness SEA binary)"
docker build -t localhost:5000/northlatch/latch-orchestrator:1.0.0 \
  --build-arg LATCH_BIN_PATH=./latch-linux-x64 \
  --network=host .

echo "pushing to local registry (restart-safe)"
docker push localhost:5000/northlatch/latch-orchestrator:1.0.0 || echo "(registry push skipped)"

echo "starting stack (orchestrator only — mock gateway removed 2026-09-29)"
docker compose --env-file "$ENV_FILE" -f docker-compose.gridframes.yml up -d --remove-orphans

echo "waiting for health"
sleep 8
docker compose -f docker-compose.gridframes.yml ps
for i in 1 2 3 4 5 6; do
  if docker exec latch-orchestrator node -e "fetch('http://127.0.0.1:8785/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
    echo "orchestrator healthy"
    break
  fi
  echo "  not healthy yet (attempt $i)"; sleep 5
done

echo "smoke: API via token"
TOKEN=$(grep '^ORCHESTRATOR_API_KEY=' "$ENV_FILE" | cut -d= -f2)
docker exec latch-orchestrator node -e "
fetch('http://127.0.0.1:8785/api/v1/cluster', {headers:{authorization:'Bearer '+'$TOKEN'}})
  .then(r=>r.json()).then(j=>{console.log('cluster:', JSON.stringify(j)); process.exit(j.status?0:1)})
  .catch(e=>{console.error(e.message); process.exit(1)})
"
echo "DEPLOY-DONE — https://latch.gridframes.app (TLS issues on first request)"
