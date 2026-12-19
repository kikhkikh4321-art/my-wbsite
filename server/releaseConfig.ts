export interface ProductionConfigInput {
  isProduction?: boolean;
  sessionSecret?: string;
  siteUrl?: string;
  databaseUrl?: string;
  allowSqliteInProduction?: boolean;
  totpEncryptionKey?: string;
  totpFeatureEnabled?: boolean;
  anyStoredUserHasTotp?: boolean;
  smtpConfigured?: boolean;
  smtpFrom?: string;
  publicSignupEnabled?: boolean;
  explicitEmailFlowsRequested?: boolean;
  trustProxy?: number | boolean | string;
  trustProxyEnvRaw?: string;
  adminPasscode?: string;
  enableConditionGuides?: boolean;
}

export interface ReadinessChecks {
  storage: {
    driver: 'postgres' | 'sqlite';
    allowSqliteInProduction: boolean;
    ok: boolean;
  };
  sessionSecret: {
    ok: boolean;
    status: 'configured' | 'ephemeral_dev' | 'missing_or_weak';
  };
  siteUrl: {
    ok: boolean;
    protocol: 'https' | 'http' | 'invalid' | 'unset';
  };
  trustProxy: {
    ok: boolean;
    configured: boolean;
  };
  totpKey: {
    ok: boolean;
    mode: 'dedicated' | 'derived_from_session' | 'unconfigured';
  };
  smtp: {
    ok: boolean;
    configured: boolean;
    emailFlowsEnabled: boolean;
    publicSignupEnabled: boolean;
  };
  adminPasscode: {
    ok: boolean;
    configured: boolean;
    meetsMinLength: boolean;
  };
  conditionGuides: {
    enabled: boolean;
  };
}

export interface ProductionConfigReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
  checks: ReadinessChecks;
}

const WEAK_SECRET_RE = /^(?:changeme|default|secret|password|your[-_]?session[-_]?secret|mizanutra[-_]?dev)$/i;
const REPEATED_CHAR_RE = /^(.)\1+$/;

export function resolveConditionGuidesEnabled(explicit?: boolean): boolean {
  if (explicit !== undefined) return explicit;
  const raw = (
    process.env.ENABLE_CONDITION_GUIDES ??
    process.env.VITE_ENABLE_CONDITION_GUIDES ??
    ''
  )
    .trim()
    .toLowerCase();
  if (raw === 'true' || raw === '1') return true;
  if (raw === 'false' || raw === '0') return false;
  return process.env.NODE_ENV !== 'production';
}

export function isStrictSiteUrlEnv(): boolean {
  return (
    process.env.NODE_ENV === 'production' ||
    process.env.CI === 'true' ||
    process.env.STRICT_SITE_URL === '1' ||
    process.env.STRICT_SITE_URL === 'true'
  );
}

export function resolveBuildSiteUrl(overrideRaw?: string): string {
  const raw = (
    overrideRaw ??
    process.env.SITE_URL ??
    process.env.VITE_SITE_URL ??
    ''
  ).trim();
  const strict = isStrictSiteUrlEnv();

  if (!raw) {
    if (strict) {
      throw new Error(
        'SITE_URL environment variable is required when NODE_ENV=production or CI=true (must be an https:// URL, e.g. https://example.org).'
      );
    }
    return 'http://localhost:3000';
  }

  const normalized = raw.replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error(`Invalid SITE_URL "${raw}": must be a valid URL.`);
  }

  if (strict) {
    if (parsed.protocol !== 'https:') {
      throw new Error(
        `Invalid SITE_URL "${raw}": must start with https:// when NODE_ENV=production or CI=true.`
      );
    }
  } else if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Invalid SITE_URL "${raw}": must start with https:// or http://.`);
  }

  return normalized;
}

