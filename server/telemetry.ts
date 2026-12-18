import crypto from 'node:crypto';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

const LOG_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 99,
};

const SENSITIVE_KEY_PATTERN =
  /^(email|contactemail|actoremail|password|newpassword|currentpassword|passwordhash|passcode|token|authtoken|verificationtoken|verificationtokenhash|passwordresettoken|passwordresettokenhash|authorization|cookie|set-cookie|x-auth-token|totpsecret|totpcode|totprecoveryhashes|recoverycode|secret|sessionsecret|totpencryptionkey|apikey|sentrydsn|dsn|privatekey)$/i;

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;

export function getConfiguredLogLevel(): LogLevel {
  const raw = (process.env.LOG_LEVEL ?? '').trim().toLowerCase();
  if (raw === 'debug' || raw === 'info' || raw === 'warn' || raw === 'error' || raw === 'silent') {
    return raw;
  }
  return process.env.NODE_ENV === 'test' ? 'error' : 'info';
}

export function redactInlinePiiString(value: string): string {
  return value.replace(BEARER_PATTERN, 'Bearer [REDACTED]').replace(EMAIL_PATTERN, '[REDACTED_EMAIL]');
}

export function scrubSensitiveData(
  value: unknown,
  seen: WeakSet<object> = new WeakSet(),
  depth = 0
): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactInlinePiiString(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'bigint') return value.toString();
  if (depth > 8) return '[TRUNCATED]';

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactInlinePiiString(value.message),
      stack: value.stack ? redactInlinePiiString(value.stack) : undefined,
    };
  }

  if (Array.isArray(value)) {
    return value.map((item) => scrubSensitiveData(item, seen, depth + 1));
  }

  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (seen.has(obj)) return '[CIRCULAR]';
    seen.add(obj);

    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj)) {
      const normalizedKey = key.replace(/[^a-zA-Z0-9-]/g, '');
      if (SENSITIVE_KEY_PATTERN.test(key) || SENSITIVE_KEY_PATTERN.test(normalizedKey)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = scrubSensitiveData(val, seen, depth + 1);
      }
    }
    return out;
  }

  return String(value);
}

export function logStructuredEvent(
  level: Exclude<LogLevel, 'silent'>,
  payload: Record<string, unknown>
): void {
  const threshold = getConfiguredLogLevel();
  if (LOG_WEIGHT[level] < LOG_WEIGHT[threshold]) return;
  const scrubbed = scrubSensitiveData(payload) as Record<string, unknown>;
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    service: 'mizanutra-api',
    ...scrubbed,
  });
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export interface MetricsSnapshot {
  startedAt: string;
  uptimeSeconds: number;
  httpRequestsTotal: number;
  httpRequestsByStatusClass: {
    '2xx': number;
    '3xx': number;
    '4xx': number;
    '5xx': number;
  };
  authFailuresTotal: number;
  rateLimitedTotal: number;
  serverErrorsTotal: number;
  feedbackSubmissionsTotal: number;
}

export interface MetricsRegistry {
  recordHttpResponse: (params: { method: string; path: string; status: number }) => void;
  recordFeedbackSubmission: () => void;
  snapshot: () => MetricsSnapshot;
}

