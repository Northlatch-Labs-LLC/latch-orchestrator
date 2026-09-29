# Latch Orchestrator — Agent Harness Mobile & Control Plane

[![E2E Test Suite](https://img.shields.io/badge/tests-e2e%20passing-brightgreen)](server/test.e2e.ts)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-blue)](package.json)
[![React](https://img.shields.io/badge/React-19.0-61dafb)](package.json)

**Latch Orchestrator** is an automated task orchestration platform featuring an offline-first mobile PWA and native Android app (with biometric approval gates, SSE streaming, and one-handed reachability) backed by a control plane task fleet with pluggable worker engines, human-in-the-loop gates, QR device pairing, and a tamper-evident, hash-chained audit ledger.

---

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  Mobile App / PWA (Vite + React 19 + Capacitor Android)                      │
│  • Task Fleet Dashboard · Offline Action Queue · Biometric Approvals · SSE   │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │ REST + SSE (Bearer Key)
┌──────────────────────────────────────▼───────────────────────────────────────┐
│  Express Control Plane (server/)                                             │
│  • REST API (/api/v1/*)      tasks · sync · harnesses · audit · pairing      │
│  • SSE Stream (/stream)      live task logs · telemetry · notifications      │
│  • TaskRunner Step Engine    canonical execution · approval gates · recovery │
│  • Executors                 simulation (zero-dep) | latch (real harness)   │
│  • Hash-Chained Audit Ledger tamper-evident SHA-256 decision chain           │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## Table of Contents

- [Key Features](#key-features)
- [Quickstart](#quickstart)
- [Mobile & Android Setup](#mobile--android-setup)
- [Device Pairing & Security](#device-pairing--security)
- [Worker Engines & Executors](#worker-engines--executors)
- [API Reference](#api-reference)
- [Environment Configuration](#environment-configuration)
- [Testing & Quality Assurance](#testing--quality-assurance)
- [Project Layout](#project-layout)
- [Provenance & License](#provenance--license)

---

## Key Features

- **Task Fleet & Step Engine**: Automated task lifecycle management across multiple harness types (`browser`, `container`, `code`, `api`, `swarm`) driven by canonical step state machines.
- **Human-in-the-Loop Approval Gates**: Privileged tasks (`p0`/`p1`) park at critical approval gates. The mobile client raises a biometric approval sheet with full command and diff inspection before execution proceeds.
- **Offline-First Synchronization**: Actions performed offline (task launches, approvals, rejections) are saved locally and replayed idempotently to `/api/v1/sync` upon reconnect.
- **Live Real-Time Streaming**: Server-Sent Events (SSE) deliver real-time task logs, CPU/memory telemetry, notification alerts, and audit events.
- **Tamper-Evident Hash-Chained Audit Ledger**: Every decision (create, gate request, approval, rejection, pause, cancel) is appended to `audit.jsonl` with a SHA-256 link to the previous record. Verification (`GET /api/v1/audit`) detects any historical modification.
- **Crash Recovery & Persistence**: Unfinished tasks mid-flight are automatically re-queued upon server restart. State and ledger persist safely in atomic JSON stores.

---

## Quickstart

### Prerequisites

- **Node.js**: v18.x or higher
- **npm**: v9.x or higher

### Installation & Running Locally

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start Dev Environment** (launches both control plane and web app):
   ```bash
   npm run dev
   ```
   - **Control Plane API**: `http://127.0.0.1:8785/api/v1`
   - **Mobile PWA / Web App**: `http://127.0.0.1:3000`

3. **Or Run Services Separately**:
   ```bash
   npm run server    # Control Plane only (Express + TS)
   npm run dev:web   # Mobile PWA only (Vite)
   ```

### Demo Mode vs. Real Cluster

- **Demo Mode**: By default, the PWA opens in self-contained simulation mode, requiring zero external infrastructure or credentials.
- **Connect to Cluster**: In the app, navigate to **Account → Demo Cluster toggle** and flip it off. It will connect directly to `http://127.0.0.1:8785/api/v1` with the default demo token (`xl_live_demotoken_7f92b4981a`).

---

## Mobile & Android Setup

The mobile application is built using **Vite + React 19** and wrapped for native mobile platforms using **Capacitor**.

### Android Build Commands

To build and sync the Web PWA into the native Android wrapper:

```bash
# Build Vite production web assets
npm run build

# Sync assets to Capacitor Android project
npx cap sync android

# Open project in Android Studio
npx cap open android
```

The Capacitor configuration resides in `capacitor.config.ts`, and the native project files are in `android/`.

---

## Device Pairing & Security

Latch Orchestrator uses a multi-tiered token architecture:

1. **Master Operator Token**: Configured via `ORCHESTRATOR_API_KEY` in environment.
2. **Device Tokens**: Issued via QR code pairing.
   - Operators create a pairing grant in the desktop admin console.
   - The phone scans the generated QR code (`{endpoint, pairingId, secret}`).
   - The server exchanges the single-use grant for a dedicated, revokable device token stored in `server/data/tokens.json`.
3. **Demo Token**: Accepted for quick local evaluation unless `ALLOW_DEMO_KEY=false`.

---

## Worker Engines & Executors

Configured via `EXECUTOR` environment variable:

| Executor | Description | How to Enable |
|---|---|---|
| `simulation` | Deterministic simulation of multi-step harness workflows with tool logs and diff artifacts. No external dependencies required. | `EXECUTOR=simulation` (Default) |
| `latch` | Spawns the Latch harness headless CLI in per-task isolated git workspaces. Streams live execution stdout/stderr and captures `git diff` artifacts. | `EXECUTOR=latch` |

### Latch Executor Requirements

When `EXECUTOR=latch` is enabled, set the following environment variables:
- `LATCH_BIN`: Path to `latch` executable (defaults to `~/.local/bin/latch`)
- `LATCH_API_KEY`: API credential for gateway access
- `LATCH_GATEWAY_URL`: Optional gateway override URL
- `LATCH_TIMEOUT_MS`: Task timeout in milliseconds (default: 900,000 ms / 15 mins)

---

## API Reference

All `/api/v1/*` endpoints require authentication via header `Authorization: Bearer <token>` or query parameter `?api_key=<token>` (for SSE).

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/healthz` | Unauthenticated edge probe |
| `GET` | `/api/v1/health` | Authenticated orchestrator health probe |
| `GET` | `/api/v1/cluster` | Cluster banner, status, uptime, and audit chain verdict |
| `GET` | `/api/v1/tasks` | List all tasks in the fleet |
| `GET` | `/api/v1/tasks/:id` | Detailed task view with steps, logs, and artifacts |
| `POST` | `/api/v1/tasks` | Launch a task `{title, prompt, objective, priority, harnessType, id?}` |
| `POST` | `/api/v1/tasks/:id/approve` | Approve gated step `{stepId}` |
| `POST` | `/api/v1/tasks/:id/reject` | Reject gated step `{stepId}` |
| `POST` | `/api/v1/tasks/:id/pause` | Pause task execution |
| `POST` | `/api/v1/tasks/:id/resume` | Resume paused task |
| `POST` | `/api/v1/tasks/:id/cancel` | Safely cancel task |
| `POST` | `/api/v1/sync` | Replay offline pending action queue |
| `GET` | `/api/v1/harnesses` | Worker fleet registry and resource telemetry |
| `POST` | `/api/v1/harnesses/:id/restart` | Re-initialize worker sandbox |
| `GET` | `/api/v1/notifications` | Fetch notification feed |
| `POST` | `/api/v1/notifications/read` | Mark notifications as read |
| `GET` | `/api/v1/audit` | Retrieve audit ledger tail and SHA-256 verification status |
| `GET` | `/api/v1/stream` | **Server-Sent Events**: Streams `tasks`, `notifications`, `harnesses`, `audit` |

---

## Environment Configuration

Create a `.env` file in the root directory (refer to `.env.example`):

```ini
# Control Plane Port
PORT=8785

# Master API Key
ORCHESTRATOR_API_KEY=your_master_key_here

# Enable/disable built-in demo key (default: true)
ALLOW_DEMO_KEY=true

# Executor choice: simulation | latch
EXECUTOR=simulation

# Latch executor configuration (when EXECUTOR=latch)
LATCH_BIN=~/.local/bin/latch
LATCH_API_KEY=your_latch_api_key
LATCH_GATEWAY_URL=https://gateway.latch.xlaunch.work
LATCH_TIMEOUT_MS=900000

# Persistence directory (defaults to server/data/)
DATA_DIR=server/data
```

---

## Testing & Quality Assurance

The codebase includes an extensive end-to-end integration test suite and TypeScript typechecking across client and server.

```bash
# Run End-to-End Integration Suite (boots control plane on isolated port 8797)
npm run test:e2e

# Run Frontend Typecheck
npm run lint

# Run Control Plane Server Typecheck
npm run lint:server
```

### What `npm run test:e2e` Verifies

- Control plane lifecycle & auth enforcement
- Unattended vs. human-gated task workflows (`p0`/`p2`)
- Step-machine approval, rejection, pause, and resume mechanics
- Idempotent offline action queue synchronization (`/api/v1/sync`)
- Real-time Server-Sent Events (`/api/v1/stream`)
- Audit ledger append-only consistency and SHA-256 tamper detection
- Server restart & state crash recovery

---

## Project Layout

```
.
├── android/                   # Capacitor Android native project files
├── docs/                      # Technical documentation & API specs
│   ├── API.md                 # Control plane API & protocol seam specs
│   ├── AUDIT.md               # Audit ledger design & verification specs
│   └── RUNBOOK.md             # Operations & deployment runbook
├── public/                    # Web app static assets & PWA manifest
├── scripts/                   # Auxiliary development and mock gateway scripts
├── server/                    # Control Plane Backend (Express + TypeScript)
│   ├── auth.ts                # Token & session auth middleware
│   ├── executors.ts           # Simulation & Latch worker engines
│   ├── index.ts               # Control plane HTTP server, REST routes & SSE
│   ├── latch-proto.ts         # NDJSON stdio protocol client for Latch app-server
│   ├── runner.ts              # Canonical step machine & approval gates
│   ├── store.ts               # Atomic state store & SHA-256 audit ledger
│   ├── test.e2e.ts            # Complete end-to-end integration test suite
│   ├── tokens.ts              # QR pairing & device token persistence
│   └── types.ts               # Core domain contract types
├── src/                       # Frontend Web App / PWA (Vite + React 19)
│   ├── components/            # UI components (approvals, tasks, telemetry)
│   ├── hooks/                 # Custom React hooks (SSE, offline queue, sync)
│   ├── services/              # Orchestrator REST/SSE client & mock seam
│   ├── views/                 # Top-level view screens (Dashboard, Fleet, Tasks)
│   ├── App.tsx                # Main layout & routing
│   └── main.tsx               # App entrypoint
├── capacitor.config.ts        # Capacitor configuration
├── Dockerfile                 # Single-container production Docker build
├── package.json               # Dependencies & npm scripts
└── vite.config.ts             # Vite build configuration
```

---

## Provenance & License

- **Frontend App**: Originated as an AI Studio export (`Remix xLaunch Agent Harness Mobile`).
- **Control Plane & Engine**: The Express control plane, executors, runner, state store, audit ledger, and service layer are custom Latch Orchestrator product code.
- **License**: Private repository / Proprietary software.
