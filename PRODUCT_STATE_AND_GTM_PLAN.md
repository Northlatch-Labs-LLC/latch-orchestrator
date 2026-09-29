# Latch Orchestrator — Codebase State & Go-To-Market Plan

## Executive Summary

Latch Orchestrator is an offline-first mobile PWA and native Android app for automated work orchestration. It enables users to launch agent missions from their phones, observe execution over live SSE streaming, approve critical operations with biometric gates (fingerprint/Face ID), and maintain a tamper-evident, hash-chained audit ledger.

This document provides a comprehensive audit of the current state of the codebase, system architecture, test coverage, and a concrete phased plan to finish the product and successfully bring it to market.

---

## 1. System Architecture & Component Overview

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  Mobile PWA & Android App (Vite + React 19 + Capacitor 8)                    │
│  • Dashboard · Tasks · Harnesses · Approvals · Account                      │
│  • Offline queue · SSE live stream · Biometric gating                        │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │  REST + SSE (Bearer Token / Session)
┌──────────────────────────────────────▼───────────────────────────────────────┐
│  Control Plane Server (Express + TS, server/)                                 │
│  • /api/v1/tasks        Task lifecycle (launch, gate, approve, pause, etc)  │
│  • /api/v1/sync         Offline action replay (idempotent)                   │
│  • /api/v1/stream       SSE event stream (tasks, harnesses, audit, inbox)    │
│  • /api/v1/audit        Hash-chained decision ledger (SHA-256)               │
│  • /auth/login          Password authentication & session management          │
│  • TaskRunner & Engine  Step machine + Executors (simulation | latch)          │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Core Components
- **Control Plane (`server/`)**: Express server built with TypeScript (`server/index.ts`), handling task scheduling, runner state machine (`server/runner.ts`), executors (`server/executors.ts`), authentication (`server/auth.ts`), and token/JSON persistence (`server/store.ts`).
- **Frontend App (`src/`)**: React 19 + Vite web app with TailwindCSS and Motion animations, designed for one-handed mobile reachability and wrapped with Capacitor for native Android deployment.
- **Audit Ledger (`server/store.ts`)**: Hash-chained ledger stored in `server/data/audit.jsonl` where every state transition or human approval binds to the SHA-256 digest of the preceding record.

---

## 2. Current Codebase State Assessment

### 2.1 Code Quality & Type Safety
- **Client Linting (`npm run lint`)**: `tsc --noEmit` passes with 0 type errors.
- **Server Linting (`npm run lint:server`)**: `tsc -p server --noEmit` passes with 0 type errors.
- **Single Source of Truth**: Data types and domain interfaces are defined in `server/types.ts` and cleanly re-exported for the UI layer (`src/types/orchestrator.ts`).

### 2.2 Test Suite & Verification (`npm run test:e2e`)
The repository features an end-to-end integration test suite (`server/test.e2e.ts`) running on isolated ports and temporary directories. All **29 E2E test checks pass**:
1. Health & Status probes (`/api/v1/health`, `/api/v1/cluster`).
2. Authentication & Authorization enforcement (bearer tokens, session cookies, 401 response handling).
3. Rate limiting and security checks (3 invalid login attempts trigger lockouts).
4. Full task lifecycle (launch → gate → approval/rejection → pause/resume → completion).
5. Offline sync replay & client ID adoption.
6. SSE event streaming delivery.
7. Audit chain hash verification and tamper detection.
8. State persistence across crash recovery.

### 2.3 Production Infrastructure & Deployment State
- **URL**: `https://latch.xlaunch.work` (Cloudflare wildcard → gridframes edge → machine).
- **Environment**: Rented Incus VM `gf-29-latch` (size m-2: 1 vCPU / 2 GB RAM / 20 GB disk) on team Orchestrator (`ops@northlatch.dev`).
- **Workload**: Containerized as `latch-orchestrator:1.0.0` capped at 1.0 CPU / 1536 MB RAM with volume persistence (`/data`).
- **Automated Backups**: Root cron on `gf-29-latch` taking daily state tarballs at 03:30 with a 7-day retention policy.

---

## 3. Product Finish Line & Go-To-Market (GTM) Roadmap

To transition Latch Orchestrator from deployment verification to market launch, work is organized into four distinct phases:

### Phase 1: v1 Release & Launch Readiness (Current Milestone)
- [x] **Web Experience Consolidation**: Standalone app served fullscreen at root path; legacy admin panel removed.
- [x] **Secure Email/Password Auth**: Passphrase login (`POST /auth/login`) with scrypt password hashing, session tokens, and lockout protection.
- [x] **Native Android Build**: Capacitor integration with fingerprint approval via `@capacitor-community/native-biometric`.
- [x] **Deployment Verification**: Production release on `latch.xlaunch.work` with automated daily backups.
- [ ] **Live Gateway Key Provisioning**: Configure production `LATCH_API_KEY` in server environment to enable real agent runs.

### Phase 2: Production Hardening & Engagement (Post-Launch - Weeks 1-2)
- [ ] **Push Notifications**: Integrate FCM / APNS push alerts for gate approvals (P0/P1 tasks) and mission completions.
- [ ] **Database Migration (PostgreSQL)**: Transition JSON file storage (`state.json`, `audit.jsonl`) to PostgreSQL with automated zero-downtime migrations.
- [ ] **Container Workspace Isolation**: Enforce per-task container sandboxing and process resource limits.
- [ ] **Real-Time Streaming Protocol**: Implement bi-directional WebSocket/SSE protocol streaming for interactive agent step execution.

### Phase 3: Team Collaboration & Workspace Monetization (Month 1)
- [ ] **Multi-Tenant Workspaces**: Role-Based Access Control (RBAC) separating Operators (launch) from Approvers (biometric gates).
- [ ] **Budget Caps & Cost Dashboard**: Live burn rate tracking, time-to-cap telemetry, and per-task expenditure views.
- [ ] **Mission Template Library**: Standardized multi-step workflow templates (e.g., security sweep, release deployment, swarm analysis).

### Phase 4: Public Distribution & Platform Scaling (Months 2-3)
- [ ] **Mobile Store Distribution**: Google Play Store & Apple App Store listing with automated CI/CD deployment pipelines.
- [ ] **Template & Agent Marketplace**: Monetized template ecosystem allowing third-party agent capability extensions.
- [ ] **SLA & High Availability**: Multi-region failover, public status page, and automated incident monitoring.

---

## 4. Key Execution Actions for Launch

1. **Environment Configuration**: Ensure `LATCH_API_KEY` is present in production server environment for live execution.
2. **APK Distribution**: Install `Latch-1.0.1.apk` on mobile devices pointing to `https://latch.xlaunch.work/api/v1`.
3. **Audit Verification**: Periodically monitor `GET /api/v1/audit` to guarantee ledger chain integrity (`chainOk: true`).
