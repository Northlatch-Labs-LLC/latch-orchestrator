# Latch Orchestrator — Product Execution Roadmap

The whole product, phase by phase. Each phase ships real value, gets its own
detailed plan (presented for approval before execution — the PLAN-v1
discipline), and cannot silently absorb scope.

## The product, one sentence

Your AI workforce on tap: launch governed agent missions from your phone,
watch them work live, approve the critical steps with your fingerprint, pay
only for metered work, and prove every decision in a tamper-evident ledger.

## Architecture (fixed — everything below builds inside it)

    PHONE (native app)  +  WEB (same app, fullscreen)
                 \              /
                  the orchestrator  (latch.gridframes.app)
                  sessions · tasks · approvals · audit
                          |
                  the Latch engine  (real agent execution)
                          |
                  the gateway  (one key · metered · capped)

## Phase 0 — FOUNDATION (done, live)

Orchestrator control plane · real engine executions through the metered
gateway · hash-chained audit ledger · crash-safe persistence · designed mobile
app UI · token infrastructure · GridFrames deployment with TLS.

## Phase 1 — SHIP v1 (approved, in motion — see PLAN-v1.md)

App becomes the website · email+password login · brand sweep · signed Android
APK with real fingerprint approvals · live proof, tested backup/restore,
runbook. **Gate: the founder runs a real task from their phone, end to end.**

## Phase 2 — PRODUCTION HARDENING (the week after v1)

- Push notifications: gate-waiting and completion events buzz the phone.
- Postgres behind the file store, with migrations (zero-downtime switch).
- Per-task container isolation + budget caps wired to the caps layer already
  built (per-call ceiling, session cap → per-task/per-operator budgets).
- Streaming sessions: the proven protocol client replaces one-shot runs —
  live agent output, protocol-level permission asks mapped to fingerprint.
- Automated nightly backups + restore drills; uptime monitoring + alerting.
**Gate: 30 days of unattended operation, zero data loss, one drill passed.**

## Phase 3 — TEAMS & REAL MONEY

- Production gateway key live (env flip once the founder issues it) — real
  model calls, real metering, real invoices.
- Workspaces: multiple operators, roles (who may launch p0 vs approve),
  per-person spend views.
- Cost dashboard: the rail data (burn rate, time-to-cap, per-task cost)
  rendered in the app.
- Mission templates: repeatable multi-step missions from the library.
**Gate: a second real user completes a mission under a budget cap.**

## Phase 4 — SCALE & STORE

- Play Store distribution + onboarding flow + product site.
- Marketplace rails (templates, eventually agents) — the ARTEFACT revenue
  features, re-scoped to the orchestrator.
- SLA posture: on-call, incidents, status page.
**Gate: first paying workspace.**

## Deliberately out until the founder calls it

Sui/payment rails · multi-region · marketplace payouts · desktop-native app.
The legacy ARTEFACT WS-B/C items (mission engine, swarm, revenue templates)
are subsumed by Phases 2–4 in orchestrator form — nothing is lost, everything
is re-sequenced around the product you actually pivoted to.

## Standing rules

1. No phase starts without an approved detailed plan (PLAN-<phase>.md).
2. Every product decision: FR (founder ratified) or EC (logged, reversible).
3. Evidence at every gate; the plan file is the single status truth.
