# Latch v1 — Execution Plan (the working contract)

Approved 2026-09-29. One product: the designed mobile app + the orchestrator.
Five steps, each with a hard gate. No step starts before the previous gate is
green. No scope beyond this document without a founder-approved amendment.

Status: ⬜ pending · 🔄 in progress · ✅ done

---

## STEP 1 — The app becomes the website 🔄
**Actions**
1. Delete the admin panel (4 files in `admin/`). ✅ done
2. Remove its 4 API routes from `server/index.ts`; serve the built app (`dist/`) at `/`. ✅ done
3. `DeviceFrame.tsx`: production renders fullscreen — the phone-costume chrome
   and platform toggles exist in local dev only. ✅ done
4. Rebuild, boot locally in prod mode, verify.
**Gate:** `latch.gridframes.app` (after Step 5 deploy; locally now) shows the
designed app fullscreen; `/api/v1/admin/*` → 404; no frame anywhere.

## STEP 2 — Email + password on the server ⬜
**Actions**
1. New `server/auth.ts`: scrypt hashing (Node built-in crypto — no new
   dependency), timing-safe compare, rate limiter (3 fails → 5-min lock),
   session tokens = 32 random bytes in the existing `tokens.json` with
   30-day expiry, checked on every request.
2. `server/index.ts`: one open route `POST /auth/login` → `{token, expiresAt}`.
3. Credential: `OPERATOR_EMAIL` + `OPERATOR_PASSWORD` (readable four-word
   passphrase) in the server `.env` (0600 root).
4. Three new e2e cases: valid login works on `/tasks`; 3 bad passwords lock;
   expired/garbage token → 401. Full suite stays green.
**Gate:** curl login with email+password; lockout fires; no human ever sees a
48-char token again.

## STEP 3 — The app gets that login + brand sweep ⬜
**Actions**
1. Rewrite `SignInView.tsx`: email + password inputs, one Sign in button →
   `/auth/login`; token field and QR scanner deleted. Session drops into the
   existing storage field the client already reads — zero changes to any other
   view. Demo Mode button stays.
2. Brand sweep: every user-facing `xLaunch/xlaunch` string in `src/` → Latch
   (~6 files, string-level only).
**Gate:** local login works; `grep xLaunch src/` returns zero user-facing hits.

## STEP 4 — The signed Android APK ⬜
**Actions (toolchain already on this machine — JDK 21, Gradle, Android SDK 35)**
1. `npm i @capacitor/core @capacitor/cli @capacitor/android` → `cap init
   "Latch" com.northlatch.latch --web-dir=dist` → `npm run build` → `cap add android`.
2. Wire `@capacitor-community/native-biometric` as one branch in
   `BiometricService`: real fingerprint on the phone, current modal on web.
3. Keystore: one-time `keytool -genkeypair` (0600 + backup copy — losing it =
   new signing identity).
4. `JAVA_HOME=openjdk@21 ANDROID_HOME=~/Library/Android/sdk ./gradlew
   assembleRelease` → copy to `~/Desktop/Latch-1.0.0.apk`.
**Gate:** APK installs on the founder phone; login with the passphrase;
launch task; approve with the real fingerprint; task completes on the real
engine; the audit ledger records it.

## STEP 5 — Deploy, prove, hand over ⬜
**Actions**
1. Push repo → rebuild gf-host image → redeploy → add operator credential to
   the server `.env`.
2. Live proof (evidence file): web login, phone login, full task run with
   fingerprint approval, lockout, audit chain verify.
3. Backup + tested restore: tar of data volume (state, audit, sessions,
   tokens) + keystore + `.env`; wipe → restore → boot → audit verifies.
4. `RUNBOOK.md`: install APK, login, rotate passphrase, backup, rollback
   (previous image tag). `DECISIONS.md` updated.
**Delivered:** (1) `latch.gridframes.app` = your app as a real web app;
(2) `Latch-1.0.0.apk` on the Desktop; (3) one readable email+passphrase;
(4) the orchestrator running real engine work, audited; (5) the runbook.

---

**Out of scope for v1** (v2 list, founder-gated): push notifications,
Postgres, per-task containers, streaming sessions.

**Progress log**
- 2026-09-29 Step 1 actions 1–3 complete (local, uncommitted): admin deleted,
  routes removed, DeviceFrame prod-fullscreen. Action 4 (build+verify) next.
