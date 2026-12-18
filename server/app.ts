import crypto from 'node:crypto';
import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import type {
  DiseaseGuideItem,
  DiseaseGuideOverride,
} from '../src/types/diseaseGuides.ts';
import type {
  AlgerianDish,
  ApprovalStatus,
  EncyclopediaRecordOverride,
  FoodItem,
  LocalizedText,
  NullableNutrientProfile,
  NutrientKey,
  NutritionDataOrigin,
  ReviewRecord,
} from '../src/types/nutrition.ts';
import {
  classifyLegacyItemId,
  DISEASE_GUIDES,
  DISEASE_GUIDE_MAP,
  getAllGuideItems,
  isRelaxationLevelMove,
  resolveDiseaseGuide,
  resolveDiseaseGuides,
  resolveMigratedItemId,
} from '../src/data/diseaseGuides.ts';
import { findExpertReviewer } from '../src/data/reviewers.ts';
import {
  exportDiseaseGuidesToCsv,
  parseDiseaseGuidesCsv,
} from '../src/utils/diseaseGuideCsv.ts';
import {
  BASELINE_DISH_IDS,
  BASELINE_FOOD_IDS,
  NULL_NUTRIENT_PROFILE,
  buildUnifiedDishes,
  buildUnifiedFoods,
  detectDuplicateFood,
  exportEncyclopediaCsv,
  parseEncyclopediaCsv,
} from '../src/utils/encyclopediaEngine.ts';
import {
  AuthService,
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  timingSafeStringMatch,
  validateEmail,
  validatePasswordStrength,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  buildPasswordResetEmail,
  buildVerificationEmail,
  createMailerFromEnv,
  type Mailer,
} from './mailer.ts';
import {
  AdminLoginBodySchema,
  ApprovalPatchBodySchema,
  CreateDishBodySchema,
  CreateFoodBodySchema,
  DeleteAccountBodySchema,
  DiseaseGuideCsvImportSchema,
  DiseaseGuideItemCreateSchema,
  DiseaseGuideItemPatchSchema,
  DiseaseGuidePatchSchema,
  DiseaseGuideReviewBodySchema,
  DiseaseGuideSourceVerificationBodySchema,
  EmailOnlyBodySchema,
  FeedbackReportBodySchema,
  FeedbackStatusPatchSchema,
  ImportCsvBodySchema,
  LoginBodySchema,
  PatchRecordBodySchema,
  RegisterBodySchema,
  ResetPasswordBodySchema,
  SaveDiaryDayBodySchema,
  TotpCodeBodySchema,
  TotpDisableBodySchema,
  VerifyEmailBodySchema,
} from './schemas.ts';
import { createDataStoreFromEnv, type DataStore } from './store.ts';
import {
  buildOtpAuthUri,
  consumeRecoveryCode,
  generateRecoveryCodes,
  generateTotpSecret,
  verifyTotpCode,
} from './totp.ts';
import {
  createMetricsRegistry,
  createSentryReporter,
  logStructuredEvent,
  type LogLevel,
  type SentryReporter,
} from './telemetry.ts';
import {
  assertProductionStartupConfig,
  evaluateProductionConfig,
  resolveConditionGuidesEnabled,
} from './releaseConfig.ts';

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
  'reference_table',
  'laboratory_measured',
  'ingredient_calculated',
  'estimated',
  'research_needed',
]);

function validateReviewSubmission(
  review: ReviewRecord | null | undefined,
  actorReviewerId: string | null | undefined
): string | null {
  if (!review) return null;
  if (!actorReviewerId || actorReviewerId !== review.reviewerId) {
    return 'Only an authenticated administrator linked to the matching expert reviewer ID may sign off a review.';
  }
  if (!findExpertReviewer(review.reviewerId)) {
    return 'Reviewer ID is not registered in the verified reviewers allow-list.';
  }
  const today = new Date().toISOString().slice(0, 10);
  if (review.reviewedAt > today) {
    return 'Review date cannot be in the future.';
  }
  return null;
}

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
  totpEncryptionKey?: string;
  trustProxy?: number | boolean | string;
  allowedOrigins?: string[];
  mailer?: Mailer;
  allowPublicSignup?: boolean;
  enableEmailFlows?: boolean;
  enableConditionGuides?: boolean;
  siteUrl?: string;
  allowSqliteInProduction?: boolean;
  sentryReporter?: SentryReporter;
}

