import crypto from 'node:crypto';
import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import type {
  AlgerianDish,
  ApprovalStatus,
  EncyclopediaRecordOverride,
  FoodItem,
  LocalizedText,
  NullableNutrientProfile,
  NutrientKey,
  NutritionDataOrigin,
} from '../src/types/nutrition.ts';
import {
  BASELINE_DISH_IDS,
  BASELINE_FOOD_IDS,
  buildUnifiedDishes,
  buildUnifiedFoods,
  detectDuplicateFood,
  exportEncyclopediaCsv,
  parseEncyclopediaCsv,
} from '../src/utils/encyclopediaEngine.ts';
import {
  AuthService,
  hashPassword,
  timingSafeStringMatch,
  validateEmail,
  validatePasswordStrength,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  AdminLoginBodySchema,
  ApprovalPatchBodySchema,
  CreateDishBodySchema,
  CreateFoodBodySchema,
  ImportCsvBodySchema,
  LoginBodySchema,
  PatchRecordBodySchema,
  RegisterBodySchema,
  SaveDiaryDayBodySchema,
} from './schemas.ts';
import { createDataStoreFromEnv, type DataStore } from './store.ts';

function asyncRoute(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void handler(req, res, next).catch(next);
  };
}

const NUTRIENT_KEYS: readonly NutrientKey[] = [
  'energyKcal',
  'proteinG',
  'carbsG',
  'fiberG',
  'sugarG',
  'totalFatG',
  'saturatedFatG',
  'sodiumMg',
  'potassiumMg',
  'phosphorusMg',
  'calciumMg',
  'ironMg',
  'vitaminCMg',
];

const VALID_ORIGINS = new Set<NutritionDataOrigin>([
  'laboratory_measured',
  'ingredient_calculated',
  'estimated',
  'research_needed',
]);

function parseTrustProxy(raw: string | undefined): number | boolean | string {
  const val = (raw ?? '').trim();
  if (!val) return 1;
  if (val === 'true') return true;
  if (val === 'false') return false;
  if (/^\d+$/.test(val)) return Number(val);
  return val;
}

function getClientIp(req: Request): string {
  return req.ip || req.socket?.remoteAddress || 'local';
}

type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';
const LOG_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 99,
};

function getConfiguredLogLevel(): LogLevel {
  const raw = (process.env.LOG_LEVEL ?? '').trim().toLowerCase();
  if (raw === 'debug' || raw === 'info' || raw === 'warn' || raw === 'error' || raw === 'silent') {
    return raw;
  }
  return process.env.NODE_ENV === 'test' ? 'error' : 'info';
}

function logStructuredEvent(
  level: Exclude<LogLevel, 'silent'>,
  payload: Record<string, unknown>
): void {
  const threshold = getConfiguredLogLevel();
  if (LOG_WEIGHT[level] < LOG_WEIGHT[threshold]) return;
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    service: 'mizanutra-api',
    ...payload,
  });
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

function sanitizeNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function sanitizeNutrientProfile(raw: unknown): NullableNutrientProfile {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out = {} as NullableNutrientProfile;
  for (const k of NUTRIENT_KEYS) {
    out[k] = sanitizeNullableNumber(obj[k]);
  }
  return out;
}

function sanitizePartialNutrients(raw: unknown): Partial<NullableNutrientProfile> {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out: Partial<NullableNutrientProfile> = {};
  for (const k of NUTRIENT_KEYS) {
    if (Object.prototype.hasOwnProperty.call(obj, k)) {
      out[k] = sanitizeNullableNumber(obj[k]);
    }
  }
  return out;
}

function normalizeLocalized(
  raw: { en: string; fr?: string; ar?: string } | undefined,
  fallbackEn: string
): LocalizedText {
  const en = raw?.en?.trim() || fallbackEn;
  return {
    en,
    fr: raw?.fr?.trim() || en,
    ar: raw?.ar?.trim() || en,
  };
}

