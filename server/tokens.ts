/**
 * Tokens + pairing — device identity (EC-2/EC-3 in DECISIONS.md).
 * Master credential: ORCHESTRATOR_API_KEY (env). Device tokens: file store.
 * Pairing grants: in-memory, 10-min TTL, single-use; redeem issues a device
 * token. The master token is never QR'd and never leaves the desktop.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, renameSync, mkdirSync, writeFileSync, openSync, closeSync, fsyncSync } from 'node:fs';
import path from 'node:path';

export interface DeviceToken {
  token: string;
  label: string;
  createdAt: string;
  revokedAt?: string;
  /** Session/device expiry epoch ms (password sessions: 30 days). */
  expiresAt?: number;
}

interface TokenFile {
  tokens: DeviceToken[];
}

// Onboarding convenience knob (EC-5): grant TTL in minutes via env, default 10.
const GRANT_TTL_MS = Number(process.env.LATCH_PAIRING_TTL_MIN || 10) * 60 * 1000;

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try { return timingSafeEqual(Buffer.from(a), Buffer.from(b)); } catch { return false; }
}

export class TokenStore {
  private readonly file: string;
  private tokens: DeviceToken[] = [];
  private grants = new Map<string, { secret: string; expiresAt: number }>();

  constructor(dir: string) {
    mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, 'tokens.json');
    this.tokens = this.load();
  }

  private load(): DeviceToken[] {
    if (!existsSync(this.file)) return [];
    try {
      const parsed = JSON.parse(readFileSync(this.file, 'utf8')) as TokenFile;
      return Array.isArray(parsed.tokens) ? parsed.tokens : [];
    } catch {
      return [];
    }
  }

  private persist(): void {
    const tmp = `${this.file}.tmp`;
    const fd = openSync(tmp, 'w');
    try {
      writeFileSync(fd, JSON.stringify({ tokens: this.tokens }, null, 2));
      fsyncSync(fd);
    } finally { closeSync(fd); }
    renameSync(tmp, this.file);
  }

  /** Valid master (env) credential? */
  isMaster(key: string): boolean {
    const master = process.env.ORCHESTRATOR_API_KEY || '';
    return master !== '' && safeEqual(key, master);
  }

  /** Valid, non-revoked device credential? */
  isDevice(key: string): boolean {
    return this.tokens.some(
      t => !t.revokedAt && (!t.expiresAt || t.expiresAt > Date.now()) && safeEqual(key, t.token),
    );
  }

  valid(key: string): boolean {
    return this.isMaster(key) || this.isDevice(key);
  }

  isMasterKey(key: string): boolean {
    return this.isMaster(key);
  }

  /** Issue a password-session token with a TTL (v1 Step 2). */
  issueSession(label: string, ttlMs: number): DeviceToken {
    const token: DeviceToken = {
      token: `latch_${randomBytes(24).toString("hex")}`,
      label: `session:${label}`,
      createdAt: new Date().toISOString(),
      expiresAt: Date.now() + ttlMs,
    };
    this.tokens.push(token);
    this.persist();
    return token;
  }

  issue(label: string): DeviceToken {
    const token: DeviceToken = {
      token: `latch_${randomBytes(24).toString('hex')}`,
      label: label.slice(0, 60),
      createdAt: new Date().toISOString(),
    };
    this.tokens.push(token);
    this.persist();
    return token;
  }

  /** Masked list for the admin surface — never returns full tokens. */
  list(): Array<Omit<DeviceToken, 'token'> & { token: string; last4: string }> {
    return this.tokens.map(t => ({
      ...t,
      token: `${t.token.slice(0, 8)}…`,
      last4: t.token.slice(-4),
    }));
  }

  revoke(prefixOrFull: string): boolean {
    const hit = this.tokens.find(t => !t.revokedAt && t.token.startsWith(prefixOrFull.replace(/…$/, '')));
    if (!hit) return false;
    hit.revokedAt = new Date().toISOString();
    this.persist();
    return true;
  }

  // ---- pairing grants ---------------------------------------------------------

  createGrant(): { pairingId: string; secret: string; expiresAt: number } {
    // opportunistic GC
    const now = Date.now();
    for (const [id, g] of this.grants) if (g.expiresAt < now) this.grants.delete(id);
    const pairingId = randomBytes(8).toString('hex');
    const secret = randomBytes(16).toString('hex');
    const grant = { secret, expiresAt: now + GRANT_TTL_MS };
    this.grants.set(pairingId, grant);
    return { pairingId, secret, expiresAt: grant.expiresAt };
  }

  /** Single-use redeem: consumes the grant, issues a device token. */
  redeem(pairingId: string, secret: string, label: string): DeviceToken | null {
    const grant = this.grants.get(pairingId);
    if (!grant) return null;
    this.grants.delete(pairingId); // single-use even on secret mismatch
    if (Date.now() > grant.expiresAt) return null;
    if (!safeEqual(secret, grant.secret)) return null;
    return this.issue(label);
  }
}
