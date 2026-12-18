import crypto from 'node:crypto';
import { promisify } from 'node:util';
import type { Request, Response, NextFunction } from 'express';
import type { AuthRole, AuthUser } from '../src/types/nutrition.ts';
import type { DataStore, StoredUser } from './store.ts';
import {
  decryptTotpSecret,
  deriveTotpEncryptionKey,
  encryptTotpSecret,
} from './totp.ts';

const scryptAsync = promisify(crypto.scrypt) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number
) => Promise<Buffer>;

interface TokenPayload {
  jti: string;
  sub: string;
  email: string;
  displayName: string;
  role: AuthRole;
  iat: number;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
  authTokenJti?: string;
}

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const MAX_RATE_LIMIT_KEYS = 10_000;

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, salt, 64);
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = await scryptAsync(password, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function timingSafeStringMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function generateOpaqueToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function validateEmail(email: string): string | null {
  const cleaned = email.trim().toLowerCase();
  if (!cleaned || cleaned.length > 160) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) return null;
  return cleaned;
}

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    return 'Password must be between 10 and 128 characters.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

export class AuthService {
  private readonly signingKey: Buffer;
  private readonly totpKey: Buffer;
  private readonly store: DataStore;
  private readonly revokedTokens = new Map<string, number>();
  private readonly authAttempts = new Map<string, number[]>();
  private lastCleanupAt = Date.now();

  constructor(store: DataStore, customSecret?: string, customTotpKey?: string) {
    this.store = store;
    const rawSecret = (customSecret ?? process.env.SESSION_SECRET ?? '').trim();
    if (!rawSecret) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('SESSION_SECRET environment variable must be configured in production.');
      }
      if (process.env.NODE_ENV !== 'test') {
        console.warn(
          '[MIZANUTRA Auth] SESSION_SECRET is not set; using an ephemeral random development signing key.'
        );
      }
      this.signingKey = crypto.randomBytes(32);
    } else {
      this.signingKey = crypto.createHash('sha256').update(rawSecret).digest();
    }
    this.totpKey = deriveTotpEncryptionKey(customTotpKey, this.signingKey);

    this.hydrateRevokedTokens();
  }

  public encryptTotpSecret(plainSecret: string): string {
    return encryptTotpSecret(plainSecret, this.totpKey);
  }

  public decryptTotpSecret(encryptedEnvelope: string): string {
    return decryptTotpSecret(encryptedEnvelope, this.totpKey);
  }

  public hydrateRevokedTokens(): void {
    const now = Date.now();
    this.revokedTokens.clear();
    for (const entry of this.store.read().revokedTokens) {
      if (entry.exp >= now) {
        this.revokedTokens.set(entry.jti, entry.exp);
      }
    }
  }

  public getConfiguredPasscode(): string {
    return (process.env.ADMIN_PASSCODE ?? '').trim();
  }

  public isEnvPasscodeConfigured(): boolean {
    return this.getConfiguredPasscode().length > 0;
  }

  public cleanupExpiredRateLimits(windowMs = 10 * 60 * 1000): void {
    const now = Date.now();
    for (const [key, timestamps] of this.authAttempts.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) {
        this.authAttempts.delete(key);
      } else {
        this.authAttempts.set(key, fresh);
      }
    }
    this.lastCleanupAt = now;
  }

  public checkRateLimit(clientKey: string, maxRequests = 20, windowMs = 10 * 60 * 1000): boolean {
    const now = Date.now();
    if (now - this.lastCleanupAt > 60_000 || this.authAttempts.size > MAX_RATE_LIMIT_KEYS) {
      this.cleanupExpiredRateLimits(windowMs);
      if (this.authAttempts.size >= MAX_RATE_LIMIT_KEYS) {
        // LRU eviction of oldest inserted key
        const firstKey = this.authAttempts.keys().next().value;
        if (firstKey !== undefined) this.authAttempts.delete(firstKey);
      }
    }

    const recent = (this.authAttempts.get(clientKey) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      // Refresh LRU insertion order
      this.authAttempts.delete(clientKey);
      this.authAttempts.set(clientKey, recent);
      return false;
    }
    recent.push(now);
    this.authAttempts.delete(clientKey);
    this.authAttempts.set(clientKey, recent);
    return true;
  }

  public getRateLimitMapSize(): number {
    return this.authAttempts.size;
  }

  public issueToken(user: AuthUser): string {
    const now = Date.now();
    const payload: TokenPayload = {
      jti: crypto.randomUUID(),
      sub: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      iat: now,
      exp: now + TOKEN_TTL_MS,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.signingKey)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  public async revokeToken(jti: string, exp?: number): Promise<void> {
    const now = Date.now();
    const resolvedExp = exp ?? now + TOKEN_TTL_MS;
    for (const [id, expiry] of this.revokedTokens.entries()) {
      if (expiry < now) this.revokedTokens.delete(id);
    }
    this.revokedTokens.set(jti, resolvedExp);
    await this.store.mutate((draft) => {
      draft.revokedTokens = draft.revokedTokens.filter((r) => r.exp >= now && r.jti !== jti);
      draft.revokedTokens.push({ jti, exp: resolvedExp });
    });
  }

  public verifyToken(token: string): { user: AuthUser; jti: string; exp: number } | null {
    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0) return null;
    const encoded = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    if (!encoded || !sig) return null;

    const expectedSig = crypto
      .createHmac('sha256', this.signingKey)
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    let payload: TokenPayload;
    try {
      payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    } catch {
      return null;
    }

    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      typeof payload.jti !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp < Date.now()
    ) {
      return null;
    }

    if (this.revokedTokens.has(payload.jti)) {
      return null;
    }

    // Optional break-glass admin via configured server passcode
    if (payload.sub === 'env-admin') {
      if (!this.isEnvPasscodeConfigured() || payload.role !== 'admin') {
        return null;
      }
      return {
        user: {
          id: 'env-admin',
          email: payload.email,
          displayName: payload.displayName,
          role: 'admin',
        },
        jti: payload.jti,
        exp: payload.exp,
      };
    }

    // O(1) indexed account lookup for named admins and standard members
    const dbUser: StoredUser | undefined = this.store.findUserById(payload.sub);
    if (!dbUser || dbUser.role !== payload.role) {
      return null;
    }

    return {
      user: {
        id: dbUser.id,
        email: dbUser.email,
        displayName: dbUser.displayName,
        role: dbUser.role,
        reviewerId: dbUser.reviewerId ?? null,
        emailVerified: Boolean(dbUser.emailVerified),
        totpEnabled: Boolean(dbUser.totpEnabled),
      },
      jti: payload.jti,
      exp: payload.exp,
    };
  }

  public extractBearerUser(req: Request): { user: AuthUser; jti: string; exp: number } | null {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    return this.verifyToken(token);
  }

  public requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const verified = this.extractBearerUser(req);
    if (!verified) {
      res.status(401).json({
        error: 'Authentication required.',
        code: 'UNAUTHENTICATED',
      });
      return;
    }
    req.authUser = verified.user;
    req.authTokenJti = verified.jti;
    next();
  };

  public requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const verified = this.extractBearerUser(req);
    if (!verified) {
      res.status(401).json({
        error: 'Administrator sign-in required.',
        code: 'UNAUTHENTICATED',
      });
      return;
    }
    if (verified.user.role !== 'admin') {
      res.status(403).json({
        error: 'Administrator privileges required.',
        code: 'FORBIDDEN_ADMIN_ONLY',
      });
      return;
    }
    req.authUser = verified.user;
    req.authTokenJti = verified.jti;
    next();
  };
}