export function evaluateProductionConfig(input: ProductionConfigInput = {}): ProductionConfigReport {
  const isProd = input.isProduction ?? process.env.NODE_ENV === 'production';
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. SESSION_SECRET
  const sessionSecret = (input.sessionSecret ?? process.env.SESSION_SECRET ?? '').trim();
  let sessionSecretOk = true;
  let sessionSecretStatus: ReadinessChecks['sessionSecret']['status'] = 'ephemeral_dev';
  if (!sessionSecret) {
    if (isProd) {
      sessionSecretOk = false;
      sessionSecretStatus = 'missing_or_weak';
      errors.push('SESSION_SECRET environment variable must be configured in production (>= 32 characters).');
    } else {
      sessionSecretStatus = 'ephemeral_dev';
    }
  } else if (
    sessionSecret.length < 32 ||
    WEAK_SECRET_RE.test(sessionSecret) ||
    REPEATED_CHAR_RE.test(sessionSecret)
  ) {
    if (isProd) {
      sessionSecretOk = false;
      sessionSecretStatus = 'missing_or_weak';
      errors.push(
        'SESSION_SECRET must be at least 32 random characters in production and not a placeholder value.'
      );
    } else {
      sessionSecretStatus = 'configured';
    }
  } else {
    sessionSecretStatus = 'configured';
  }

  // 2. SITE_URL
  const siteUrlRaw = (input.siteUrl ?? process.env.SITE_URL ?? '').trim();
  let siteUrlOk = !isProd;
  let siteUrlProtocol: ReadinessChecks['siteUrl']['protocol'] = 'unset';
  if (!siteUrlRaw) {
    if (isProd) {
      siteUrlOk = false;
      errors.push('SITE_URL must be configured in production as an https:// URL.');
    }
  } else {
    try {
      const parsed = new URL(siteUrlRaw);
      if (parsed.protocol === 'https:') {
        siteUrlProtocol = 'https';
        siteUrlOk = true;
      } else if (parsed.protocol === 'http:') {
        siteUrlProtocol = 'http';
        if (isProd) {
          siteUrlOk = false;
          errors.push('SITE_URL must use https:// in production.');
        } else {
          siteUrlOk = true;
        }
      } else {
        siteUrlProtocol = 'invalid';
        siteUrlOk = false;
        if (isProd) errors.push('SITE_URL must use https:// protocol in production.');
      }
    } catch {
      siteUrlProtocol = 'invalid';
      siteUrlOk = false;
      if (isProd) errors.push('SITE_URL is not a valid URL.');
    }
  }

  // 3. Database persistence: DATABASE_URL or explicit ALLOW_SQLITE_IN_PRODUCTION=true
  const databaseUrl = (input.databaseUrl ?? process.env.DATABASE_URL ?? '').trim();
  const allowSqlite =
    input.allowSqliteInProduction ?? process.env.ALLOW_SQLITE_IN_PRODUCTION === 'true';
  const driver: 'postgres' | 'sqlite' = databaseUrl ? 'postgres' : 'sqlite';
  let storageOk = true;
  if (isProd && !databaseUrl) {
    if (allowSqlite) {
      warnings.push(
        'SQLite persistence enabled in production via ALLOW_SQLITE_IN_PRODUCTION=true; configure PostgreSQL DATABASE_URL for horizontal scaling.'
      );
    } else {
      storageOk = false;
      errors.push(
        'DATABASE_URL is required in production (or set ALLOW_SQLITE_IN_PRODUCTION=true explicitly for single-instance SQLite).'
      );
    }
  }

  // 4. TOTP encryption key if 2FA enabled
  const totpKey = (input.totpEncryptionKey ?? process.env.TOTP_ENCRYPTION_KEY ?? '').trim();
  const totpRequired =
    Boolean(input.totpFeatureEnabled) ||
    Boolean(input.anyStoredUserHasTotp) ||
    process.env.ENABLE_2FA === 'true' ||
    process.env.TOTP_ENABLED === 'true';
  let totpKeyOk = true;
  let totpKeyMode: ReadinessChecks['totpKey']['mode'] = totpKey
    ? 'dedicated'
    : sessionSecret
    ? 'derived_from_session'
    : 'unconfigured';

  if (isProd && totpKey) {
    if (totpKey.length < 32 || WEAK_SECRET_RE.test(totpKey) || REPEATED_CHAR_RE.test(totpKey)) {
      totpKeyOk = false;
      errors.push('TOTP_ENCRYPTION_KEY must be at least 32 random characters in production.');
    } else if (sessionSecret && totpKey === sessionSecret) {
      totpKeyOk = false;
      errors.push('TOTP_ENCRYPTION_KEY must differ from SESSION_SECRET in production.');
    }
  }
  if (isProd && totpRequired && !totpKey) {
    totpKeyOk = false;
    totpKeyMode = 'unconfigured';
    errors.push(
      'TOTP_ENCRYPTION_KEY must be configured in production when 2FA/TOTP is enabled.'
    );
  }

  // 5. SMTP config if signup/verification/reset flows requested
  const smtpConfigured = Boolean(input.smtpConfigured);
  const smtpFrom = (input.smtpFrom ?? process.env.SMTP_FROM ?? '').trim();
  const publicSignupEnabled =
    input.publicSignupEnabled ?? process.env.PUBLIC_SIGNUP_ENABLED === 'true';
  const emailFlowsRequested =
    input.explicitEmailFlowsRequested ?? process.env.EMAIL_FLOWS_ENABLED === 'true';
  let smtpOk = true;
  if (isProd && (publicSignupEnabled || emailFlowsRequested) && !smtpConfigured) {
    smtpOk = false;
    errors.push(
      'SMTP configuration (SMTP_URL or SMTP_HOST) is required when PUBLIC_SIGNUP_ENABLED=true or EMAIL_FLOWS_ENABLED=true in production.'
    );
  }
  if (isProd && (publicSignupEnabled || emailFlowsRequested) && smtpConfigured && !smtpFrom) {
    smtpOk = false;
    errors.push(
      'SMTP_FROM must be configured when PUBLIC_SIGNUP_ENABLED=true or EMAIL_FLOWS_ENABLED=true in production.'
    );
  }

  // 6. TRUST_PROXY explicit in production
  const trustProxyRaw = (input.trustProxyEnvRaw ?? process.env.TRUST_PROXY ?? '').trim();
  const trustProxyConfigured = input.trustProxy !== undefined || trustProxyRaw.length > 0;
  let trustProxyOk = true;
  if (isProd && !trustProxyConfigured) {
    trustProxyOk = false;
    errors.push(
      'TRUST_PROXY must be explicitly configured in production (e.g. "1", "true", or "false").'
    );
  }

  // 7. ADMIN_PASSCODE >= 16 chars if set
  const adminPasscode = (input.adminPasscode ?? process.env.ADMIN_PASSCODE ?? '').trim();
  const passcodeConfigured = adminPasscode.length > 0;
  const passcodeMeetsMinLength = !passcodeConfigured || adminPasscode.length >= 16;
  let adminPasscodeOk = true;
  if (isProd && !passcodeMeetsMinLength) {
    adminPasscodeOk = false;
    errors.push('ADMIN_PASSCODE must be at least 16 characters when configured in production.');
  }

  const conditionGuidesEnabled = resolveConditionGuidesEnabled(input.enableConditionGuides);

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    checks: {
      storage: {
        driver,
        allowSqliteInProduction: allowSqlite,
        ok: storageOk,
      },
      sessionSecret: {
        ok: sessionSecretOk,
        status: sessionSecretStatus,
      },
      siteUrl: {
        ok: siteUrlOk,
        protocol: siteUrlProtocol,
      },
      trustProxy: {
        ok: trustProxyOk,
        configured: trustProxyConfigured,
      },
      totpKey: {
        ok: totpKeyOk,
        mode: totpKeyMode,
      },
      smtp: {
        ok: smtpOk,
        configured: smtpConfigured,
        emailFlowsEnabled: smtpConfigured,
        publicSignupEnabled,
      },
      adminPasscode: {
        ok: adminPasscodeOk,
        configured: passcodeConfigured,
        meetsMinLength: passcodeMeetsMinLength,
      },
      conditionGuides: {
        enabled: conditionGuidesEnabled,
      },
    },
  };
}

export function assertProductionStartupConfig(input: ProductionConfigInput = {}): ProductionConfigReport {
  const report = evaluateProductionConfig(input);
  const isProd = input.isProduction ?? process.env.NODE_ENV === 'production';
  if (isProd && !report.ok) {
    throw new Error(`Production startup configuration invalid:\n- ${report.errors.join('\n- ')}`);
  }
  return report;
}
