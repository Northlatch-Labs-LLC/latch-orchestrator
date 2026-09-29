# DECISIONS — Latch Orchestrator

Founder-ratified decisions (FR) vs engineering calls I made and logged (EC).
Nothing product-shaping gets decided silently. New entries on top.

## 2026-09-29

- **FR-4** Domain ruling (founder order): Latch serves at
  **https://latch.xlaunch.work** — Northlatch solution on the Northlatch
  zone; gridframes.app remains the service provider only. Edge router
  `/data/xlaunch/proxy/dynamic/latch.yaml` (Cloudflare wildcard → gridframes
  edge → machine); `latch.gridframes.app` 301s to the zone name permanently.
- **FR-5** Latch runs on the gridframes **Orchestrator team account**
  (ops@northlatch.dev, $25/mo Team plan) under its own rented machine —
  provisioned as GridFrames support per founder order ("create the access
  and the necessary for Latch as Gridframes support"): Incus VM `gf-29-latch`
  on the provider host, per-team bridge `gf-team-29`, machine row (m-2)
  registered, server attached via the standard API with the dedicated
  `latch-deploy` key. Shared-host deployment fully removed (W9 closed).
- **EC-7** Machine size **m-2** (1 vCPU / 2 GB / 20 GB), not the $6 m-1:
  the on-machine Docker build path (npm ci + vite) OOMs at 1 GB. Founder
  can downsize later; the running container is capped at 1.0 CPU / 1536 MB.
- **EC-8** Image delivery is `docker save | docker load` from the gridframes
  host registry to the machine. Git-based platform builds are blocked by the
  229 MB SEA engine binary (GitHub 100 MB hard limit; LFS/release-assets are
  the Phase-2 options). Deployment story: support-side rebuild → load →
  service restart.
- **FR-3** Infrastructure ownership (founder ruling, verbatim intent):
  gridframes.app is a **service provider**, NOT Northlatch infrastructure.
  Latch is a Northlatch solution and must run under its own **NEW Northlatch
  team account** on the provider. The existing team accounts — **Northlatch
  Ops** and **Northlatch Labs** — are at their resource-allocation max and
  must NOT host Latch. The current deployment (Latch containers on the
  provider's shared edge host, shared registry namespace, shared deploy keys,
  shared wildcard DNS) violates this ruling: migrate Latch to the new account,
  then remove every Latch artifact from the shared host.

## 2026-09-28

- **FR-1** `latch.gridframes.app` = desktop admin console (founder chose over
  landing-page and keep-both). The mobile-styled web app is no longer served;
  the phone surface is the native Expo app.
- **FR-2** Phone pairing = QR code scan (founder chose over short code).
  Manual token paste stays as a fallback only.
- **EC-1** Admin console is plain HTML/CSS/JS, no framework, no build step
  (house pattern from xlaunch-agent-web: auditable, tiny supply-chain surface —
  addresses the founder's agent-code-vulnerability concern). One vendored
  dependency: qrcode.min.js (pinned local file, no CDN at runtime).
- **EC-2** Pairing: operator creates a pairing grant in the admin console →
  QR encodes {endpoint, pairingId, secret} → phone redeems → server issues a
  NEW device token. Grants: in-memory, 10-minute TTL, single-use. The operator
  token itself is never displayed in a QR and never leaves the desktop.
- **EC-3** Tokens: file store `data/tokens.json` (atomic writes) listing device
  tokens {token, label, createdAt, revokedAt}; the env operator token remains
  the master credential. Auth accepts master or any live device token
  (timing-safe compare). Admin can list (masked) and revoke.
- **EC-4** Expo app scans via expo-camera BarcodeScanner on the sign-in
  screen ("Scan pairing QR" primary, manual paste secondary).

## 2026-09-29 (FP-3 execution)

- **EC-9** Desktop build fix: pnpm hoisted mode never nested
  `brace-expansion@1` under `@electron/asar`'s bundled `minimatch@3`, which
  fell through to the incompatible hoisted v4 ("expand is not a function"
  during asar repack). Fixed by planting brace-expansion@1.1.12 (+ its two
  deps) at the conflict point. Hand-planted node_modules is lost on the next
  full install — the durable fix is a pnpm override / hoisting pattern, to
  land with the next engine commit.
