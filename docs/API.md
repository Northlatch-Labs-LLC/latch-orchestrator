# Latch Orchestrator — API & Headless Seams

Version 1.0 · 2026-09-28. Two seams, both versioned here:

1. **The control-plane API** (REST + SSE) — what the mobile app drives.
2. **The harness protocol seam** (`latch app-server`, NDJSON over stdio) — what
   the control plane drives. This is Latch's headless/cloud API.

Auth for (1): `Authorization: Bearer <ORCHESTRATOR_API_KEY>` on every request.
SSE authenticates with `?api_key=` (EventSource cannot set headers). The demo
token is honored only outside production.

## 1. Control-plane API (`/api/v1`)

| Method | Path | Body / notes |
|---|---|---|
| GET | `/healthz` | unauthenticated edge probe (Traefik/Docker) |
| GET | `/health` | orchestrator status (auth'd) |
| GET | `/cluster` | cluster banner: executor, audit chain state, uptime |
| GET | `/tasks` | all tasks (ordered) |
| GET | `/tasks/:id` | one task incl. steps, logs, artifacts |
| POST | `/tasks` | `{title, prompt?, objective, priority: p0\|p1\|p2, harnessType, id?}` — `id` adopts the client's offline-queued identity |
| POST | `/tasks/:id/approve` | `{stepId}` — resolves the biometric gate, unblocks the worker |
| POST | `/tasks/:id/reject` | `{stepId}` — aborts the gated step safely |
| POST | `/tasks/:id/pause` \| `/resume` \| `/cancel` | lifecycle control |
| POST | `/sync` | `{actions: PendingAction[]}` — offline queue replay (idempotent; `create_task` replays by id) |
| GET | `/harnesses` | worker registry + telemetry |
| POST | `/harnesses/:id/restart` | sandbox re-init |
| GET | `/notifications` | notification feed |
| POST | `/notifications/read` | `{ids?}` (omit = all) |
| GET | `/audit` | hash-chained ledger + `chainOk` verification verdict |
| GET | `/stream` | **SSE**: events `tasks`, `notifications`, `harnesses`, `audit`, `heartbeat` (15s) |

### Execution model

`TaskRunner` walks canonical steps per `harnessType`. Privileged work (p0/p1)
parks at a **critical approval gate** — the phone raises the biometric sheet;
`approve`/`reject` resolve it. Crash recovery re-queues mid-flight tasks on
boot; state persists atomically (tmp+rename+fsync), the audit ledger is
append-only JSONL where each record binds the previous record's sha256.

### Executors

- `simulation` (default) — deterministic pipelines; the whole product works
  with zero credentials.
- `latch` (`EXECUTOR=latch`) — real execution: spawns the latch harness in a
  per-task git workspace, streams output as tool logs, attaches the git diff
  as an artifact. Env: `LATCH_BIN`, `LATCH_GATEWAY_URL`, `LATCH_API_KEY`.

## 2. Harness headless seam — `latch app-server` (NDJSON stdio)

Client: `server/latch-proto.ts` (`LatchProtoClient`). Proven live 2026-09-28
against the runtime bundle + mock gateway (probe transcript in
`docs/PROBE-PROTOCOL.md`). Wire contract:

- Requests (either direction): `{"id": "...", "method": "...", "params": {...}}`
- Responses: `{"id": "...", "result": ... | "error": {...}}`
- Notifications (server → client): `{"method": "...", "params": {...}}`
- **The protocol is bidirectional**: the server sends client-directed requests
  the host must answer. Two are required for a session to run:
  - `session/requestRuntimePreferences` → result
    `{nativeSearchEnhancementsEnabled, memoryEnabled, askUserQuestionAutoResolutionEnabled, modelContextBudgetStrategy: "legacy"|"preflight-v1"}`
  - `interaction/requestOfficialMcpAuthHeaders` → `{}` disables official MCP
    auth (headless).

### Session lifecycle (probe-verified)

1. `runtime/capabilities` → `{independentPlanState: true}`
2. `session/create` `{workspace: {workspacePath, workspaceKey}}` → full state
   snapshot; the live session id arrives in `session/requestRuntimePreferences`
   params (`sessionId`)
3. `session/send` `{sessionId, content}` → `{accepted: true, stateRevision}` —
   the turn runs asynchronously
4. Stream: `state.updated` (status running/idle, prompt lifecycle),
   `v4/telemetry/event`, `computer-use/operation-event`
5. `session/close` `{sessionId}`

### Integration path (the orchestrator's next executor)

Map protocol facts onto the control plane: `state.updated` → task logs/progress;
pending-permission projections in the snapshot → the approval gate (biometric
sheet); final assistant message via `session/messages` → task result; per-task
`workspacePath` → per-task git workspace (diff artifact). The client already
correlates requests, answers host-directed asks, and forwards notifications.

## Deployment contract (single container, minimum resources)

- `NODE_ENV=production`, `ORCHESTRATOR_API_KEY` required (fail-closed),
  `APP_ORIGIN` pins CORS, `DATA_DIR` on a volume (state + audit + workspaces).
- Serves the built PWA from the same origin; `/healthz` for probes.
- Traefik front: `latch.gridframes.app`, letsencrypt TLS.
