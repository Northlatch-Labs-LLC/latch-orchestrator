# Latch Orchestrator — Agent Harness Mobile + Control Plane

Mobile agent harness for automated work orchestration: an offline-first PWA
(biometric approvals, push notifications, one-handed reachability) backed by a
real **orchestrator control plane** — a task fleet with pluggable worker
engines, human-in-the-loop approval gates, live SSE streaming, and a
hash-chained audit ledger.

```
┌──────────────────────────  mobile PWA (Vite + React 19)  ─────────────────────┐
│  Dashboard · Tasks · Harnesses · Approvals · Account (offline queue, SSE)     │
└──────────────────────────────────┬────────────────────────────────────────────┘
                                   │  REST + SSE, Bearer key
┌──────────────────────────────────▼────────────────────────────────────────────┐
│  control plane (Express + TS, server/)                                        │
│  • /api/v1/tasks      launch · approve · reject · pause · resume · cancel      │
│  • /api/v1/sync       offline action replay (idempotent, client-id adoption)   │
│  • /api/v1/stream     SSE: tasks | notifications | harnesses | audit           │
│  • /api/v1/harnesses  worker registry with live telemetry                      │
│  • /api/v1/audit      hash-chained decision ledger (tamper-evident)            │
│  • TaskRunner         step machine: gates, pause/resume, crash recovery        │
│  • Executors          simulation (zero-dep) | latch (real harness runs)        │
└───────────────────────────────────────────────────────────────────────────────┘
```

## Run it

```bash
npm install

# Both control plane (127.0.0.1:8785) and web app (127.0.0.1:3000):
npm run dev

# Or separately:
npm run server      # control plane only
npm run dev:web     # PWA only
```

Open **http://127.0.0.1:3000**. The app boots in **demo mode** (fully
self-contained simulation — explore everything with zero infrastructure).
To attach it to the real cluster: **Account → flip Demo Cluster off** — it
connects to `http://127.0.0.1:8785/api/v1` with the demo key and every task
you launch starts executing on the orchestrator.

## The product loop

1. **Launch** — New Task picks a harness (browser / container / code / api /
   swarm), a priority (p0–p2) and an objective. The cluster queues it, attaches
   a worker, and drives the canonical step machine.
2. **Gate** — privileged work (p0/p1 on container/code/swarm) parks at a
   *critical approval*: the phone raises a biometric-gated approval sheet with
   the exact command and diff. **Approve** unblocks the worker; **Reject**
   aborts it safely.
3. **Observe** — logs stream live over SSE; harness telemetry (CPU, memory,
   active containers) updates every few seconds; artifacts (diffs, reports,
   screenshots) attach to the task record.
4. **Audit** — every decision (create, gate request, grant, reject, cancel)
   lands in `server/data/audit.jsonl`, each record bound to the previous
   record's sha256. `GET /api/v1/audit` returns the ledger with a chain
   verification verdict; any historical edit breaks verification.
5. **Recover** — tasks found mid-flight at boot are re-queued automatically;
   state survives restarts in `server/data/state.json`.

## Worker engines (executors)

| executor    | what it does | enable |
|---|---|---|
| `simulation` | deterministic, realistic pipelines per harness type — full product surface with no credentials | default |
| `latch` | real work: spawns the **Latch harness** headless (`latch -p "<objective>"`) in a per-task git workspace, streams output as tool logs, attaches the real `git diff` as an artifact | `EXECUTOR=latch` |

The latch executor needs `LATCH_API_KEY` (and the `latch` binary, found via
`LATCH_BIN` or `~/.local/bin/latch`). See `.env.example` for the full config.

## API (v1)

Auth: `Authorization: Bearer <key>` (SSE: `?api_key=`). Keys: `$ORCHESTRATOR_API_KEY` plus the app's demo token (`xl_live_demotoken_7f92b4981a`) unless `ALLOW_DEMO_KEY=false`.

| method & path | purpose |
|---|---|
| `GET /api/v1/health` | liveness probe |
| `GET /api/v1/cluster` | status the app banner polls |
| `GET /api/v1/tasks` · `GET /api/v1/tasks/:id` | fleet state |
| `POST /api/v1/tasks` | launch `{title, prompt, objective, priority, harnessType}` |
| `POST /api/v1/tasks/:id/approve` · `/reject` | resolve the gate `{stepId}` |
| `POST /api/v1/tasks/:id/pause` · `/resume` · `/cancel` | operator flow control |
| `POST /api/v1/sync` | offline replay `{actions: PendingAction[]}` |
| `GET /api/v1/harnesses` · `POST /api/v1/harnesses/:id/restart` | worker fleet |
| `GET /api/v1/notifications` · `POST /api/v1/notifications/read` | inbox |
| `GET /api/v1/audit` | ledger tail + chain verdict |
| `GET /api/v1/stream` | SSE |

## Tests

```bash
npm run test:e2e     # boots the real control plane on :8791 and drives the
                     # full lifecycle: launch → gate → approve/reject →
                     # pause/resume → offline sync → SSE → audit tamper check
npm run lint         # app typecheck
npm run lint:server  # server typecheck
```

The e2e suite uses its own port (8797) and temp data dir; it never touches
port 8785 or your real `server/data`.

## Layout

```
server/
  index.ts        control plane: routes, auth, SSE, telemetry, recovery
  runner.ts       TaskRunner step machine + approval gates
  executors.ts    simulation | latch worker engines
  store.ts        JSON persistence + hash-chained audit ledger
  types.ts        domain contract (re-exported from the app — one source of truth)
  test.e2e.ts     end-to-end suite
src/
  services/orchestrator.ts   REST + SSE client (reachability probe, reconnect)
  services/harnessApi.ts     dual-mode seam: real cluster | demo simulation
  components/ · views/       the mobile product surface
```

## Provenance

The mobile app originated as an AI Studio export ("Remix xLaunch Agent
Harness Mobile"); the control plane, executors, runner, store, audit ledger,
and service-layer rewrite are the Latch Orchestrator product code. The
`latch` executor drives the Latch harness (thin-fork distribution of ZCode,
MIT) strictly through its public CLI.
