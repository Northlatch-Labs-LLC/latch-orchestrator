# DECISIONS — Latch Orchestrator

Founder-ratified decisions (FR) vs engineering calls I made and logged (EC).
Nothing product-shaping gets decided silently. New entries on top.

## 2026-09-29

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
