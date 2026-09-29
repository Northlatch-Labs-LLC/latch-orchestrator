/**
 * Password auth for humans (v1 Step 2). The operator credential is a readable
 * email + passphrase pair served from the environment (0600 .env, root) —
 * scrypt-verified timing-safe, rate-limited, issuing 30-day session tokens
 * stored in the existing token file. No new dependencies (node:crypto only).
 */
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

import { TokenStore } from './tokens';

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_FAILS = 3;
const LOCK_MS = 5 * 60 * 1000;

/** Timing-safe comparison of two secrets (length leak acceptable here). */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try { return timingSafeEqual(Buffer.from(a), Buffer.from(b)); } catch { return false; }
}

interface Attempt {
  fails: number;
  lockedUntil: number;
}

export class PasswordAuth {
  private readonly attempts = new Map<string, Attempt>();

  constructor(
    private readonly tokens: TokenStore,
    private readonly email: string,
    private readonly passwordHash: string, // scrypt(hex), derived at boot
    private readonly salt: string,
  ) {}

  /** Derive the stored scrypt hash for an environment passphrase. */
  static derive(password: string, salt: string): string {
    return scryptSync(password, salt, 32).toString('hex');
  }

  static configured(): boolean {
    return Boolean(process.env.OPERATOR_EMAIL && process.env.OPERATOR_PASSWORD);
  }

  static fromEnv(tokens: TokenStore): PasswordAuth | undefined {
    const email = process.env.OPERATOR_EMAIL || '';
    const password = process.env.OPERATOR_PASSWORD || '';
    if (!email || !password) return undefined;
    // Per-boot salt derived from the email: stable across restarts (sessions
    // survive), unique per deployment.
    const salt = scryptSync(email, 'latch-auth-salt-v1', 16).toString('hex');
    return new PasswordAuth(tokens, email, PasswordAuth.derive(password, salt), salt);
  }

  /** 3 failures → 5-minute lock per email+IP. */
  private locked(key: string): boolean {
    const a = this.attempts.get(key);
    return Boolean(a && a.lockedUntil > Date.now());
  }

  private recordFail(key: string): void {
    const a = this.attempts.get(key) ?? { fails: 0, lockedUntil: 0 };
    a.fails += 1;
    if (a.fails >= MAX_FAILS) {
      a.lockedUntil = Date.now() + LOCK_MS;
      a.fails = 0;
    }
    this.attempts.set(key, a);
  }

  /**
   * Verify credentials; on success issue a 30-day session token.
   * Returns `{ok}` or `{ok:false, locked}` — never says which factor failed.
   */
  login(email: unknown, password: unknown, ip: string): { ok: true; token: string; expiresAt: number } | { ok: false; locked: boolean } {
    const key = `${String(email).toLowerCase()}|${ip}`;
    if (this.locked(key)) return { ok: false, locked: true };
    const emailOk = typeof email === 'string' && safeEqual(email.toLowerCase(), this.email.toLowerCase());
    const passOk = typeof password === 'string' && safeEqual(
      PasswordAuth.derive(password, this.salt),
      this.passwordHash,
    );
    if (!emailOk || !passOk) {
      this.recordFail(key);
      return { ok: false, locked: this.locked(key) };
    }
    const token = this.tokens.issueSession(this.email, SESSION_TTL_MS);
    return { ok: true, token: token.token, expiresAt: token.expiresAt ?? Date.now() + SESSION_TTL_MS };
  }
}