export function createApiApp(options: ApiAppOptions = {}): {
  app: Express;
  store: DataStore;
  auth: AuthService;
  invalidatePublicCache: () => void;
  ensureReady: () => Promise<void>;
} {
  const isProd = process.env.NODE_ENV === 'production';
  const mailer = options.mailer ?? createMailerFromEnv();
  const smtpConfigured = Boolean(options.mailer || mailer.isConfigured);
  const publicSignupEnabled =
    options.allowPublicSignup ?? process.env.PUBLIC_SIGNUP_ENABLED === 'true';
  const emailFlowsEnabled = options.enableEmailFlows ?? smtpConfigured;

  const store = options.store ?? createDataStoreFromEnv({ dbPath: options.dbPath });
  const explicitEmailFlowsRequested =
    options.enableEmailFlows ?? process.env.EMAIL_FLOWS_ENABLED === 'true';
  const effectiveDatabaseUrl =
    process.env.DATABASE_URL ??
    (store.driver === 'postgres' ? 'postgres://injected-store' : undefined);

  const initialReport = assertProductionStartupConfig({
    isProduction: isProd,
    sessionSecret: options.sessionSecret,
    siteUrl: options.siteUrl,
    databaseUrl: effectiveDatabaseUrl,
    allowSqliteInProduction: options.allowSqliteInProduction,
    totpEncryptionKey: options.totpEncryptionKey,
    smtpConfigured,
    publicSignupEnabled,
    explicitEmailFlowsRequested,
    trustProxy: options.trustProxy,
    enableConditionGuides: options.enableConditionGuides,
  });

  for (const warning of initialReport.warnings) {
    logStructuredEvent('warn', {
      event: 'startup_config_warning',
      warning,
    });
  }

  const auth = new AuthService(store, options.sessionSecret, options.totpEncryptionKey);
  const metrics = createMetricsRegistry();
  const sentry = options.sentryReporter ?? createSentryReporter();
  const resolvedAppUrl = (process.env.APP_URL ?? 'http://localhost:3000').trim() || 'http://localhost:3000';
  const app = express();

  const configuredOrigins = buildConfiguredAllowedOrigins();
  if (options.allowedOrigins) {
    for (const o of options.allowedOrigins) {
      configuredOrigins.add(o.trim().replace(/\/+$/, ''));
    }
  }

  const ensureReady = async (): Promise<void> => {
    await store.init();
    auth.hydrateRevokedTokens();
    const anyStoredUserHasTotp = store
      .read()
      .users.some((u) => Boolean(u.totpEnabled || u.totpSecret));
    assertProductionStartupConfig({
      isProduction: isProd,
      sessionSecret: options.sessionSecret,
      siteUrl: options.siteUrl,
      databaseUrl: effectiveDatabaseUrl,
      allowSqliteInProduction: options.allowSqliteInProduction,
      totpEncryptionKey: options.totpEncryptionKey,
      anyStoredUserHasTotp,
      smtpConfigured,
      publicSignupEnabled,
      explicitEmailFlowsRequested,
      trustProxy: options.trustProxy,
      enableConditionGuides: options.enableConditionGuides,
    });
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

  const NOISY_ASSET_PREFIXES = ['/@', '/src/', '/node_modules/', '/assets/', '/images/'];
  const NOISY_ASSET_EXT_RE = /\.(?:[cm]?[jt]sx?|css|map|woff2?|ttf|eot|png|jpe?g|avif|webp|svg|ico|webmanifest)$/i;

  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = crypto.randomUUID();
    (req as Request & { requestId?: string }).requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    const startNs = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number((process.hrtime.bigint() - startNs) / 1_000_000n);
      const status = res.statusCode;
      metrics.recordHttpResponse({ method: req.method, path: req.path, status });
      const isNoisyAsset =
        status < 400 &&
        !req.path.startsWith('/api/') &&
        (NOISY_ASSET_PREFIXES.some((prefix) => req.path.startsWith(prefix)) ||
          NOISY_ASSET_EXT_RE.test(req.path));
      if (isNoisyAsset) return;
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

  // Precomputed public encyclopedia & condition guides cache with SHA-256 ETag invalidation on mutations
  let cachedPublicJson: string | null = null;
  let cachedPublicEtag: string | null = null;
  let cachedConditionsJson: string | null = null;
  let cachedConditionsEtag: string | null = null;
  const invalidatePublicCache = () => {
    cachedPublicJson = null;
    cachedPublicEtag = null;
    cachedConditionsJson = null;
    cachedConditionsEtag = null;
  };

  function getCachedConditionsPayload(): { json: string; etag: string } {
    if (cachedConditionsJson && cachedConditionsEtag) {
      return { json: cachedConditionsJson, etag: cachedConditionsEtag };
    }
    const db = store.read();
    const guides = resolveDiseaseGuides(
      db.diseaseGuideOverrides,
      db.diseaseGuideApprovals,
      false
    );
    const publicGuideOverrides: Record<string, Omit<DiseaseGuideOverride, 'updatedBy'>> = {};
    for (const [gId, ov] of Object.entries(db.diseaseGuideOverrides)) {
      if (ov.archived || db.diseaseGuideApprovals[gId] === 'rejected') continue;
      publicGuideOverrides[gId] = {
        summary: ov.summary,
        generalTips: ov.generalTips,
        ramadanNote: ov.ramadanNote,
        whenToSeeADoctor: ov.whenToSeeADoctor,
        evidenceStatus: ov.evidenceStatus,
        review: ov.review,
        archived: ov.archived,
        itemOverrides: ov.itemOverrides,
        addedItems: ov.addedItems,
        updatedAt: ov.updatedAt,
      };
    }
    const json = JSON.stringify({
      guides,
      diseaseGuideOverrides: publicGuideOverrides,
      diseaseGuideApprovals: db.diseaseGuideApprovals,
    });
    const etag = `"${crypto.createHash('sha256').update(json).digest('base64url')}"`;
    cachedConditionsJson = json;
    cachedConditionsEtag = etag;
    return { json, etag };
  }

  function getCachedPublicPayload(): { json: string; etag: string } {
    if (cachedPublicJson && cachedPublicEtag) {
      return { json: cachedPublicJson, etag: cachedPublicEtag };
    }
    const db = store.read();
    const publishedDishes = db.adminDishes
      .filter((d) => {
        const status = db.approvalOverrides[`dish:${d.id}`] ?? d.approvalStatus ?? 'pending_review';
        return status === 'approved';
      })
      .map((d) => {
        const copy: AlgerianDish = { ...d };
        delete copy.provisionalPer100g;
        if (copy.dataOrigin === 'research_needed') {
          copy.per100g = { ...NULL_NUTRIENT_PROFILE };
          delete copy.nutrientRanges;
        }
        return copy;
      });

    const publishedFoods = db.adminFoods
      .filter((f) => {
        const status = db.approvalOverrides[`food:${f.id}`] ?? f.approvalStatus ?? 'pending_review';
        return status === 'approved';
      })
      .map((f) => {
        const copy: FoodItem = { ...f };
        delete copy.provisionalPer100g;
        if (copy.dataOrigin === 'research_needed') {
          copy.per100g = { ...NULL_NUTRIENT_PROFILE };
          delete copy.nutrientRanges;
        }
        return copy;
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

    // Strip updatedBy (admin email) and provisionalPer100g from public recordOverrides; mask research_needed nutrients
    const publicRecordOverrides: Record<string, Omit<EncyclopediaRecordOverride, 'updatedBy'>> = {};
    for (const [key, ov] of Object.entries(db.recordOverrides)) {
      const isResearch = ov.dataOrigin === 'research_needed';
      publicRecordOverrides[key] = {
        per100g: isResearch ? { ...NULL_NUTRIENT_PROFILE } : ov.per100g,
        nutrientRanges: isResearch ? undefined : ov.nutrientRanges,
        extendedNutrients: isResearch ? undefined : ov.extendedNutrients,
        servingSizeG: ov.servingSizeG,
        sourceRef: ov.sourceRef,
        sourceUrl: ov.sourceUrl,
        source: ov.source,
        assumedRecipe: ov.assumedRecipe,
        saltAssumption: ov.saltAssumption,
        specification: ov.specification,
        specificationConfirmed: ov.specificationConfirmed,
        dataOrigin: ov.dataOrigin,
        review: ov.review,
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
    const anyStoredUserHasTotp = store
      .read()
      .users.some((u) => Boolean(u.totpEnabled || u.totpSecret));
    const runtimeConfig = evaluateProductionConfig({
      isProduction: isProd,
      sessionSecret: options.sessionSecret,
      siteUrl: options.siteUrl,
      databaseUrl: effectiveDatabaseUrl,
      allowSqliteInProduction: options.allowSqliteInProduction,
      totpEncryptionKey: options.totpEncryptionKey,
      anyStoredUserHasTotp,
      smtpConfigured,
      publicSignupEnabled,
      explicitEmailFlowsRequested,
      trustProxy: options.trustProxy,
      enableConditionGuides: options.enableConditionGuides,
    });
    const allOk = health.ok && (!isProd || runtimeConfig.ok);
    res.status(allOk ? 200 : 503).json({
      ok: allOk,
      storage: health.driver,
      latencyMs: health.latencyMs,
      ...(health.details ? { details: health.details } : {}),
      checks: {
        ...runtimeConfig.checks,
        storage: {
          ...runtimeConfig.checks.storage,
          driver: health.driver,
          ok: health.ok && runtimeConfig.checks.storage.ok,
        },
      },
    });
  }));

  app.get('/api/auth/status', (req: Request, res: Response) => {
    const verified = auth.extractBearerUser(req);
    const hasExplicitTotpKey = Boolean(
      (options.totpEncryptionKey ?? process.env.TOTP_ENCRYPTION_KEY ?? '').trim()
    );
    res.json({
      user: verified ? verified.user : null,
      features: {
        publicSignupEnabled: publicSignupEnabled && (!isProd || smtpConfigured),
        emailFlowsEnabled,
        smtpConfigured,
        totpSupported: !isProd || hasExplicitTotpKey,
        conditionGuidesEnabled: resolveConditionGuidesEnabled(options.enableConditionGuides),
      },
    });
  });

  // Public self-registration (disabled in read-only mode unless PUBLIC_SIGNUP_ENABLED=true)
  app.post('/api/auth/register', asyncRoute(async (req: Request, res: Response) => {
    if (!publicSignupEnabled) {
      res.status(410).json({
        error: 'Public sign-up is disabled in this read-only edition.',
        code: 'FEATURE_DISABLED',
      });
      return;
    }
    const ip = getClientIp(req);
    if (!auth.checkRateLimit(`register-ip:${ip}`, 10)) {
      res.status(429).json({
        error: 'Too many registration attempts. Please try again later.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    const parsed = RegisterBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Valid email and password are required.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const email = validateEmail(parsed.data.email);
    if (!email) {
      res.status(400).json({ error: 'Valid email address is required.', code: 'INVALID_EMAIL' });
      return;
    }
    const pwErr = validatePasswordStrength(parsed.data.password);
    if (pwErr) {
      res.status(400).json({ error: pwErr, code: 'WEAK_PASSWORD' });
      return;
    }
    if (store.findUserByEmail(email)) {
      res.status(409).json({
        error: 'An account with this email address already exists.',
        code: 'EMAIL_ALREADY_REGISTERED',
      });
      return;
    }

    const displayName = parsed.data.displayName?.trim() || email.split('@')[0];
    const passwordHash = await hashPassword(parsed.data.password);
    const verificationToken = generateOpaqueToken(24);
    const verificationTokenHash = sha256Hex(verificationToken);
    const verificationExpiresAt = Date.now() + 24 * 60 * 60 * 1000;
    const requiresEmailVerification = mailer.isConfigured;

    await store.mutate((draft) => {
      draft.users.push({
        id: `usr-${crypto.randomUUID()}`,
        email,
        displayName,
        role: 'user',
        passwordHash,
        createdAt: new Date().toISOString(),
        emailVerified: !requiresEmailVerification,
        verificationTokenHash: requiresEmailVerification ? verificationTokenHash : null,
        verificationExpiresAt: requiresEmailVerification ? verificationExpiresAt : null,
      });
    });

    if (requiresEmailVerification) {
      const msg = buildVerificationEmail({
        displayName,
        appUrl: resolvedAppUrl,
        token: verificationToken,
      });
      await mailer.sendMail({ to: email, ...msg });
    }

    res.status(201).json({
      ok: true,
      requiresEmailVerification,
      message: requiresEmailVerification
        ? 'Account created. Please check your inbox to verify your email address.'
        : 'Account created. You may now sign in.',
    });
  }));

  app.post('/api/auth/verify-email', asyncRoute(async (req: Request, res: Response) => {
    if (!emailFlowsEnabled) {
      res.status(410).json({
        error: 'Email verification and SMTP password reset are currently disabled.',
        code: 'FEATURE_DISABLED',
      });
      return;
    }
    const ip = getClientIp(req);
    if (!auth.checkRateLimit(`verify-ip:${ip}`, 20)) {
      res.status(429).json({ error: 'Too many attempts. Please try again later.', code: 'RATE_LIMITED' });
      return;
    }
    const parsed = VerifyEmailBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid verification token is required.', code: 'VALIDATION_ERROR' });
      return;
    }

    const tokenHash = sha256Hex(parsed.data.token);
    const now = Date.now();
    const match = store
      .read()
      .users.find(
        (u) =>
          u.verificationTokenHash &&
          timingSafeStringMatch(u.verificationTokenHash, tokenHash) &&
          typeof u.verificationExpiresAt === 'number' &&
          u.verificationExpiresAt >= now
      );

    if (!match) {
      res.status(400).json({
        error: 'Verification link or token is invalid or has expired.',
        code: 'INVALID_OR_EXPIRED_TOKEN',
      });
      return;
    }

    await store.mutate((draft) => {
      const target = draft.users.find((u) => u.id === match.id);
      if (target) {
        target.emailVerified = true;
        target.verificationTokenHash = null;
        target.verificationExpiresAt = null;
      }
    });

    res.json({ ok: true, message: 'Email address verified successfully.' });
  }));

  app.post('/api/auth/resend-verification', asyncRoute(async (req: Request, res: Response) => {
    if (!emailFlowsEnabled) {
      res.status(410).json({
        error: 'Email verification and SMTP password reset are currently disabled.',
        code: 'FEATURE_DISABLED',
      });
      return;
    }
    const ip = getClientIp(req);
    if (!auth.checkRateLimit(`resend-ip:${ip}`, 10)) {
      res.status(429).json({ error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' });
      return;
    }
    const parsed = EmailOnlyBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email address is required.', code: 'INVALID_EMAIL' });
      return;
    }
    const email = validateEmail(parsed.data.email);
    if (!email) {
      res.status(400).json({ error: 'Valid email address is required.', code: 'INVALID_EMAIL' });
      return;
    }

    const existing = store.findUserByEmail(email);
    if (existing && !existing.emailVerified && mailer.isConfigured) {
      const token = generateOpaqueToken(24);
      const tokenHash = sha256Hex(token);
      const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
      await store.mutate((draft) => {
        const target = draft.users.find((u) => u.id === existing.id);
        if (target) {
          target.verificationTokenHash = tokenHash;
          target.verificationExpiresAt = expiresAt;
        }
      });
      const msg = buildVerificationEmail({
        displayName: existing.displayName,
        appUrl: resolvedAppUrl,
        token,
      });
      await mailer.sendMail({ to: existing.email, ...msg });
    }

    res.json({
      ok: true,
      message: 'If an unverified account exists for that email, a fresh verification message has been sent.',
    });
  }));

  app.post('/api/auth/forgot-password', asyncRoute(async (req: Request, res: Response) => {
    if (!emailFlowsEnabled) {
      res.status(410).json({
        error: 'Email verification and SMTP password reset are currently disabled.',
        code: 'FEATURE_DISABLED',
      });
      return;
    }
    const ip = getClientIp(req);
    if (!auth.checkRateLimit(`forgot-ip:${ip}`, 10)) {
      res.status(429).json({ error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' });
      return;
    }
    const parsed = EmailOnlyBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email address is required.', code: 'INVALID_EMAIL' });
      return;
    }
    const email = validateEmail(parsed.data.email);
    if (!email) {
      res.status(400).json({ error: 'Valid email address is required.', code: 'INVALID_EMAIL' });
      return;
    }
    if (!auth.checkRateLimit(`forgot-acct:${email}`, 5)) {
      res.status(429).json({ error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' });
      return;
    }

    const existing = store.findUserByEmail(email);
    if (existing && mailer.isConfigured) {
      const token = generateOpaqueToken(24);
      const tokenHash = sha256Hex(token);
      const expiresAt = Date.now() + 60 * 60 * 1000;
      await store.mutate((draft) => {
        const target = draft.users.find((u) => u.id === existing.id);
        if (target) {
          target.passwordResetTokenHash = tokenHash;
          target.passwordResetExpiresAt = expiresAt;
        }
      });
      const msg = buildPasswordResetEmail({
        displayName: existing.displayName,
        appUrl: resolvedAppUrl,
        token,
      });
      await mailer.sendMail({ to: existing.email, ...msg });
    }

    res.json({
      ok: true,
      message: 'If an account matches that email, password reset instructions have been sent.',
    });
  }));

  app.post('/api/auth/reset-password', asyncRoute(async (req: Request, res: Response) => {
    if (!emailFlowsEnabled) {
      res.status(410).json({
        error: 'Email verification and SMTP password reset are currently disabled.',
        code: 'FEATURE_DISABLED',
      });
      return;
    }
    const ip = getClientIp(req);
    if (!auth.checkRateLimit(`reset-ip:${ip}`, 15)) {
      res.status(429).json({ error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' });
      return;
    }
    const parsed = ResetPasswordBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Reset token and strong new password are required.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }
    const pwErr = validatePasswordStrength(parsed.data.newPassword);
    if (pwErr) {
      res.status(400).json({ error: pwErr, code: 'WEAK_PASSWORD' });
      return;
    }

    const tokenHash = sha256Hex(parsed.data.token);
    const now = Date.now();
    const match = store
      .read()
      .users.find(
        (u) =>
          u.passwordResetTokenHash &&
          timingSafeStringMatch(u.passwordResetTokenHash, tokenHash) &&
          typeof u.passwordResetExpiresAt === 'number' &&
          u.passwordResetExpiresAt >= now
      );

    if (!match) {
      res.status(400).json({
        error: 'Password reset link or token is invalid or has expired.',
        code: 'INVALID_OR_EXPIRED_TOKEN',
      });
      return;
    }

    const newPasswordHash = await hashPassword(parsed.data.newPassword);
    await store.mutate((draft) => {
      const target = draft.users.find((u) => u.id === match.id);
      if (target) {
        target.passwordHash = newPasswordHash;
        target.passwordResetTokenHash = null;
        target.passwordResetExpiresAt = null;
        target.emailVerified = true;
      }
      draft.auditLog.unshift({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actorEmail: match.email,
        action: 'PASSWORD_RESET',
        target: `user:${match.id}`,
      });
    });

    res.json({ ok: true, message: 'Password updated successfully. You may now sign in.' });
  }));

  // Administrator sign-in: enforces server-configured ADMIN_PASSCODE or named admin account (+ encrypted TOTP when enabled)
  app.post('/api/auth/admin-login', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ip = getClientIp(req);
      if (!auth.checkRateLimit(`admin-ip:${ip}`, 15)) {
        res.status(429).json({
          error: 'Too many sign-in attempts. Please try again later.',
          code: 'RATE_LIMITED',
        });
        return;
      }

      const parsed = AdminLoginBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Valid administrator credentials are required.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      if ('email' in parsed.data) {
        const email = validateEmail(parsed.data.email);
        if (!email) {
          res.status(400).json({
            error: 'Valid administrator email is required.',
            code: 'INVALID_EMAIL',
          });
          return;
        }
        if (!auth.checkRateLimit(`admin-acct:${email}`, 8)) {
          res.status(429).json({
            error: 'Too many sign-in attempts for this account. Please try again later.',
            code: 'RATE_LIMITED',
          });
          return;
        }

        const adminUser = store.findUserByEmail(email);
        if (!adminUser || adminUser.role !== 'admin') {
          res.status(401).json({
            error: 'Invalid administrator credentials.',
            code: 'INVALID_CREDENTIALS',
          });
          return;
        }
        const pwValid = await verifyPassword(parsed.data.password, adminUser.passwordHash);
        if (!pwValid) {
          res.status(401).json({
            error: 'Invalid administrator credentials.',
            code: 'INVALID_CREDENTIALS',
          });
          return;
        }

        if (adminUser.totpEnabled && adminUser.totpSecret) {
          const totpCode = parsed.data.totpCode?.trim();
          const recoveryCode = parsed.data.recoveryCode?.trim();
          if (!totpCode && !recoveryCode) {
            res.status(401).json({
              error: 'Two-factor authentication code is required.',
              code: 'TOTP_REQUIRED',
            });
            return;
          }
          let verified2fa = false;
          if (totpCode) {
            const plainSecret = auth.decryptTotpSecret(adminUser.totpSecret);
            verified2fa = verifyTotpCode(plainSecret, totpCode);
          } else if (recoveryCode) {
            const consumed = consumeRecoveryCode(
              recoveryCode,
              adminUser.totpRecoveryHashes ?? []
            );
            if (consumed.matched) {
              verified2fa = true;
              await store.mutate((draft) => {
                const target = draft.users.find((u) => u.id === adminUser.id);
                if (target) {
                  target.totpRecoveryHashes = consumed.remainingHashes;
                }
                draft.auditLog.unshift({
                  id: crypto.randomUUID(),
                  at: new Date().toISOString(),
                  actorEmail: adminUser.email,
                  action: 'USE_TOTP_RECOVERY_CODE',
                  target: `user:${adminUser.id}`,
                });
              });
            }
          }
          if (!verified2fa) {
            res.status(401).json({
              error: 'Invalid two-factor authentication or recovery code.',
              code: 'INVALID_TOTP_CODE',
            });
            return;
          }
        }

        const user = {
          id: adminUser.id,
          email: adminUser.email,
          displayName: adminUser.displayName,
          role: 'admin' as const,
          reviewerId: adminUser.reviewerId ?? null,
          emailVerified: true,
          totpEnabled: Boolean(adminUser.totpEnabled),
        };
        const token = auth.issueToken(user);
        res.json({ token, user });
        return;
      }

      const configuredPasscode = auth.getConfiguredPasscode();
      if (!configuredPasscode) {
        res.status(503).json({
          error: 'Administrator passcode sign-in is currently unavailable.',
          code: 'ADMIN_PASSCODE_UNCONFIGURED',
        });
        return;
      }

      if (!timingSafeStringMatch(parsed.data.passcode, configuredPasscode)) {
        res.status(401).json({
          error: 'Invalid administrator credentials.',
          code: 'INVALID_CREDENTIALS',
        });
        return;
      }

      const user = {
        id: 'env-admin',
        email: 'admin@mizanutra.local',
        displayName: 'Encyclopedia Administrator',
        role: 'admin' as const,
        reviewerId: null,
        totpEnabled: false,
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
        res.status(429).json({
          error: 'Too many sign-in attempts. Please try again later.',
          code: 'RATE_LIMITED',
        });
        return;
      }

      const parsed = LoginBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Email and password are required.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const email = validateEmail(parsed.data.email);
      if (!email) {
        res.status(400).json({
          error: 'Email and password are required.',
          code: 'INVALID_EMAIL',
        });
        return;
      }
      if (!auth.checkRateLimit(`login-acct:${email}`, 10)) {
        res.status(429).json({
          error: 'Too many sign-in attempts for this account. Please try again later.',
          code: 'RATE_LIMITED',
        });
        return;
      }

      const dbUser = store.findUserByEmail(email);
      if (!dbUser || dbUser.role !== 'user') {
        res.status(401).json({
          error: 'Invalid email or password.',
          code: 'INVALID_CREDENTIALS',
        });
        return;
      }
      const pwValid = await verifyPassword(parsed.data.password, dbUser.passwordHash);
      if (!pwValid) {
        res.status(401).json({
          error: 'Invalid email or password.',
          code: 'INVALID_CREDENTIALS',
        });
        return;
      }

      if (emailFlowsEnabled && dbUser.emailVerified === false) {
        res.status(403).json({
          error: 'Please verify your email address before signing in.',
          code: 'EMAIL_NOT_VERIFIED',
        });
        return;
      }

      const user = {
        id: dbUser.id,
        email: dbUser.email,
        displayName: dbUser.displayName,
        role: 'user' as const,
        emailVerified: Boolean(dbUser.emailVerified ?? true),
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

  // Algerian Law 18-07 Privacy Self-Service: Export personal account + diary data (JSON or CSV)
  app.get('/api/auth/export', auth.requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const db = store.read();
    const dbUser = authUser.id === 'env-admin' ? null : store.findUserById(authUser.id);
    const diaryPrefix = `${authUser.id}:`;
    const diaries = Object.entries(db.diaries)
      .filter(([key]) => key.startsWith(diaryPrefix))
      .map(([, rec]) => rec)
      .sort((a, b) => a.date.localeCompare(b.date));

    const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'json';
    if (format === 'csv') {
      const escapeCsv = (val: unknown) => {
        const s = String(val ?? '');
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const lines: string[] = [
        ['record_type', 'date', 'meal_slot', 'item_kind', 'item_id', 'label_en', 'grams', 'unit_label', 'updated_at'].join(','),
        [
          'profile',
          dbUser?.createdAt ?? '',
          '',
          authUser.role,
          authUser.id,
          authUser.displayName,
          '',
          authUser.email,
          new Date().toISOString(),
        ]
          .map(escapeCsv)
          .join(','),
      ];
      for (const day of diaries) {
        for (const entry of day.entries) {
          lines.push(
            [
              'diary_entry',
              day.date,
              entry.mealSlot,
              entry.itemKind,
              entry.itemId,
              entry.label.en,
              entry.grams,
              entry.unitLabel ?? '',
              day.updatedAt,
            ]
              .map(escapeCsv)
              .join(',')
          );
        }
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="mizanutra-personal-data.csv"');
      res.send(lines.join('\n'));
      return;
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      legalBasis: 'Algerian Law No. 18-07 — Right of Access & Data Portability',
      account: {
        id: authUser.id,
        email: authUser.email,
        displayName: authUser.displayName,
        role: authUser.role,
        reviewerId: dbUser?.reviewerId ?? authUser.reviewerId ?? null,
        createdAt: dbUser?.createdAt ?? null,
        emailVerified: Boolean(dbUser?.emailVerified ?? true),
        totpEnabled: Boolean(dbUser?.totpEnabled ?? false),
      },
      diaries,
    };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mizanutra-personal-data.json"');
    res.send(JSON.stringify(payload, null, 2));
  });

  // Algerian Law 18-07 Privacy Self-Service: Permanent self-deletion of account & diary records
  app.delete('/api/auth/account', auth.requireAuth, asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    if (authUser.id === 'env-admin') {
      res.status(400).json({
        error: 'Environment passcode sessions cannot delete a database account.',
        code: 'ENV_ADMIN_NOT_DELETABLE',
      });
      return;
    }
    const parsed = DeleteAccountBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Password confirmation is required to delete your account.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const dbUser = store.findUserById(authUser.id);
    if (!dbUser) {
      res.status(404).json({ error: 'Account not found.', code: 'ACCOUNT_NOT_FOUND' });
      return;
    }
    const pwValid = await verifyPassword(parsed.data.password, dbUser.passwordHash);
    if (!pwValid) {
      res.status(401).json({
        error: 'Invalid password confirmation.',
        code: 'INVALID_CREDENTIALS',
      });
      return;
    }

    const diaryPrefix = `${authUser.id}:`;
    await store.mutate((draft) => {
      draft.users = draft.users.filter((u) => u.id !== authUser.id);
      for (const k of Object.keys(draft.diaries)) {
        if (k.startsWith(diaryPrefix)) {
          delete draft.diaries[k];
        }
      }
      draft.auditLog.unshift({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actorEmail: 'self-service',
        action: 'SELF_DELETE_ACCOUNT',
        target: `user:${authUser.id}`,
      });
    });

    if (req.authTokenJti) {
      await auth.revokeToken(req.authTokenJti);
    }
    res.json({ ok: true, deleted: true });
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

  // Public Read-Only Published Disease Nutrition Guides Payload (cached + ETag; gated by ENABLE_CONDITION_GUIDES)
  app.get('/api/conditions/public', (req: Request, res: Response) => {
    if (!resolveConditionGuidesEnabled(options.enableConditionGuides)) {
      res.status(404).json({
        error: 'Condition dietary guides are currently disabled.',
        code: 'FEATURE_DISABLED',
      });
      return;
    }
    const { json, etag } = getCachedConditionsPayload();
    res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.send(json);
  });

  // Public rate-limited error reporting & source suggestion endpoint
  app.post('/api/feedback', asyncRoute(async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!auth.checkRateLimit(`feedback-ip:${ip}`, 10)) {
      res.status(429).json({
        error: 'Too many submissions. Please wait a few minutes before reporting again.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    const parsed = FeedbackReportBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid feedback submission.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    let contactEmail: string | null = null;
    if (parsed.data.contactEmail && parsed.data.contactEmail.trim()) {
      const checked = validateEmail(parsed.data.contactEmail);
      if (!checked) {
        res.status(400).json({
          error: 'Valid email address is required.',
          code: 'INVALID_EMAIL',
        });
        return;
      }
      contactEmail = checked;
    }

    const now = new Date().toISOString();
    const report = {
      id: `fb-${crypto.randomUUID()}`,
      recordKey: parsed.data.recordKey?.trim() || null,
      category: parsed.data.category,
      message: parsed.data.message.trim(),
      suggestedSourceUrl: parsed.data.suggestedSourceUrl?.trim() || null,
      contactEmail,
      status: 'open' as const,
      adminNotes: null,
      createdAt: now,
      updatedAt: now,
    };

    await store.mutate((draft) => {
      draft.feedbackReports.unshift(report);
      if (draft.feedbackReports.length > 500) {
        draft.feedbackReports = draft.feedbackReports.slice(0, 500);
      }
    });

    metrics.recordFeedbackSubmission();
    logStructuredEvent('info', {
      event: 'feedback_submitted',
      feedbackId: report.id,
      category: report.category,
      hasRecordKey: Boolean(report.recordKey),
    });

    res.status(201).json({
      report: {
        id: report.id,
        status: report.status,
        createdAt: report.createdAt,
      },
    });
  }));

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
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid meal diary payload.',
        code: 'VALIDATION_ERROR',
      });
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

  app.get('/api/admin/metrics', auth.requireAdmin, asyncRoute(async (_req: AuthenticatedRequest, res: Response) => {
    const health = await store.healthCheck();
    res.json({
      ok: health.ok,
      storage: {
        driver: health.driver,
        ok: health.ok,
        latencyMs: health.latencyMs,
      },
      sentryConfigured: sentry.isConfigured,
      metrics: metrics.snapshot(),
    });
  }));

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

  // Encrypted TOTP Two-Factor Authentication for named administrator accounts
  app.post('/api/admin/totp/setup', auth.requireAdmin, asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    if (
      isProd &&
      !(options.totpEncryptionKey ?? process.env.TOTP_ENCRYPTION_KEY ?? '').trim()
    ) {
      res.status(503).json({
        error: 'TOTP_ENCRYPTION_KEY must be configured in production before enabling 2FA.',
        code: 'TOTP_KEY_UNCONFIGURED',
      });
      return;
    }
    if (authUser.id === 'env-admin') {
      res.status(400).json({
        error: 'TOTP two-factor authentication requires a named administrator account.',
        code: 'TOTP_REQUIRES_NAMED_ADMIN',
      });
      return;
    }
    const adminUser = store.findUserById(authUser.id);
    if (!adminUser) {
      res.status(404).json({ error: 'Administrator account not found.', code: 'ACCOUNT_NOT_FOUND' });
      return;
    }

    const secret = generateTotpSecret();
    const encryptedSecret = auth.encryptTotpSecret(secret);
    const otpauthUri = buildOtpAuthUri({
      issuer: 'MIZANUTRA',
      accountEmail: adminUser.email,
      secret,
    });

    await store.mutate((draft) => {
      const target = draft.users.find((u) => u.id === adminUser.id);
      if (target) {
        target.totpSecret = encryptedSecret;
        target.totpEnabled = false;
      }
    });

    res.json({ secret, otpauthUri });
  }));

  app.post('/api/admin/totp/enable', auth.requireAdmin, asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    if (authUser.id === 'env-admin') {
      res.status(400).json({
        error: 'TOTP two-factor authentication requires a named administrator account.',
        code: 'TOTP_REQUIRES_NAMED_ADMIN',
      });
      return;
    }
    const parsed = TotpCodeBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Enter a valid 6-digit TOTP code.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }
    const adminUser = store.findUserById(authUser.id);
    if (!adminUser || !adminUser.totpSecret) {
      res.status(400).json({
        error: 'Run TOTP setup before enabling two-factor authentication.',
        code: 'TOTP_NOT_INITIALIZED',
      });
      return;
    }

    const plainSecret = auth.decryptTotpSecret(adminUser.totpSecret);
    if (!verifyTotpCode(plainSecret, parsed.data.code)) {
      res.status(400).json({
        error: 'Invalid 6-digit TOTP verification code.',
        code: 'INVALID_TOTP_CODE',
      });
      return;
    }

    const { plainCodes, hashes } = generateRecoveryCodes(8);
    await store.mutate((draft) => {
      const target = draft.users.find((u) => u.id === adminUser.id);
      if (target) {
        target.totpEnabled = true;
        target.totpRecoveryHashes = hashes;
      }
      draft.auditLog.unshift({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actorEmail: adminUser.email,
        action: 'ADMIN_TOTP_ENABLED',
        target: `user:${adminUser.id}`,
      });
    });

    res.json({ enabled: true, recoveryCodes: plainCodes });
  }));

  app.post('/api/admin/totp/disable', auth.requireAdmin, asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    if (authUser.id === 'env-admin') {
      res.status(400).json({
        error: 'TOTP two-factor authentication requires a named administrator account.',
        code: 'TOTP_REQUIRES_NAMED_ADMIN',
      });
      return;
    }
    const parsed = TotpDisableBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Password and verification code are required.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }
    const adminUser = store.findUserById(authUser.id);
    if (!adminUser) {
      res.status(404).json({ error: 'Administrator account not found.', code: 'ACCOUNT_NOT_FOUND' });
      return;
    }
    const pwValid = await verifyPassword(parsed.data.password, adminUser.passwordHash);
    if (!pwValid) {
      res.status(401).json({ error: 'Invalid password.', code: 'INVALID_CREDENTIALS' });
      return;
    }

    if (adminUser.totpEnabled && adminUser.totpSecret) {
      let ok = false;
      if (parsed.data.code) {
        const plainSecret = auth.decryptTotpSecret(adminUser.totpSecret);
        ok = verifyTotpCode(plainSecret, parsed.data.code);
      } else if (parsed.data.recoveryCode) {
        ok = consumeRecoveryCode(parsed.data.recoveryCode, adminUser.totpRecoveryHashes ?? []).matched;
      }
      if (!ok) {
        res.status(401).json({
          error: 'Invalid two-factor authentication or recovery code.',
          code: 'INVALID_TOTP_CODE',
        });
        return;
      }
    }

    await store.mutate((draft) => {
      const target = draft.users.find((u) => u.id === adminUser.id);
      if (target) {
        target.totpSecret = null;
        target.totpEnabled = false;
        target.totpRecoveryHashes = [];
      }
      draft.auditLog.unshift({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actorEmail: adminUser.email,
        action: 'ADMIN_TOTP_DISABLED',
        target: `user:${adminUser.id}`,
      });
    });

    res.json({ enabled: false });
  }));

  app.post('/api/admin/dishes', auth.requireAdmin, asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = CreateDishBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid dish payload.',
        code: 'VALIDATION_ERROR',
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
        code: 'DUPLICATE_RECORD',
      });
      return;
    }

    if (body.review) {
      const reviewErr = validateReviewSubmission(body.review, req.authUser?.reviewerId);
      if (reviewErr) {
        res.status(403).json({ error: reviewErr, code: 'REVIEWER_ROLE_REQUIRED' });
        return;
      }
    }

    const submittedNutrients = sanitizeNutrientProfile(body.per100g);
    const hasMissing = Object.values(submittedNutrients).some((v) => v === null);
    const requestedOrigin = body.dataOrigin;
    const dataOrigin: NutritionDataOrigin =
      requestedOrigin === 'research_needed' || (hasMissing && requestedOrigin === 'laboratory_measured')
        ? 'research_needed'
        : requestedOrigin && VALID_ORIGINS.has(requestedOrigin)
        ? requestedOrigin
        : 'estimated';

    const per100g =
      dataOrigin === 'research_needed' ? { ...NULL_NUTRIENT_PROFILE } : submittedNutrients;
    const provisionalPer100g =
      dataOrigin === 'research_needed'
        ? body.provisionalPer100g
          ? sanitizeNutrientProfile(body.provisionalPer100g)
          : submittedNutrients
        : undefined;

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
      ingredients: body.ingredients?.map((ing) => ({
        name: normalizeLocalized(ing.name, ing.name.en),
        weightG: ing.weightG,
        fdcId: ing.fdcId ?? null,
        ...(ing.proxyNote ? { proxyNote: normalizeLocalized(ing.proxyNote, ing.proxyNote.en) } : {}),
      })),
      assumedRecipe: body.assumedRecipe
        ? {
            ingredients: body.assumedRecipe.ingredients.map((ing) => ({
              name: normalizeLocalized(ing.name, ing.name.en),
              weightG: ing.weightG,
              fdcId: ing.fdcId ?? null,
              ...(ing.proxyNote ? { proxyNote: normalizeLocalized(ing.proxyNote, ing.proxyNote.en) } : {}),
            })),
            ...(body.assumedRecipe.notes
              ? { notes: normalizeLocalized(body.assumedRecipe.notes, body.assumedRecipe.notes.en) }
              : {}),
          }
        : undefined,
      saltAssumption: body.saltAssumption,
      cookingMethod: {
        en: body.preparationState === 'raw' ? 'Raw assembly' : 'Traditional home cooking',
        fr: body.preparationState === 'raw' ? 'Sans cuisson' : 'Cuisson traditionnelle',
        ar: body.preparationState === 'raw' ? 'بدون طهي' : 'طهي تقليدي',
      },
      per100g,
      ...(provisionalPer100g ? { provisionalPer100g } : {}),
      ...(body.nutrientRanges && dataOrigin !== 'research_needed'
        ? { nutrientRanges: body.nutrientRanges }
        : {}),
      glycemicContext: normalizeLocalized(
        body.glycemicContext,
        'Interpret glycemic impact based on portion size, preparation fat, and accompanying foods.'
      ),
      dataSource: sourceRef,
      source: body.source,
      sourceUrl: body.sourceUrl,
      dataOrigin,
      approvalStatus,
      requiresResearch: hasMissing || dataOrigin === 'research_needed',
      isBaseline: false,
      review: body.review ?? null,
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
        code: 'VALIDATION_ERROR',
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
        code: 'DUPLICATE_RECORD',
      });
      return;
    }

    if (body.review) {
      const reviewErr = validateReviewSubmission(body.review, req.authUser?.reviewerId);
      if (reviewErr) {
        res.status(403).json({ error: reviewErr, code: 'REVIEWER_ROLE_REQUIRED' });
        return;
      }
    }

    const submittedNutrients = sanitizeNutrientProfile(body.per100g);
    const hasMissing = Object.values(submittedNutrients).some((v) => v === null);
    const requestedOrigin = body.dataOrigin;
    const dataOrigin: NutritionDataOrigin =
      requestedOrigin === 'research_needed' || (hasMissing && requestedOrigin === 'laboratory_measured')
        ? 'research_needed'
        : requestedOrigin && VALID_ORIGINS.has(requestedOrigin)
        ? requestedOrigin
        : 'estimated';

    const per100g =
      dataOrigin === 'research_needed' ? { ...NULL_NUTRIENT_PROFILE } : submittedNutrients;
    const provisionalPer100g =
      dataOrigin === 'research_needed'
        ? body.provisionalPer100g
          ? sanitizeNutrientProfile(body.provisionalPer100g)
          : submittedNutrients
        : undefined;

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
      source: body.source,
      sourceUrl: body.sourceUrl,
      ...(body.specification
        ? { specification: normalizeLocalized(body.specification, body.specification.en) }
        : {}),
      ...(body.specificationConfirmed !== undefined
        ? { specificationConfirmed: body.specificationConfirmed }
        : {}),
      dataOrigin,
      approvalStatus,
      requiresResearch: hasMissing || dataOrigin === 'research_needed',
      isBaseline: false,
      per100g,
      ...(provisionalPer100g ? { provisionalPer100g } : {}),
      ...(body.nutrientRanges && dataOrigin !== 'research_needed'
        ? { nutrientRanges: body.nutrientRanges }
        : {}),
      moistureYieldNote: normalizeLocalized(
        body.moistureYieldNote,
        'Submitted via Encyclopedia Administration. Unavailable values remain Unavailable.'
      ),
      review: body.review ?? null,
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
        code: 'VALIDATION_ERROR',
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
        res.status(400).json({
          error: 'Record kind must be dish or food.',
          code: 'INVALID_RECORD_KIND',
        });
        return;
      }

      const parsed = PatchRecordBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid record update payload.',
          code: 'VALIDATION_ERROR',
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
        res.status(404).json({ error: 'Record not found.', code: 'RECORD_NOT_FOUND' });
        return;
      }

      const body = parsed.data;
      if (body.review) {
        const reviewErr = validateReviewSubmission(body.review, req.authUser?.reviewerId);
        if (reviewErr) {
          res.status(403).json({ error: reviewErr, code: 'REVIEWER_ROLE_REQUIRED' });
          return;
        }
      }

      const per100gPatch = body.per100g ? sanitizePartialNutrients(body.per100g) : undefined;
      const provisionalPatch = body.provisionalPer100g
        ? sanitizePartialNutrients(body.provisionalPer100g)
        : undefined;
      const key = `${kind}:${id}`;
      const now = new Date().toISOString();

      const nextDb = await store.mutate((draft) => {
        const prevOverride = draft.recordOverrides[key];
        const nextOrigin = body.dataOrigin ?? prevOverride?.dataOrigin;
        const mergedPer100g = {
          ...(prevOverride?.per100g ?? {}),
          ...(per100gPatch ?? {}),
        };
        const mergedProvisional = {
          ...(prevOverride?.provisionalPer100g ?? {}),
          ...(provisionalPatch ?? {}),
        };

        const effectivePer100g =
          nextOrigin === 'research_needed'
            ? { ...NULL_NUTRIENT_PROFILE }
            : Object.keys(mergedPer100g).length > 0
            ? mergedPer100g
            : prevOverride?.per100g;

        const effectiveProvisional =
          nextOrigin === 'research_needed'
            ? Object.keys(mergedProvisional).length > 0
              ? mergedProvisional
              : Object.keys(mergedPer100g).length > 0
              ? mergedPer100g
              : prevOverride?.provisionalPer100g
            : Object.keys(mergedProvisional).length > 0
            ? mergedProvisional
            : prevOverride?.provisionalPer100g;

        draft.recordOverrides[key] = {
          per100g: effectivePer100g,
          provisionalPer100g: effectiveProvisional,
          nutrientRanges:
            nextOrigin === 'research_needed'
              ? undefined
              : body.nutrientRanges ?? prevOverride?.nutrientRanges,
          servingSizeG: body.servingSizeG ?? prevOverride?.servingSizeG,
          sourceRef: body.sourceRef ?? prevOverride?.sourceRef,
          sourceUrl: body.sourceUrl ?? prevOverride?.sourceUrl,
          source: body.source ?? prevOverride?.source,
          assumedRecipe: body.assumedRecipe
            ? {
                ingredients: body.assumedRecipe.ingredients.map((ing) => ({
                  name: normalizeLocalized(ing.name, ing.name.en),
                  weightG: ing.weightG,
                  fdcId: ing.fdcId ?? null,
                  ...(ing.proxyNote
                    ? { proxyNote: normalizeLocalized(ing.proxyNote, ing.proxyNote.en) }
                    : {}),
                })),
                ...(body.assumedRecipe.notes
                  ? {
                      notes: normalizeLocalized(
                        body.assumedRecipe.notes,
                        body.assumedRecipe.notes.en
                      ),
                    }
                  : {}),
              }
            : prevOverride?.assumedRecipe,
          saltAssumption: body.saltAssumption ?? prevOverride?.saltAssumption,
          specification: body.specification
            ? normalizeLocalized(body.specification, body.specification.en)
            : prevOverride?.specification,
          specificationConfirmed:
            body.specificationConfirmed ?? prevOverride?.specificationConfirmed,
          dataOrigin: nextOrigin,
          review: body.review !== undefined ? body.review : prevOverride?.review,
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
      res.status(400).json({
        error: 'Valid record key and approval status are required.',
        code: 'VALIDATION_ERROR',
      });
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
        code: 'BASELINE_PROTECTED',
      });
      return;
    }

    const allDishes = buildUnifiedDishes(db.adminDishes, db.approvalOverrides, db.recordOverrides);
    const allFoods = buildUnifiedFoods(db.adminFoods, db.approvalOverrides, db.recordOverrides);
    const exists = isDish ? allDishes.some((d) => d.id === id) : allFoods.some((f) => f.id === id);
    if (!exists) {
      res.status(404).json({ error: 'Record not found.', code: 'RECORD_NOT_FOUND' });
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
        res.status(400).json({
          error: 'Record kind must be dish or food.',
          code: 'INVALID_RECORD_KIND',
        });
        return;
      }

      if (
        (kind === 'dish' && BASELINE_DISH_IDS.has(id)) ||
        (kind === 'food' && BASELINE_FOOD_IDS.has(id))
      ) {
        res.status(403).json({
          error: 'Protected baseline records cannot be deleted.',
          code: 'BASELINE_PROTECTED',
        });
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
          code: 'NON_CUSTOM_RECORD_PROTECTED',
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
    const backup = await store.createExplicitBackup(req.authUser!.email);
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

  app.get('/api/admin/feedback', auth.requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const db = store.read();
    res.json({ feedbackReports: db.feedbackReports });
  });

  app.patch(
    '/api/admin/feedback/:id',
    auth.requireAdmin,
    asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { id } = req.params;
      const parsed = FeedbackStatusPatchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid feedback update payload.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const existing = store.read().feedbackReports.find((f) => f.id === id);
      if (!existing) {
        res.status(404).json({
          error: 'The requested feedback report was not found.',
          code: 'FEEDBACK_NOT_FOUND',
        });
        return;
      }

      const now = new Date().toISOString();
      let updatedReport = existing;
      const nextDb = await store.mutate((draft) => {
        const target = draft.feedbackReports.find((f) => f.id === id);
        if (target) {
          target.status = parsed.data.status;
          if (parsed.data.adminNotes !== undefined) {
            target.adminNotes = parsed.data.adminNotes?.trim() || null;
          }
          target.updatedAt = now;
          updatedReport = target;
        }
        draft.auditLog.unshift({
          id: crypto.randomUUID(),
          at: now,
          actorEmail: req.authUser!.email,
          action: `FEEDBACK_${parsed.data.status.toUpperCase()}`,
          target: `feedback:${id}`,
        });
      });

      res.json({
        report: updatedReport,
        feedbackReports: nextDb.feedbackReports,
        auditLog: nextDb.auditLog,
      });
    })
  );

  // =========================================================================
  // CONDITION DIETARY GUIDES ADMINISTRATION & GOVERNANCE ROUTES
  // =========================================================================

  app.get('/api/admin/conditions', auth.requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const db = store.read();
    const guides = resolveDiseaseGuides(
      db.diseaseGuideOverrides,
      db.diseaseGuideApprovals,
      true
    );
    res.json({
      guides,
      diseaseGuideOverrides: db.diseaseGuideOverrides,
      diseaseGuideApprovals: db.diseaseGuideApprovals,
      auditLog: db.auditLog,
    });
  });

  app.get('/api/admin/conditions/csv', auth.requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const db = store.read();
    const guides = resolveDiseaseGuides(
      db.diseaseGuideOverrides,
      db.diseaseGuideApprovals,
      false
    );
    const csv = exportDiseaseGuidesToCsv(guides);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mizanutra-disease-guides.csv"');
    res.send(csv);
  });

  app.post(
    '/api/admin/conditions/import-csv',
    auth.requireAdmin,
    asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
      const parsed = DiseaseGuideCsvImportSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Valid CSV content is required.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const db = store.read();
      const { rows, errors } = parseDiseaseGuidesCsv(parsed.data.csvText, DISEASE_GUIDES);
      const reviewer = findExpertReviewer(req.authUser?.reviewerId);
      const justification = parsed.data.justification?.trim() ?? '';

      const allDishes = buildUnifiedDishes(
        db.adminDishes,
        db.approvalOverrides,
        db.recordOverrides
      );
      const allFoods = buildUnifiedFoods(
        db.adminFoods,
        db.approvalOverrides,
        db.recordOverrides
      );
      const dishIds = new Set(allDishes.map((d) => d.id));
      const foodIds = new Set(allFoods.map((f) => f.id));

      let importedCount = 0;
      let updatedCount = 0;
      let skippedRelaxations = 0;
      const now = new Date().toISOString();

      const nextDb = await store.mutate((draft) => {
        for (const row of rows) {
          if (row.foodId && !foodIds.has(row.foodId)) {
            errors.push(`Row ${row.rowNumber}: Unknown foodId "${row.foodId}".`);
            continue;
          }
          if (row.dishId && !dishIds.has(row.dishId)) {
            errors.push(`Row ${row.rowNumber}: Unknown dishId "${row.dishId}".`);
            continue;
          }
          const baseGuide = DISEASE_GUIDE_MAP[row.guideId];
          const prevOv = draft.diseaseGuideOverrides[row.guideId];
          const resolvedGuide = resolveDiseaseGuide(baseGuide, prevOv);
          const allItems = getAllGuideItems(resolvedGuide);
          const existing = allItems.find(
            (e) => e.variantId === row.variantId && e.item.id === row.itemId
          );

          if (existing && isRelaxationLevelMove(existing.item.level, row.level)) {
            if (!reviewer || !justification) {
              skippedRelaxations += 1;
              errors.push(
                `Row ${row.rowNumber}: Relaxation move (${existing.item.level} -> ${row.level}) requires an allow-listed reviewerId and justification.`
              );
              continue;
            }
          }

          const ov: DiseaseGuideOverride = prevOv
            ? structuredClone(prevOv)
            : { updatedAt: now, updatedBy: req.authUser!.email };
          ov.updatedAt = now;
          ov.updatedBy = req.authUser!.email;

          if (existing) {
            if (!ov.itemOverrides) ov.itemOverrides = {};
            ov.itemOverrides[`${row.variantId}:${row.itemId}`] = {
              ...(ov.itemOverrides[`${row.variantId}:${row.itemId}`] ?? {}),
              level: row.level,
              foodGroup: row.foodGroup,
              label: row.label,
              ...(row.foodId ? { foodId: row.foodId } : {}),
              ...(row.dishId ? { dishId: row.dishId } : {}),
              reason: row.reason,
              ...(row.portionNote ? { portionNote: row.portionNote } : {}),
              ...(row.confidence ? { confidence: row.confidence } : {}),
              archived: false,
            };
            updatedCount += 1;
          } else {
            if (!ov.addedItems) ov.addedItems = {};
            if (!ov.addedItems[row.variantId]) ov.addedItems[row.variantId] = [];
            ov.addedItems[row.variantId].push({
              id: row.itemId,
              level: row.level,
              foodGroup: row.foodGroup,
              label: row.label,
              ...(row.foodId ? { foodId: row.foodId } : {}),
              ...(row.dishId ? { dishId: row.dishId } : {}),
              reason: row.reason,
              ...(row.portionNote ? { portionNote: row.portionNote } : {}),
              ...(row.confidence ? { confidence: row.confidence } : {}),
            });
            importedCount += 1;
          }
          draft.diseaseGuideOverrides[row.guideId] = ov;
        }

        if (importedCount > 0 || updatedCount > 0) {
          draft.auditLog.unshift({
            id: crypto.randomUUID(),
            at: now,
            actorEmail: req.authUser!.email,
            action: 'CSV_IMPORT_CONDITIONS',
            target: `${importedCount} added, ${updatedCount} updated`,
          });
        }
      });

      if (importedCount > 0 || updatedCount > 0) {
        invalidatePublicCache();
      }

      const guides = resolveDiseaseGuides(
        nextDb.diseaseGuideOverrides,
        nextDb.diseaseGuideApprovals,
        true
      );

      res.status(importedCount > 0 || updatedCount > 0 ? 201 : 200).json({
        importedCount,
        updatedCount,
        skippedRelaxations,
        errors,
        guides,
        diseaseGuideOverrides: nextDb.diseaseGuideOverrides,
        auditLog: nextDb.auditLog,
      });
    })
  );

  app.patch(
    '/api/admin/conditions/:id',
    auth.requireAdmin,
    asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { id } = req.params;
      const baseGuide = DISEASE_GUIDE_MAP[id];
      if (!baseGuide) {
        res.status(404).json({ error: 'Condition guide not found.', code: 'GUIDE_NOT_FOUND' });
        return;
      }

      const parsed = DiseaseGuidePatchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid guide update payload.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const body = parsed.data;
      const now = new Date().toISOString();
      const nextDb = await store.mutate((draft) => {
        const prev = draft.diseaseGuideOverrides[id];
        const nextOv: DiseaseGuideOverride = {
          ...(prev ? structuredClone(prev) : {}),
          updatedAt: now,
          updatedBy: req.authUser!.email,
        };
        if (body.summary !== undefined) nextOv.summary = body.summary;
        if (body.generalTips !== undefined) nextOv.generalTips = body.generalTips;
        if (body.ramadanNote !== undefined) {
          nextOv.ramadanNote = body.ramadanNote ?? undefined;
        }
        if (body.whenToSeeADoctor !== undefined) {
          nextOv.whenToSeeADoctor = body.whenToSeeADoctor;
        }
        if (body.archived !== undefined) nextOv.archived = body.archived;
        draft.diseaseGuideOverrides[id] = nextOv;

        if (body.approvalStatus !== undefined) {
          draft.diseaseGuideApprovals[id] = body.approvalStatus;
        }

        draft.auditLog.unshift({
          id: crypto.randomUUID(),
          at: now,
          actorEmail: req.authUser!.email,
          action: 'UPDATE_CONDITION_GUIDE',
          target: `condition:${id}`,
        });
      });
      invalidatePublicCache();

      const guide = resolveDiseaseGuide(baseGuide, nextDb.diseaseGuideOverrides[id]);
      res.json({
        guide,
        diseaseGuideOverrides: nextDb.diseaseGuideOverrides,
        diseaseGuideApprovals: nextDb.diseaseGuideApprovals,
        auditLog: nextDb.auditLog,
      });
    })
  );

  app.post(
    '/api/admin/conditions/:id/items',
    auth.requireAdmin,
    asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { id } = req.params;
      const baseGuide = DISEASE_GUIDE_MAP[id];
      if (!baseGuide) {
        res.status(404).json({ error: 'Condition guide not found.', code: 'GUIDE_NOT_FOUND' });
        return;
      }

      const parsed = DiseaseGuideItemCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid condition food item payload.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const body = parsed.data;
      let variantKey = 'default';
      if (baseGuide.variants && baseGuide.variants.length > 0) {
        if (body.variantId) {
          if (!baseGuide.variants.some((v) => v.id === body.variantId)) {
            res.status(400).json({
              error: `Invalid variantId "${body.variantId}" for guide "${id}".`,
              code: 'VALIDATION_ERROR',
            });
            return;
          }
          variantKey = body.variantId;
        } else {
          variantKey = baseGuide.variants[0].id;
        }
      }

      const db = store.read();
      if (body.foodId) {
        const allFoods = buildUnifiedFoods(
          db.adminFoods,
          db.approvalOverrides,
          db.recordOverrides
        );
        if (!allFoods.some((f) => f.id === body.foodId)) {
          res.status(400).json({
            error: `Referenced foodId "${body.foodId}" does not exist.`,
            code: 'VALIDATION_ERROR',
          });
          return;
        }
      }
      if (body.dishId) {
        const allDishes = buildUnifiedDishes(
          db.adminDishes,
          db.approvalOverrides,
          db.recordOverrides
        );
        if (!allDishes.some((d) => d.id === body.dishId)) {
          res.status(400).json({
            error: `Referenced dishId "${body.dishId}" does not exist.`,
            code: 'VALIDATION_ERROR',
          });
          return;
        }
      }

      const resolvedGuide = resolveDiseaseGuide(baseGuide, db.diseaseGuideOverrides[id]);
      const itemsInVariant = getAllGuideItems(resolvedGuide)
        .filter((e) => e.variantId === variantKey && !e.item.archived)
        .map((e) => e.item);

      const slug =
        body.id ??
        `${body.label.en
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'item'}-${Date.now().toString(36)}`;

      if (itemsInVariant.some((item) => item.id === slug)) {
        res.status(409).json({
          error: `An item with ID "${slug}" already exists in this guide variant.`,
          code: 'DUPLICATE_RECORD',
        });
        return;
      }

      if (body.foodId && itemsInVariant.some((item) => item.foodId === body.foodId)) {
        res.status(409).json({
          error: `Food "${body.foodId}" is already listed in this guide variant.`,
          code: 'DUPLICATE_RECORD',
        });
        return;
      }

      const newItem: DiseaseGuideItem = {
        id: slug,
        level: body.level,
        foodGroup: body.foodGroup,
        label: body.label,
        ...(body.foodId ? { foodId: body.foodId } : {}),
        ...(body.dishId ? { dishId: body.dishId } : {}),
        reason: body.reason,
        ...(body.portionNote ? { portionNote: body.portionNote } : {}),
        ...(body.confidence ? { confidence: body.confidence } : {}),
      };

      const now = new Date().toISOString();
      const nextDb = await store.mutate((draft) => {
        const prev = draft.diseaseGuideOverrides[id];
        const nextOv: DiseaseGuideOverride = {
          ...(prev ? structuredClone(prev) : {}),
          updatedAt: now,
          updatedBy: req.authUser!.email,
        };
        if (!nextOv.addedItems) nextOv.addedItems = {};
        nextOv.addedItems[variantKey] = [...(nextOv.addedItems[variantKey] ?? []), newItem];
        draft.diseaseGuideOverrides[id] = nextOv;
        draft.auditLog.unshift({
          id: crypto.randomUUID(),
          at: now,
          actorEmail: req.authUser!.email,
          action: 'ADD_CONDITION_ITEM',
          target: `condition:${id}:${variantKey}:${newItem.id}`,
        });
      });
      invalidatePublicCache();

      const updatedGuide = resolveDiseaseGuide(baseGuide, nextDb.diseaseGuideOverrides[id]);
      res.status(201).json({
        item: newItem,
        guide: updatedGuide,
        diseaseGuideOverrides: nextDb.diseaseGuideOverrides,
        auditLog: nextDb.auditLog,
      });
    })
  );

  app.patch(
    '/api/admin/conditions/:id/items/:itemId',
    auth.requireAdmin,
    asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { id, itemId } = req.params;
      const baseGuide = DISEASE_GUIDE_MAP[id];
      if (!baseGuide) {
        res.status(404).json({ error: 'Condition guide not found.', code: 'GUIDE_NOT_FOUND' });
        return;
      }

      const parsed = DiseaseGuideItemPatchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid condition item update payload.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const body = parsed.data;
      const db = store.read();
      const resolvedGuide = resolveDiseaseGuide(baseGuide, db.diseaseGuideOverrides[id]);
      const allEntries = getAllGuideItems(resolvedGuide);
      const scopedIds = new Set(
        (body.variantId ? allEntries.filter((e) => e.variantId === body.variantId) : allEntries).map(
          (e) => e.item.id
        )
      );
      const classifiedLegacy = classifyLegacyItemId(itemId);
      if (classifiedLegacy.kind === 'split') {
        res.status(409).json({
          error: `Legacy bundled item "${itemId}" was split into separate items (${classifiedLegacy.candidateIds.join(', ')}). Update each single-food item explicitly.`,
          code: 'LEGACY_ITEM_SPLIT',
        });
        return;
      }

      const targetItemId = resolveMigratedItemId(itemId, scopedIds);

      const matched = body.variantId
        ? allEntries.find((e) => e.variantId === body.variantId && e.item.id === targetItemId)
        : allEntries.find((e) => e.item.id === targetItemId);

      if (!matched) {
        res.status(404).json({
          error: 'Condition guide food item not found.',
          code: 'ITEM_NOT_FOUND',
        });
        return;
      }

      const { variantId: resolvedVariantId, item: currentItem } = matched;

      // Governance rule: moving an item to a LESS restrictive level requires
      // an allow-listed reviewerId AND a non-empty justification.
      if (
        body.level !== undefined &&
        body.level !== currentItem.level &&
        isRelaxationLevelMove(currentItem.level, body.level)
      ) {
        const reviewer = findExpertReviewer(req.authUser?.reviewerId);
        const justification = body.justification?.trim() ?? '';
        if (!reviewer || !justification) {
          res.status(403).json({
            error:
              'Moving a food to a less restrictive level requires an allow-listed reviewer ID and a written clinical justification.',
            code: 'GOVERNANCE_REVIEWER_REQUIRED',
          });
          return;
        }
      }

      const now = new Date().toISOString();
      const itemKey = `${resolvedVariantId}:${targetItemId}`;
      const patchObj: Partial<Omit<DiseaseGuideItem, 'id'>> & { archived?: boolean } = {};
      if (body.level !== undefined) patchObj.level = body.level;
      if (body.foodGroup !== undefined) patchObj.foodGroup = body.foodGroup;
      if (body.label !== undefined) patchObj.label = body.label;
      if (body.foodId !== undefined) patchObj.foodId = body.foodId ?? undefined;
      if (body.dishId !== undefined) patchObj.dishId = body.dishId ?? undefined;
      if (body.reason !== undefined) patchObj.reason = body.reason;
      if (body.portionNote !== undefined) patchObj.portionNote = body.portionNote ?? undefined;
      if (body.confidence !== undefined) patchObj.confidence = body.confidence;
      if (body.archived !== undefined) patchObj.archived = body.archived;

      const auditAction =
        body.level !== undefined && body.level !== currentItem.level
          ? `MOVE_CONDITION_ITEM(${currentItem.level}->${body.level})`
          : 'UPDATE_CONDITION_ITEM';
      const auditTarget = body.justification?.trim()
        ? `condition:${id}:${itemKey} | ${body.justification.trim().slice(0, 120)}`
        : `condition:${id}:${itemKey}`;

      const nextDb = await store.mutate((draft) => {
        const prev = draft.diseaseGuideOverrides[id];
        const nextOv: DiseaseGuideOverride = {
          ...(prev ? structuredClone(prev) : {}),
          updatedAt: now,
          updatedBy: req.authUser!.email,
        };
        if (!nextOv.itemOverrides) nextOv.itemOverrides = {};
        nextOv.itemOverrides[itemKey] = {
          ...(nextOv.itemOverrides[itemKey] ?? {}),
          ...patchObj,
        };
        draft.diseaseGuideOverrides[id] = nextOv;
        draft.auditLog.unshift({
          id: crypto.randomUUID(),
          at: now,
          actorEmail: req.authUser!.email,
          action: auditAction,
          target: auditTarget,
        });
      });
      invalidatePublicCache();

      const updatedGuide = resolveDiseaseGuide(baseGuide, nextDb.diseaseGuideOverrides[id]);
      const updatedItem =
        getAllGuideItems(updatedGuide).find(
          (e) => e.variantId === resolvedVariantId && e.item.id === targetItemId
        )?.item ?? { ...currentItem, ...patchObj };

      res.json({
        item: updatedItem,
        guide: updatedGuide,
        diseaseGuideOverrides: nextDb.diseaseGuideOverrides,
        auditLog: nextDb.auditLog,
      });
    })
  );

  app.delete(
    '/api/admin/conditions/:id/items/:itemId',
    auth.requireAdmin,
    asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { id, itemId } = req.params;
      const baseGuide = DISEASE_GUIDE_MAP[id];
      if (!baseGuide) {
        res.status(404).json({ error: 'Condition guide not found.', code: 'GUIDE_NOT_FOUND' });
        return;
      }

      const variantParam =
        typeof req.query.variantId === 'string' && req.query.variantId.trim()
          ? req.query.variantId.trim()
          : undefined;
      const db = store.read();
      const resolvedGuide = resolveDiseaseGuide(baseGuide, db.diseaseGuideOverrides[id]);
      const allEntries = getAllGuideItems(resolvedGuide);
      const scopedIds = new Set(
        (variantParam ? allEntries.filter((e) => e.variantId === variantParam) : allEntries).map(
          (e) => e.item.id
        )
      );
      const classifiedLegacy = classifyLegacyItemId(itemId);
      if (classifiedLegacy.kind === 'split') {
        res.status(409).json({
          error: `Legacy bundled item "${itemId}" was split into separate items (${classifiedLegacy.candidateIds.join(', ')}). Archive each single-food item explicitly.`,
          code: 'LEGACY_ITEM_SPLIT',
        });
        return;
      }

      const targetItemId = resolveMigratedItemId(itemId, scopedIds);
      const matched = variantParam
        ? allEntries.find((e) => e.variantId === variantParam && e.item.id === targetItemId)
        : allEntries.find((e) => e.item.id === targetItemId);

      if (!matched) {
        res.status(404).json({ error: 'Condition guide food item not found.', code: 'ITEM_NOT_FOUND' });
        return;
      }

      const now = new Date().toISOString();
      const itemKey = `${matched.variantId}:${targetItemId}`;
      const nextDb = await store.mutate((draft) => {
        const prev = draft.diseaseGuideOverrides[id];
        const nextOv: DiseaseGuideOverride = {
          ...(prev ? structuredClone(prev) : {}),
          updatedAt: now,
          updatedBy: req.authUser!.email,
        };
        if (!nextOv.itemOverrides) nextOv.itemOverrides = {};
        nextOv.itemOverrides[itemKey] = {
          ...(nextOv.itemOverrides[itemKey] ?? {}),
          archived: true,
        };
        draft.diseaseGuideOverrides[id] = nextOv;
        draft.auditLog.unshift({
          id: crypto.randomUUID(),
          at: now,
          actorEmail: req.authUser!.email,
          action: 'ARCHIVE_CONDITION_ITEM',
          target: `condition:${id}:${itemKey}`,
        });
      });
      invalidatePublicCache();

      const updatedGuide = resolveDiseaseGuide(baseGuide, nextDb.diseaseGuideOverrides[id]);
      res.json({
        guide: updatedGuide,
        diseaseGuideOverrides: nextDb.diseaseGuideOverrides,
        auditLog: nextDb.auditLog,
      });
    })
  );

  app.post(
    '/api/admin/conditions/:id/review',
    auth.requireAdmin,
    asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { id } = req.params;
      const baseGuide = DISEASE_GUIDE_MAP[id];
      if (!baseGuide) {
        res.status(404).json({ error: 'Condition guide not found.', code: 'GUIDE_NOT_FOUND' });
        return;
      }

      const parsed = DiseaseGuideReviewBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid review request payload.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const now = new Date().toISOString();
      if (parsed.data.action === 'clear') {
        const nextDb = await store.mutate((draft) => {
          const prev = draft.diseaseGuideOverrides[id];
          draft.diseaseGuideOverrides[id] = {
            ...(prev ? structuredClone(prev) : {}),
            evidenceStatus: 'draft_pending_clinical_review',
            review: null,
            updatedAt: now,
            updatedBy: req.authUser!.email,
          };
          draft.auditLog.unshift({
            id: crypto.randomUUID(),
            at: now,
            actorEmail: req.authUser!.email,
            action: 'CLEAR_CONDITION_REVIEW',
            target: `condition:${id}`,
          });
        });
        invalidatePublicCache();
        const guide = resolveDiseaseGuide(baseGuide, nextDb.diseaseGuideOverrides[id]);
        res.json({
          guide,
          diseaseGuideOverrides: nextDb.diseaseGuideOverrides,
          auditLog: nextDb.auditLog,
        });
        return;
      }

      const reviewer = findExpertReviewer(req.authUser?.reviewerId);
      if (!reviewer) {
        res.status(403).json({
          error:
            'Only administrators linked to an allow-listed reviewer ID in src/data/reviewers.ts may sign off a clinical condition guide.',
          code: 'REVIEWER_ROLE_REQUIRED',
        });
        return;
      }

      const reviewedAt = now.slice(0, 10);
      const notes = parsed.data.notes?.trim() || undefined;
      const nextDb = await store.mutate((draft) => {
        const prev = draft.diseaseGuideOverrides[id];
        draft.diseaseGuideOverrides[id] = {
          ...(prev ? structuredClone(prev) : {}),
          evidenceStatus: 'clinically_reviewed',
          review: {
            reviewerId: reviewer.id,
            reviewerName: reviewer.name,
            reviewedAt,
            ...(notes ? { notes } : {}),
          },
          updatedAt: now,
          updatedBy: req.authUser!.email,
        };
        draft.auditLog.unshift({
          id: crypto.randomUUID(),
          at: now,
          actorEmail: req.authUser!.email,
          action: 'REVIEW_CONDITION_GUIDE',
          target: `condition:${id} (${reviewer.id})`,
        });
      });
      invalidatePublicCache();

      const guide = resolveDiseaseGuide(baseGuide, nextDb.diseaseGuideOverrides[id]);
      res.json({
        guide,
        diseaseGuideOverrides: nextDb.diseaseGuideOverrides,
        auditLog: nextDb.auditLog,
      });
    })
  );

  app.patch(
    '/api/admin/conditions/:id/sources/:sourceIndex',
    auth.requireAdmin,
    asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { id, sourceIndex } = req.params;
      const baseGuide = DISEASE_GUIDE_MAP[id];
      if (!baseGuide) {
        res.status(404).json({ error: 'Condition guide not found.', code: 'GUIDE_NOT_FOUND' });
        return;
      }
      if (!/^\d+$/.test(sourceIndex)) {
        res.status(404).json({ error: 'Source citation not found.', code: 'SOURCE_NOT_FOUND' });
        return;
      }
      const idx = Number.parseInt(sourceIndex, 10);
      if (idx < 0 || idx >= baseGuide.sources.length) {
        res.status(404).json({ error: 'Source citation not found.', code: 'SOURCE_NOT_FOUND' });
        return;
      }

      const parsed = DiseaseGuideSourceVerificationBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid source verification payload.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const reviewer = findExpertReviewer(req.authUser?.reviewerId);
      if (!reviewer) {
        res.status(403).json({
          error:
            'Only administrators linked to an allow-listed reviewer ID in src/data/reviewers.ts may verify guideline sources.',
          code: 'REVIEWER_ROLE_REQUIRED',
        });
        return;
      }

      const now = new Date().toISOString();
      const verifiedAt = parsed.data.verified ? now.slice(0, 10) : undefined;
      const nextDb = await store.mutate((draft) => {
        const prev = draft.diseaseGuideOverrides[id];
        const nextOv: DiseaseGuideOverride = {
          ...(prev ? structuredClone(prev) : {}),
          updatedAt: now,
          updatedBy: req.authUser!.email,
        };
        const sourceVerifications = { ...(nextOv.sourceVerifications ?? {}) };
        sourceVerifications[idx] = {
          verified: parsed.data.verified,
          ...(verifiedAt ? { verifiedAt } : {}),
        };
        nextOv.sourceVerifications = sourceVerifications;
        draft.diseaseGuideOverrides[id] = nextOv;
        draft.auditLog.unshift({
          id: crypto.randomUUID(),
          at: now,
          actorEmail: req.authUser!.email,
          action: parsed.data.verified ? 'VERIFY_CONDITION_SOURCE' : 'UNVERIFY_CONDITION_SOURCE',
          target: `condition:${id}:source[${idx}] (${reviewer.id})`,
        });
      });
      invalidatePublicCache();

      const guide = resolveDiseaseGuide(baseGuide, nextDb.diseaseGuideOverrides[id]);
      res.json({
        guide,
        diseaseGuideOverrides: nextDb.diseaseGuideOverrides,
        auditLog: nextDb.auditLog,
      });
    })
  );

  app.delete(
    '/api/admin/conditions/:id/legacy-overrides/:legacyKey',
    auth.requireAdmin,
    asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
      const { id, legacyKey } = req.params;
      if (!DISEASE_GUIDE_MAP[id]) {
        res.status(404).json({ error: 'Condition guide not found.', code: 'GUIDE_NOT_FOUND' });
        return;
      }
      const decodedKey = decodeURIComponent(legacyKey);
      const db = store.read();
      const existingList = db.diseaseGuideOverrides[id]?.legacyNeedsReReview ?? [];
      if (!existingList.some((q) => q.legacyKey === decodedKey)) {
        res.status(404).json({
          error: 'Quarantined legacy override entry not found.',
          code: 'LEGACY_OVERRIDE_NOT_FOUND',
        });
        return;
      }

      const now = new Date().toISOString();
      const nextDb = await store.mutate((draft) => {
        const prev = draft.diseaseGuideOverrides[id];
        if (!prev) return;
        const nextList = (prev.legacyNeedsReReview ?? []).filter(
          (q) => q.legacyKey !== decodedKey
        );
        const nextOv: DiseaseGuideOverride = {
          ...structuredClone(prev),
          updatedAt: now,
          updatedBy: req.authUser!.email,
        };
        if (nextList.length > 0) {
          nextOv.legacyNeedsReReview = nextList;
        } else {
          delete nextOv.legacyNeedsReReview;
        }
        draft.diseaseGuideOverrides[id] = nextOv;
        draft.auditLog.unshift({
          id: crypto.randomUUID(),
          at: now,
          actorEmail: req.authUser!.email,
          action: 'RESOLVE_LEGACY_CONDITION_OVERRIDE',
          target: `condition:${id}:${decodedKey}`,
        });
      });

      res.json({
        diseaseGuideOverrides: nextDb.diseaseGuideOverrides,
        auditLog: nextDb.auditLog,
      });
    })
  );

  // Any unknown /api/* path returns clean JSON 404 (never falls through to SPA HTML)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'API_NOT_FOUND' });
  });

  // Centralized error handler (avoids leaking stack traces)
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const errObj = err && typeof err === 'object' ? (err as { type?: string; status?: number }) : {};
    if (errObj.type === 'entity.too.large' || errObj.status === 413) {
      if (!res.headersSent) {
        res.status(413).json({
          error: 'Request payload exceeds maximum allowed size.',
          code: 'PAYLOAD_TOO_LARGE',
        });
      }
      return;
    }
    if (errObj.type === 'entity.parse.failed' || (err instanceof SyntaxError && errObj.status === 400)) {
      if (!res.headersSent) {
        res.status(400).json({
          error: 'Malformed JSON request body.',
          code: 'INVALID_JSON_BODY',
        });
      }
      return;
    }
    const requestId = (req as Request & { requestId?: string }).requestId;
    logStructuredEvent('error', {
      event: 'unhandled_api_error',
      requestId,
      method: req.method,
      path: req.path,
      error: err instanceof Error ? err : new Error('Unexpected server error'),
    });
    void sentry.captureException(err, {
      requestId,
      method: req.method,
      path: req.path,
    });
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Unable to process request right now.',
        code: 'INTERNAL_SERVER_ERROR',
      });
    }
  });

  return { app, store, auth, invalidatePublicCache, ensureReady };
}

export async function createApiAppAsync(options: ApiAppOptions = {}) {
  const ctx = createApiApp(options);
  await ctx.ensureReady();
  return ctx;
}