function buildConfiguredAllowedOrigins(): Set<string> {
  const set = new Set<string>();
  const envOrigins = (process.env.CORS_ALLOWED_ORIGINS ?? '').split(',');
  for (const entry of envOrigins) {
    const clean = entry.trim().replace(/\/+$/, '');
    if (clean) set.add(clean);
  }
  const appUrl = (process.env.APP_URL ?? '').trim();
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    try {
      set.add(new URL(appUrl).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }
  return set;
}

export interface ApiAppOptions {
  store?: DataStore;
  dbPath?: string;
  sessionSecret?: string;
  trustProxy?: number | boolean | string;
  allowedOrigins?: string[];
}

export function createApiApp(options: ApiAppOptions = {}): {
  app: Express;
  store: DataStore;
  auth: AuthService;
  invalidatePublicCache: () => void;
  ensureReady: () => Promise<void>;
} {
  const store = options.store ?? createDataStoreFromEnv({ dbPath: options.dbPath });
  const auth = new AuthService(store, options.sessionSecret);
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  const configuredOrigins = buildConfiguredAllowedOrigins();
  if (options.allowedOrigins) {
    for (const o of options.allowedOrigins) {
      configuredOrigins.add(o.trim().replace(/\/+$/, ''));
    }
  }

  const ensureReady = async (): Promise<void> => {
    await store.init();
    auth.hydrateRevokedTokens();
  };

  app.disable('x-powered-by');
  app.set('trust proxy', options.trustProxy ?? parseTrustProxy(process.env.TRUST_PROXY));

  app.use(
    helmet({
      frameguard: false,
      hsts: isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
      xContentTypeOptions: true,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: isProd ? ["'self'"] : ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          fontSrc: ["'self'", 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
          workerSrc: ["'self'"],
          manifestSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: [
            "'self'",
            'https://aistudio.google.com',
            'https://*.aistudio.google.com',
            'https://ai.studio',
            'https://*.ai.studio',
            'https://*.usercontent.goog',
          ],
        },
      },
    })
  );

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        callback(null, { origin: false });
        return;
      }
      const host = req.headers.host;
      const sameOriginHttp = host ? `http://${host}` : '';
      const sameOriginHttps = host ? `https://${host}` : '';
      if (origin === sameOriginHttp || origin === sameOriginHttps || configuredOrigins.has(origin)) {
        callback(null, { origin: true, credentials: false });
        return;
      }
      callback(null, { origin: false });
    })
  );

  app.use(express.json({ limit: '512kb' }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = crypto.randomUUID();
    res.setHeader('X-Request-Id', requestId);
    const startNs = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number((process.hrtime.bigint() - startNs) / 1_000_000n);
      const status = res.statusCode;
      const level: Exclude<LogLevel, 'silent'> =
        status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';
      logStructuredEvent(level, {
        event: 'http_request',
        requestId,
        method: req.method,
        path: req.path,
        status,
        durationMs,
      });
    });
    next();
  });

  // Prevent browser/proxy caching of auth, admin, or personal diary payloads
  app.use(['/api/auth', '/api/admin', '/api/diary'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Precomputed public encyclopedia cache with SHA-256 ETag invalidation on mutations
  let cachedPublicJson: string | null = null;
  let cachedPublicEtag: string | null = null;
  const invalidatePublicCache = () => {
    cachedPublicJson = null;
    cachedPublicEtag = null;
  };

  function getCachedPublicPayload(): { json: string; etag: string } {
    if (cachedPublicJson && cachedPublicEtag) {
      return { json: cachedPublicJson, etag: cachedPublicEtag };
    }
    const db = store.read();
    const publishedDishes = db.adminDishes.filter((d) => {
      const status = db.approvalOverrides[`dish:${d.id}`] ?? d.approvalStatus ?? 'pending_review';
      return status === 'approved';
    });
    const publishedFoods = db.adminFoods.filter((f) => {
      const status = db.approvalOverrides[`food:${f.id}`] ?? f.approvalStatus ?? 'pending_review';
      return status === 'approved';
    });

    const publicApprovals: Record<string, ApprovalStatus> = {};
    for (const [k, status] of Object.entries(db.approvalOverrides)) {
      if (status === 'approved' || status === 'rejected' || status === 'pending_review') {
        if (
          status === 'approved' ||
          (!k.startsWith('dish:admin-dish-') &&
            !k.startsWith('food:admin-food-') &&
            !k.startsWith('food:csv-'))
        ) {
          publicApprovals[k] = status;
        }
      }
    }

    // Strip updatedBy (admin email) from public recordOverrides
    const publicRecordOverrides: Record<string, Omit<EncyclopediaRecordOverride, 'updatedBy'>> = {};
    for (const [key, ov] of Object.entries(db.recordOverrides)) {
      publicRecordOverrides[key] = {
        per100g: ov.per100g,
        servingSizeG: ov.servingSizeG,
        sourceRef: ov.sourceRef,
        dataOrigin: ov.dataOrigin,
        reviewedAt: ov.reviewedAt,
        reviewedBy: ov.reviewedBy,
        updatedAt: ov.updatedAt,
      };
    }

    const json = JSON.stringify({
      publishedDishes,
      publishedFoods,
      approvalOverrides: publicApprovals,
      recordOverrides: publicRecordOverrides,
    });
    const etag = `"${crypto.createHash('sha256').update(json).digest('base64url')}"`;
    cachedPublicJson = json;
    cachedPublicEtag = etag;
    return { json, etag };
  }

  app.get('/api/health', asyncRoute(async (_req: Request, res: Response) => {
    const health = await store.healthCheck();
    res.status(health.ok ? 200 : 503).json({
      ok: health.ok,
      storage: health.driver,
      latencyMs: health.latencyMs,
      ...(health.details ? { details: health.details } : {}),
    });
  }));

  app.get('/api/auth/status', (req: Request, res: Response) => {
    const verified = auth.extractBearerUser(req);
    res.json({
      user: verified ? verified.user : null,
    });
  });

  // Self-registration: strictly generic response (zero user enumeration) & async scrypt hashing
  app.post('/api/auth/register', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ip = getClientIp(req);
      if (!auth.checkRateLimit(`register-ip:${ip}`, 15)) {
        res.status(429).json({ error: 'Too many registration attempts. Please try again later.' });
        return;
      }

      const parsed = RegisterBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration fields.' });
        return;
      }

      const email = validateEmail(parsed.data.email);
      const displayName = (parsed.data.displayName ?? '').trim().slice(0, 80) || 'Platform Member';
      const password = parsed.data.password;

      if (!email) {
        res.status(400).json({ error: 'Valid email address is required.' });
        return;
      }
      const pwErr = validatePasswordStrength(password);
      if (pwErr) {
        res.status(400).json({ error: pwErr });
        return;
      }

      const genericResponse = {
        ok: true,
        requiresVerification: false,
        message: 'Registration request processed. If eligible, your account is ready — you may sign in.',
      };

      const existing = store.findUserByEmail(email);
      if (existing) {
        res.status(202).json(genericResponse);
        return;
      }

      const userId = `usr-${crypto.randomUUID()}`;
      const createdAt = new Date().toISOString();
      const passwordHash = await hashPassword(password);

      // Always force least-privilege role: 'user'
      await store.mutate((draft) => {
        draft.users.push({
          id: userId,
          email,
          displayName,
          role: 'user',
          passwordHash,
          createdAt,
          emailVerified: true,
        });
      });

      res.status(202).json(genericResponse);
    } catch (err) {
      next(err);
    }
  });

  // Email verification & SMTP password reset are intentionally disabled
  app.post(
    ['/api/auth/verify-email', '/api/auth/resend-verification', '/api/auth/forgot-password', '/api/auth/reset-password'],
    (_req: Request, res: Response) => {
      res.status(410).json({
        error: 'Email verification and SMTP password reset are currently disabled.',
        code: 'FEATURE_DISABLED',
      });
    }
  );

  // Administrator sign-in: enforces server-configured ADMIN_PASSCODE (or existing named admin account)
  app.post('/api/auth/admin-login', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ip = getClientIp(req);
      if (!auth.checkRateLimit(`admin-ip:${ip}`, 15)) {
        res.status(429).json({ error: 'Too many sign-in attempts. Please try again later.' });
        return;
      }

      const parsed = AdminLoginBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Valid administrator credentials are required.' });
        return;
      }

      if ('email' in parsed.data) {
        const email = validateEmail(parsed.data.email);
        if (!email) {
          res.status(400).json({ error: 'Valid administrator email is required.' });
          return;
        }
        if (!auth.checkRateLimit(`admin-acct:${email}`, 8)) {
          res.status(429).json({ error: 'Too many sign-in attempts for this account. Please try again later.' });
          return;
        }

        const adminUser = store.findUserByEmail(email);
        if (!adminUser || adminUser.role !== 'admin') {
          res.status(401).json({ error: 'Invalid administrator credentials.' });
          return;
        }
        const pwValid = await verifyPassword(parsed.data.password, adminUser.passwordHash);
        if (!pwValid) {
          res.status(401).json({ error: 'Invalid administrator credentials.' });
          return;
        }

        const user = {
          id: adminUser.id,
          email: adminUser.email,
          displayName: adminUser.displayName,
          role: 'admin' as const,
          emailVerified: true,
          totpEnabled: false,
        };
        const token = auth.issueToken(user);
        res.json({ token, user });
        return;
      }

      const configuredPasscode = auth.getConfiguredPasscode();
      if (!configuredPasscode) {
        res.status(503).json({
          error: 'Administrator passcode sign-in is currently unavailable.',
        });
        return;
      }

      if (!timingSafeStringMatch(parsed.data.passcode, configuredPasscode)) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }

      const user = {
        id: 'env-admin',
        email: 'admin@mizanutra.local',
        displayName: 'Encyclopedia Administrator',
        role: 'admin' as const,
      };
      const token = auth.issueToken(user);
      res.json({ token, user });
    } catch (err) {
      next(err);
    }
  });

  // Member sign-in: enforces per-IP AND per-email rate limiters and async scrypt verification
  app.post('/api/auth/login', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ip = getClientIp(req);
      if (!auth.checkRateLimit(`login-ip:${ip}`, 20)) {
        res.status(429).json({ error: 'Too many sign-in attempts. Please try again later.' });
        return;
      }

      const parsed = LoginBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const email = validateEmail(parsed.data.email);
      if (!email) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      if (!auth.checkRateLimit(`login-acct:${email}`, 10)) {
        res.status(429).json({ error: 'Too many sign-in attempts for this account. Please try again later.' });
        return;
      }

      const dbUser = store.findUserByEmail(email);
      if (!dbUser || dbUser.role !== 'user') {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const pwValid = await verifyPassword(parsed.data.password, dbUser.passwordHash);
      if (!pwValid) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const user = {
        id: dbUser.id,
        email: dbUser.email,
        displayName: dbUser.displayName,
        role: 'user' as const,
        emailVerified: true,
      };
      const token = auth.issueToken(user);
      res.json({ token, user });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/logout', asyncRoute(async (req: Request, res: Response) => {
    const verified = auth.extractBearerUser(req);
    if (verified) {
      await auth.revokeToken(verified.jti, verified.exp);
    }
    res.json({ ok: true });
  }));

  // Public Read-Only Published Encyclopedia Payload (cached + ETag + admin emails stripped)
  app.get('/api/encyclopedia/public', (req: Request, res: Response) => {
    const { json, etag } = getCachedPublicPayload();
    res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.send(json);
  });

  // Authenticated user Daily Meal Diary endpoints (Phase 7 backend persistence ready)
  app.get('/api/diary', auth.requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const date = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : new Date().toISOString().slice(0, 10);
    const key = `${userId}:${date}`;
    const record = store.read().diaries[key] ?? null;
    res.json({ diary: record });
  });

  app.put('/api/diary', auth.requireAuth, asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = SaveDiaryDayBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid meal diary payload.' });
      return;
    }
    const userId = req.authUser!.id;
    const key = `${userId}:${parsed.data.date}`;
    const diaryRecord = {
      date: parsed.data.date,
      entries: parsed.data.entries.map((entry) => ({
        ...entry,
        label: normalizeLocalized(entry.label, entry.label.en),
      })),
      targets: parsed.data.targets,
      updatedAt: new Date().toISOString(),
    };
    await store.mutate((draft) => {
      draft.diaries[key] = diaryRecord;
    });
    res.json({ diary: diaryRecord });
  }));

  // =========================================================================
  // AUTHORIZED ADMINISTRATOR ROUTES ONLY (requireAdmin enforces 401 & 403)
  // =========================================================================

  app.get('/api/admin/state', auth.requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const db = store.read();
    res.json({
      adminDishes: db.adminDishes,
      adminFoods: db.adminFoods,
      approvalOverrides: db.approvalOverrides,
      recordOverrides: db.recordOverrides,
      auditLog: db.auditLog,
    });
  });

  app.get('/api/admin/export-csv', auth.requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const db = store.read();
    const allDishes = buildUnifiedDishes(db.adminDishes, db.approvalOverrides, db.recordOverrides);
    const allFoods = buildUnifiedFoods(db.adminFoods, db.approvalOverrides, db.recordOverrides);
    const csv = exportEncyclopediaCsv(allDishes, allFoods);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mizan-algerian-encyclopedia.csv"');
    res.send(csv);
  });

  app.post(
    ['/api/admin/totp/setup', '/api/admin/totp/enable', '/api/admin/totp/disable'],
    auth.requireAdmin,
    (_req: AuthenticatedRequest, res: Response) => {
      res.status(410).json({
        error: 'Two-factor authentication (TOTP) is currently disabled.',
        code: 'FEATURE_DISABLED',
      });
    }
  );

  app.post('/api/admin/dishes', auth.requireAdmin, asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = CreateDishBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid dish payload.',
      });
      return;
    }

    const body = parsed.data;
    const nameEn = body.name.en.trim();
    const nameFr = body.name.fr?.trim() || nameEn;
    const nameAr = body.name.ar?.trim() || nameEn;
    const sourceRef = body.dataSource.trim();

    const db = store.read();
    const allDishes = buildUnifiedDishes(db.adminDishes, db.approvalOverrides, db.recordOverrides);
    const allFoods = buildUnifiedFoods(db.adminFoods, db.approvalOverrides, db.recordOverrides);
    const aliases = (body.alternativeNames ?? []).map((s) => s.trim()).filter(Boolean);

    const dup = detectDuplicateFood(
      { nameEn, nameFr, nameAr, alternativeNames: aliases, state: 'cooked' },
      allDishes,
      allFoods
    );
    if (dup.status === 'exact_duplicate') {
      res.status(409).json({
        error: `Duplicate blocked: matches existing record "${dup.matches[0]?.nameEn}".`,
      });
      return;
    }

    const per100g = sanitizeNutrientProfile(body.per100g);
    const hasMissing = Object.values(per100g).some((v) => v === null);
    const requestedOrigin = body.dataOrigin;
    const dataOrigin: NutritionDataOrigin =
      requestedOrigin === 'research_needed' || (hasMissing && requestedOrigin === 'laboratory_measured')
        ? 'research_needed'
        : requestedOrigin && VALID_ORIGINS.has(requestedOrigin)
        ? requestedOrigin
        : 'estimated';

    const approvalStatus: ApprovalStatus =
      body.approvalStatus === 'approved' ? 'approved' : 'pending_review';
    const servingSizeG = body.servingSizeG ?? 250;
    const slug =
      nameEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'custom';
    const id = `admin-dish-${slug}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    const dish: AlgerianDish = {
      id,
      name: { en: nameEn, fr: nameFr, ar: nameAr },
      alternativeNames: aliases.length > 0 ? aliases : undefined,
      region: normalizeLocalized(body.region, 'Algeria (regional)'),
      originNote: body.originNote ? normalizeLocalized(body.originNote, body.originNote.en) : undefined,
      regionalVariations: body.regionalVariations?.map((v) => ({
        region: normalizeLocalized(v.region, v.region.en),
        variationName: normalizeLocalized(v.variationName, v.variationName.en),
        differences: normalizeLocalized(v.differences, v.differences.en),
      })),
      category: body.category ?? 'regional_dish',
      preparationState: body.preparationState ?? 'cooked',
      servingSizeG,
      servingLabel: {
        en: `1 serving (${servingSizeG} g)`,
        fr: `1 portion (${servingSizeG} g)`,
        ar: `حصة (${servingSizeG} غ)`,
      },
      description: normalizeLocalized(
        body.description,
        'Traditional Algerian preparation documented via Encyclopedia Administration.'
      ),
      keyIngredients: { en: sourceRef, fr: sourceRef, ar: sourceRef },
      cookingMethod: {
        en: body.preparationState === 'raw' ? 'Raw assembly' : 'Traditional home cooking',
        fr: body.preparationState === 'raw' ? 'Sans cuisson' : 'Cuisson traditionnelle',
        ar: body.preparationState === 'raw' ? 'بدون طهي' : 'طهي تقليدي',
      },
      per100g,
      glycemicContext: normalizeLocalized(
        body.glycemicContext,
        'Interpret glycemic impact based on portion size, preparation fat, and accompanying foods.'
      ),
      conditionNotes:
        body.conditionNotes?.map((c) => ({
          condition: c.condition,
          focusLevel: c.focusLevel,
          note: normalizeLocalized(c.note, c.note.en),
          preparationTip: normalizeLocalized(c.preparationTip, c.preparationTip.en),
        })) ?? [],
      dataSource: sourceRef,
      dataOrigin,
      approvalStatus,
      requiresResearch: hasMissing || dataOrigin === 'research_needed',
      isBaseline: false,
      reviewedAt: body.reviewedAt ?? now.slice(0, 10),
      reviewedBy: body.reviewedBy ?? req.authUser!.displayName,
    };

    const nextDb = await store.mutate((draft) => {
      draft.adminDishes.unshift(dish);
      draft.auditLog.unshift({
        id: crypto.randomUUID(),
        at: now,
        actorEmail: req.authUser!.email,
        action: 'CREATE_DISH',
        target: `dish:${dish.id}`,
      });
    });
    invalidatePublicCache();

    res.status(201).json({
      dish,
      adminDishes: nextDb.adminDishes,
      auditLog: nextDb.auditLog,
    });
  }));

  app.post('/api/admin/foods', auth.requireAdmin, asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = CreateFoodBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid food payload.',
      });
      return;
    }

    const body = parsed.data;
    const nameEn = body.name.en.trim();
    const nameFr = body.name.fr?.trim() || nameEn;
    const nameAr = body.name.ar?.trim() || nameEn;
    const sourceRef = body.sourceRef.trim();

    const state = body.state === 'raw' ? 'raw' : 'cooked';
    const db = store.read();
    const allDishes = buildUnifiedDishes(db.adminDishes, db.approvalOverrides, db.recordOverrides);
    const allFoods = buildUnifiedFoods(db.adminFoods, db.approvalOverrides, db.recordOverrides);
    const aliases = (body.alternativeNames ?? []).map((s) => s.trim()).filter(Boolean);

    const dup = detectDuplicateFood(
      { nameEn, nameFr, nameAr, alternativeNames: aliases, state },
      allDishes,
      allFoods
    );
    if (dup.status === 'exact_duplicate') {
      res.status(409).json({
        error: `Duplicate blocked: matches existing record "${dup.matches[0]?.nameEn}".`,
      });
      return;
    }

    const per100g = sanitizeNutrientProfile(body.per100g);
    const hasMissing = Object.values(per100g).some((v) => v === null);
    const requestedOrigin = body.dataOrigin;
    const dataOrigin: NutritionDataOrigin =
      requestedOrigin === 'research_needed' || (hasMissing && requestedOrigin === 'laboratory_measured')
        ? 'research_needed'
        : requestedOrigin && VALID_ORIGINS.has(requestedOrigin)
        ? requestedOrigin
        : 'estimated';

    const approvalStatus: ApprovalStatus =
      body.approvalStatus === 'approved' ? 'approved' : 'pending_review';
    const defaultServingG = body.defaultServingG ?? body.servingSizeG ?? 100;
    const slug =
      nameEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'custom';
    const id = `admin-food-${slug}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    const food: FoodItem = {
      id,
      name: { en: nameEn, fr: nameFr, ar: nameAr },
      alternativeNames: aliases.length > 0 ? aliases : undefined,
      region: body.region ? normalizeLocalized(body.region, body.region.en) : undefined,
      originNote: body.originNote ? normalizeLocalized(body.originNote, body.originNote.en) : undefined,
      regionalVariations: body.regionalVariations?.map((v) => ({
        region: normalizeLocalized(v.region, v.region.en),
        variationName: normalizeLocalized(v.variationName, v.variationName.en),
        differences: normalizeLocalized(v.differences, v.differences.en),
      })),
      category: body.category ?? 'cereals',
      state,
      stateDetail: {
        en: state === 'raw' ? 'Raw / uncooked' : 'Cooked / prepared',
        fr: state === 'raw' ? 'Cru' : 'Cuit',
        ar: state === 'raw' ? 'نيء' : 'مطبوخ',
      },
      brand: body.brand,
      defaultServingG,
      servingLabel: {
        en: `${defaultServingG} g serving`,
        fr: `Portion ${defaultServingG} g`,
        ar: `حصة ${defaultServingG} غ`,
      },
      sourceRef,
      dataOrigin,
      approvalStatus,
      requiresResearch: hasMissing || dataOrigin === 'research_needed',
      isBaseline: false,
      per100g,
      moistureYieldNote: normalizeLocalized(
        body.moistureYieldNote,
        'Submitted via Encyclopedia Administration. Unavailable values remain Unavailable.'
      ),
      reviewedAt: body.reviewedAt ?? now.slice(0, 10),
      reviewedBy: body.reviewedBy ?? req.authUser!.displayName,
    };

    const nextDb = await store.mutate((draft) => {
      draft.adminFoods.unshift(food);
      draft.auditLog.unshift({
        id: crypto.randomUUID(),
        at: now,
        actorEmail: req.authUser!.email,
        action: 'CREATE_FOOD',
        target: `food:${food.id}`,
      });
    });
    invalidatePublicCache();

    res.status(201).json({
      food,
      adminFoods: nextDb.adminFoods,
      auditLog: nextDb.auditLog,
    });
  }));

  app.post('/api/admin/import-csv', auth.requireAdmin, asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = ImportCsvBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Valid CSV content is required.',
      });
      return;
    }

    const csvText = parsed.data.csvText;
    const db = store.read();
    const allDishes = buildUnifiedDishes(db.adminDishes, db.approvalOverrides, db.recordOverrides);
    const allFoods = buildUnifiedFoods(db.adminFoods, db.approvalOverrides, db.recordOverrides);
    const result = parseEncyclopediaCsv(csvText, allDishes, allFoods);

    const nextDb = await store.mutate((draft) => {
      if (result.foodsToAdd.length > 0) {
        draft.adminFoods = [...result.foodsToAdd, ...draft.adminFoods];
        draft.auditLog.unshift({
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          actorEmail: req.authUser!.email,
          action: 'CSV_IMPORT',
          target: `${result.foodsToAdd.length} records`,
        });
      }
    });
    if (result.foodsToAdd.length > 0) {
      invalidatePublicCache();
    }

    res.status(result.foodsToAdd.length > 0 ? 201 : 200).json({
      importedCount: result.foodsToAdd.length,
      skippedDuplicates: result.skippedDuplicates,
      errors: result.errors,
      adminFoods: nextDb.adminFoods,
      auditLog: nextDb.auditLog,
    });
  }));

  app.patch(
    '/api/admin/records/:kind/:id',
    auth.requireAdmin,
    asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { kind, id } = req.params;
      if (kind !== 'dish' && kind !== 'food') {
        res.status(400).json({ error: 'Record kind must be dish or food.' });
        return;
      }

      const parsed = PatchRecordBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid record update payload.',
        });
        return;
      }

      const db = store.read();
      const allDishes = buildUnifiedDishes(db.adminDishes, db.approvalOverrides, db.recordOverrides);
      const allFoods = buildUnifiedFoods(db.adminFoods, db.approvalOverrides, db.recordOverrides);
      const exists =
        kind === 'dish'
          ? allDishes.some((d) => d.id === id)
          : allFoods.some((f) => f.id === id);

      if (!exists) {
        res.status(404).json({ error: 'Record not found.' });
        return;
      }

      const body = parsed.data;
      const per100gPatch = body.per100g ? sanitizePartialNutrients(body.per100g) : undefined;
      const key = `${kind}:${id}`;
      const now = new Date().toISOString();

      const nextDb = await store.mutate((draft) => {
        const prevOverride = draft.recordOverrides[key];
        const mergedPer100g = {
          ...(prevOverride?.per100g ?? {}),
          ...(per100gPatch ?? {}),
        };
        draft.recordOverrides[key] = {
          per100g: Object.keys(mergedPer100g).length > 0 ? mergedPer100g : prevOverride?.per100g,
          servingSizeG: body.servingSizeG ?? prevOverride?.servingSizeG,
          sourceRef: body.sourceRef ?? prevOverride?.sourceRef,
          dataOrigin: body.dataOrigin ?? prevOverride?.dataOrigin,
          reviewedAt: body.reviewedAt ?? now.slice(0, 10),
          reviewedBy: body.reviewedBy ?? req.authUser!.displayName,
          updatedAt: now,
          updatedBy: req.authUser!.email,
        };
        draft.auditLog.unshift({
          id: crypto.randomUUID(),
          at: now,
          actorEmail: req.authUser!.email,
          action: 'UPDATE_NUTRITION',
          target: key,
        });
      });
      invalidatePublicCache();

      res.json({
        recordOverrides: nextDb.recordOverrides,
        auditLog: nextDb.auditLog,
      });
    })
  );

  app.patch('/api/admin/approvals', auth.requireAdmin, asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = ApprovalPatchBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid record key and approval status are required.' });
      return;
    }

    const { key, status } = parsed.data;
    const db = store.read();
    const id = key.slice(key.indexOf(':') + 1);
    const isDish = key.startsWith('dish:');
    if (
      (isDish && BASELINE_DISH_IDS.has(id) && status !== 'approved') ||
      (!isDish && BASELINE_FOOD_IDS.has(id) && status !== 'approved')
    ) {
      res.status(403).json({
        error: 'Core baseline reference records cannot be unpublished or rejected.',
      });
      return;
    }

    const allDishes = buildUnifiedDishes(db.adminDishes, db.approvalOverrides, db.recordOverrides);
    const allFoods = buildUnifiedFoods(db.adminFoods, db.approvalOverrides, db.recordOverrides);
    const exists = isDish ? allDishes.some((d) => d.id === id) : allFoods.some((f) => f.id === id);
    if (!exists) {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }

    const nextDb = await store.mutate((draft) => {
      draft.approvalOverrides[key] = status;
      draft.auditLog.unshift({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actorEmail: req.authUser!.email,
        action: `SET_STATUS_${status.toUpperCase()}`,
        target: key,
      });
    });
    invalidatePublicCache();

    res.json({
      approvalOverrides: nextDb.approvalOverrides,
      auditLog: nextDb.auditLog,
    });
  }));

  app.delete(
    '/api/admin/records/:kind/:id',
    auth.requireAdmin,
    asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { kind, id } = req.params;
      if (kind !== 'dish' && kind !== 'food') {
        res.status(400).json({ error: 'Record kind must be dish or food.' });
        return;
      }

      if (
        (kind === 'dish' && BASELINE_DISH_IDS.has(id)) ||
        (kind === 'food' && BASELINE_FOOD_IDS.has(id))
      ) {
        res.status(403).json({ error: 'Protected baseline records cannot be deleted.' });
        return;
      }

      const db = store.read();
      const existsInCustom =
        kind === 'dish'
          ? db.adminDishes.some((d) => d.id === id)
          : db.adminFoods.some((f) => f.id === id);
      if (!existsInCustom) {
        res.status(403).json({
          error: 'Only administrator-added custom or CSV-imported records can be deleted.',
        });
        return;
      }

      const nextDb = await store.mutate((draft) => {
        if (kind === 'dish') {
          draft.adminDishes = draft.adminDishes.filter((d) => d.id !== id);
        } else {
          draft.adminFoods = draft.adminFoods.filter((f) => f.id !== id);
        }
        delete draft.approvalOverrides[`${kind}:${id}`];
        delete draft.recordOverrides[`${kind}:${id}`];
        draft.auditLog.unshift({
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          actorEmail: req.authUser!.email,
          action: 'DELETE_CUSTOM',
          target: `${kind}:${id}`,
        });
      });
      invalidatePublicCache();

      res.json({
        adminDishes: nextDb.adminDishes,
        adminFoods: nextDb.adminFoods,
        approvalOverrides: nextDb.approvalOverrides,
        recordOverrides: nextDb.recordOverrides,
        auditLog: nextDb.auditLog,
      });
    })
  );

  app.post('/api/admin/backup', auth.requireAdmin, asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const backup = store.createExplicitBackup(req.authUser!.email);
    const nextDb = await store.mutate((draft) => {
      draft.auditLog.unshift({
        id: crypto.randomUUID(),
        at: backup.createdAt,
        actorEmail: req.authUser!.email,
        action: 'CREATE_BACKUP',
        target: backup.filename,
      });
    });
    res.status(201).json({ backup, auditLog: nextDb.auditLog });
  }));

  // Any unknown /api/* path returns clean JSON 404 (never falls through to SPA HTML)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Centralized error handler (avoids leaking stack traces)
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    logStructuredEvent('error', {
      event: 'unhandled_api_error',
      method: req.method,
      path: req.path,
      message: err instanceof Error ? err.message : 'Unexpected server error',
    });
    if (!res.headersSent) {
      res.status(500).json({ error: 'Unable to process request right now.' });
    }
  });

  return { app, store, auth, invalidatePublicCache, ensureReady };
}

export async function createApiAppAsync(options: ApiAppOptions = {}) {
  const ctx = createApiApp(options);
  await ctx.ensureReady();
  return ctx;
}
