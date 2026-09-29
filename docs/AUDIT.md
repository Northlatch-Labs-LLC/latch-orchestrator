# Latch Development Audit — 2026-09-29

Requested by the founder: identify every wrong product/architecture decision,
then unify. Honest, no spin. Companion: DECISIONS.md.

## The wrong decisions (owner: me unless noted)

| # | Decision | Why it was wrong | Status |
|---|----------|------------------|--------|
| W1 | Battle-tested the TERMINAL as the product surface | The contract's own production path says the app is the primary artifact; I shipped the engine and called it the product | Overtaken by events; root cause of the first founder pushback |
| W2 | **Rebuilt a minimal Expo app instead of carrying the designed app forward** | Discarded the accepted design investment (Fluid cards, VisualPipeline, sheets, one-handed UX). The designed app in `product/src` IS the spec; my `mobile/` skeleton replaced it with something plainer | **The core miss to fix now** |
| W3 | Served the designed web app wrapped in the DeviceFrame chrome on desktop | The phone costume in a browser window reads as a mockup; should have been fullscreen or native from day one | Frame must never appear in production |
| W4 | Replaced the web URL's app with the admin console entirely | Founder-ratified (FR-1) but executed as removal, not addition — the designed app lost its home | Restore alongside admin (see plan) |
| W5 | Handing a 48-char token to type on a phone | Standard pairing UX existed; I shipped auth without a pairing path | FIXED (QR pairing, device tokens) |
| W6 | Product-shaping choices made silently (Expo stack, PWA retirement, demo-token lockout) | Founder's trust, explicitly called out | FIXED (DECISIONS.md; FR/EC protocol) |
| W7 | Took the Synapse deploy to the edge of launch before the founder re-fenced fronts | Attention split across products during a Latch-critical window | Front discipline since enforced |
| W8 | Left "xLaunch" strings in the designed app's UI | Brand drift in the product surface | FIXED (v1 Step 3 brand sweep; zero xLaunch strings in src/ + index.html) |
| W9 | Deployed Latch onto the gridframes provider's SHARED edge host (shared registry namespace, shared deploy keys, shared wildcard DNS) | gridframes.app is a service provider, not Northlatch infra; Latch was mandated its own NEW Northlatch team account (Northlatch Ops + Northlatch Labs are at allocation max). Wrong isolation boundary and wrong ownership from the first rsync | **FIXED 2026-09-29 — Latch redeployed on the Orchestrator account's own machine (gf-29-latch) at https://latch.xlaunch.work; every Latch artifact stripped from the shared host** |

## The right decisions (keep)

Control-plane architecture (orchestrator + real engine + metered gateway +
audit chain) · fail-closed auth with device tokens + QR pairing · admin
console (FR-1) · atomic persistence · DECISIONS.md protocol · the hardened
executor contract (provider-config provisioning).

## The unified product (one product, three surfaces, one truth)

```
                    ┌─────────────────────────────────────┐
                    │  Orchestrator (control plane)        │
                    │  latch.gridframes.app · tokens ·     │
                    │  audit · real engine runs            │
                    └──────────┬──────────────┬────────────┘
                               │              │
              ┌────────────────┘              └───────────────┐
      MOBILE APP (primary)                             ADMIN CONSOLE (web)
      the DESIGNED app (product/src)                   desktop-first, no-build
      delivered as a REAL native app                   fleet/pairing/tokens/audit
      (path = founder decision pending)                (live, ratified FR-1)
                               │
                    ┌──────────┴──────────┐
                    │ /m — the same designed app,  │
                    │ served as fullscreen web      │
                    │ fallback (no DeviceFrame,     │
                    │ ever)                         │
                    └───────────────────────────────┘
```

- ONE designed app codebase (`product/src`) — the spec. Phone delivery path
  decided by the founder (wrap vs port; question pending).
- ONE backend. No parallel minimal apps: `mobile/` skeleton is parked until
  the path decision; it is not the product.
- The web never shows the DeviceFrame; native never shows a browser.

## Delivery plan (post-decision)

1. Sweep W8 branding in the designed app.
2. Strip DeviceFrame from production rendering (fullscreen always).
3. Restore the designed app at `/m` alongside the admin console.
4. Execute the chosen phone-delivery path → installable app on the founder
   phone, QR-paired.
5. Push notification wiring (the gate events), then the streaming executor.