export function createMetricsRegistry(): MetricsRegistry {
  const startedAtMs = Date.now();
  const startedAt = new Date(startedAtMs).toISOString();
  let httpRequestsTotal = 0;
  const statusClasses = {
    '2xx': 0,
    '3xx': 0,
    '4xx': 0,
    '5xx': 0,
  };
  let authFailuresTotal = 0;
  let rateLimitedTotal = 0;
  let serverErrorsTotal = 0;
  let feedbackSubmissionsTotal = 0;

  return {
    recordHttpResponse({ path, status }) {
      httpRequestsTotal += 1;
      if (status >= 500) {
        statusClasses['5xx'] += 1;
        serverErrorsTotal += 1;
      } else if (status >= 400) {
        statusClasses['4xx'] += 1;
      } else if (status >= 300) {
        statusClasses['3xx'] += 1;
      } else if (status >= 200) {
        statusClasses['2xx'] += 1;
      }

      if (status === 429) {
        rateLimitedTotal += 1;
      }
      if (
        (status === 401 || status === 403) &&
        (path.startsWith('/api/auth') || path.startsWith('/api/admin') || path.startsWith('/api/diary'))
      ) {
        authFailuresTotal += 1;
      }
    },
    recordFeedbackSubmission() {
      feedbackSubmissionsTotal += 1;
    },
    snapshot(): MetricsSnapshot {
      return {
        startedAt,
        uptimeSeconds: Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000)),
        httpRequestsTotal,
        httpRequestsByStatusClass: { ...statusClasses },
        authFailuresTotal,
        rateLimitedTotal,
        serverErrorsTotal,
        feedbackSubmissionsTotal,
      };
    },
  };
}

export interface ParsedSentryDsn {
  endpointUrl: string;
  publicKey: string;
  projectId: string;
}

export function parseSentryDsn(rawDsn: string | undefined): ParsedSentryDsn | null {
  const trimmed = (rawDsn ?? '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const publicKey = parsed.username;
    const pathSegments = parsed.pathname.split('/').filter(Boolean);
    const projectId = pathSegments.pop();
    if (!publicKey || !projectId || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
      return null;
    }
    const basePath = pathSegments.length > 0 ? `/${pathSegments.join('/')}` : '';
    const endpointUrl = `${parsed.protocol}//${parsed.host}${basePath}/api/${projectId}/store/`;
    return { endpointUrl, publicKey, projectId };
  } catch {
    return null;
  }
}

export type SentryTransport = (url: string, init: RequestInit) => Promise<Response>;

export interface SentryReporter {
  isConfigured: boolean;
  captureException: (
    err: unknown,
    context?: { requestId?: string; method?: string; path?: string; extra?: Record<string, unknown> }
  ) => Promise<boolean>;
}

export function createSentryReporter(options?: {
  dsn?: string;
  environment?: string;
  release?: string;
  transport?: SentryTransport;
}): SentryReporter {
  const parsed = parseSentryDsn(options?.dsn ?? process.env.SENTRY_DSN);
  const environment =
    (options?.environment ?? process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development').trim() ||
    'development';
  const release = (options?.release ?? process.env.SENTRY_RELEASE ?? '').trim() || undefined;
  const transport: SentryTransport = options?.transport ?? ((url, init) => fetch(url, init));

  if (!parsed) {
    return {
      isConfigured: false,
      async captureException() {
        return false;
      },
    };
  }

  return {
    isConfigured: true,
    async captureException(err, context = {}) {
      const eventId = crypto.randomUUID().replace(/-/g, '');
      const errObj = err instanceof Error ? err : new Error(typeof err === 'string' ? err : 'Unexpected server error');
      const payload = scrubSensitiveData({
        event_id: eventId,
        timestamp: new Date().toISOString(),
        level: 'error',
        platform: 'node',
        server_name: 'mizanutra-api',
        environment,
        ...(release ? { release } : {}),
        tags: {
          service: 'mizanutra-api',
          ...(context.requestId ? { request_id: context.requestId } : {}),
        },
        request: context.method || context.path
          ? {
              method: context.method,
              url: context.path,
            }
          : undefined,
        exception: {
          values: [
            {
              type: errObj.name || 'Error',
              value: redactInlinePiiString(errObj.message || 'Unexpected error'),
            },
          ],
        },
        extra: context.extra ? scrubSensitiveData(context.extra) : undefined,
      });

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      timer.unref?.();
      try {
        const res = await transport(parsed.endpointUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=mizanutra-api/1.0, sentry_key=${parsed.publicKey}`,
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
