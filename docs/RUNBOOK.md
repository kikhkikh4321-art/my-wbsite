# MIZANUTRA — Production Operations & Maintenance Runbook

This runbook documents how to run, verify, monitor, back up, audit, and maintain MIZANUTRA in local development, staging, and production deployments.

---

## 1. Architecture & Runtime Overview

- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 (Vite 8), statically SEO-prerendered into `dist/` by `scripts/prerender-seo.ts`.
- **Backend API**: Express 4 (`server/app.ts` + root `server.ts`), serving `/api/*`, security headers (`helmet`), explicit CORS origins, rate limiting, and production static routes (`server/staticHandler.ts`) with true HTTP `404` on unknown routes.
- **Persistence**: Dual store (`server/store.ts`):
  - **SQLite** (`node:sqlite` / `server/stores/sqliteStore.ts`) in development, or in production **only** when `ALLOW_SQLITE_IN_PRODUCTION=true` is explicitly configured.
  - **PostgreSQL** (`pg` / `server/stores/postgresStore.ts`) activated whenever `DATABASE_URL` is configured (required by default in `NODE_ENV=production`).
- **Release Safety Defaults**:
  - `PUBLIC_SIGNUP_ENABLED` defaults to `false`.
  - `ENABLE_CONDITION_GUIDES` defaults to **`false` in `NODE_ENV=production`** (since the 15 condition dietary guides remain in `draft_pending_clinical_review` awaiting human clinical review). When disabled, `/conditions` and `/api/conditions/*` return `404`, navigation/search omit the module, and `sitemap.xml` / prerendered HTML exclude `/conditions`.

---

## 2. Environment Configuration & Fail-Fast Production Checks

In `NODE_ENV=production`, `assertProductionStartupConfig()` (`server/releaseConfig.ts`) fails fast before binding port 3000 if required guards are missing or weak:

| Variable | Required in Production? | Purpose & Validation Rule |
| :--- | :--- | :--- |
| `SESSION_SECRET` | **Yes** | `>= 32` non-placeholder characters; signs HMAC session tokens and derives HKDF keys |
| `SITE_URL` | **Yes** (`https://...`) | Canonical origin used for SEO builds (`scripts/generate-seo.ts`, `scripts/prerender-seo.ts`), `sitemap.xml`, `robots.txt`, and server canonical checks. Missing/non-https values fail the build and production startup |
| `DATABASE_URL` | **Yes** (unless `ALLOW_SQLITE_IN_PRODUCTION=true`) | PostgreSQL connection string (`postgres://...`) |
| `ALLOW_SQLITE_IN_PRODUCTION` | Explicit opt-in (`false` default) | Must be set to `"true"` intentionally for single-instance SQLite in production |
| `TRUST_PROXY` | **Yes** | Must be explicitly configured (e.g. `"1"`, `"true"`, or `"false"`) so IP rate limiting behaves predictably |
| `ADMIN_PASSCODE` | Required if passcode login used | Must be `>= 16` characters when set in production |
| `ENABLE_CONDITION_GUIDES` | Optional (`false` in production) | Keep `false` until human clinical review & source verification in `docs/DISEASE_GUIDES_TODO.md` are completed |
| `TOTP_ENCRYPTION_KEY` | Required when 2FA/TOTP is active | `>= 32` random characters, strictly distinct from `SESSION_SECRET` |
| `PUBLIC_SIGNUP_ENABLED` | Optional (`false` default) | Enables `/api/auth/register`; requires SMTP in production |
| `EMAIL_FLOWS_ENABLED` | Optional (`false` default) | Enables verification / password reset emails; requires SMTP in production |
| `SMTP_URL` / `SMTP_HOST` | Required when signup or email flows enabled | Transactional email transport configuration |
| `APP_URL` / `CORS_ALLOWED_ORIGINS` | Recommended | Explicit browser origin allow-list and email callback base URL |
| `PORT` | Optional (`3000`) | HTTP listen port |
| `DATABASE_SSL` | Optional | `false \| true \| require \| no-verify` |
| `SQLITE_PATH` | Optional (`.data/mizanutra.sqlite`) | Local SQLite store file path |
| `BACKUP_DIR` | Optional (`.data/backups`) | Directory for `POST /api/admin/backup` snapshots |
| `LOG_LEVEL` | Optional (`info`, `error` in tests) | `debug \| info \| warn \| error \| silent` |
| `SENTRY_DSN` / `SENTRY_ENVIRONMENT` / `SENTRY_RELEASE` | Optional | Enables PII-scrubbed server-side exception tracking |

---

## 3. Data Persistence, Backups & Legacy Split-ID Quarantine

### Explicit Backups
Authenticated admins can create an immediate timestamped backup snapshot via `POST /api/admin/backup` (also exposed in the `/admin` UI). Backups are stored under `BACKUP_DIR` (`.data/backups` by default).

### Migrating SQLite / JSON → PostgreSQL
When moving to Cloud SQL or another hosted PostgreSQL database:
1. Export/backup the SQLite database file first.
2. Set `DATABASE_URL` in the environment.
3. Run:
   ```bash
   npm run migrate:db
   ```
   `server/scripts/migrate-db.ts` merges baseline custom dishes, foods, approvals, nutrition overrides, condition guide overrides, feedback reports, diaries, and named user/admin accounts idempotently.

### Legacy Split Condition Item Quarantine (`1 -> many`)
When stored overrides reference a pre-split bundled item ID (`DISEASE_ITEM_SPLITS_1_TO_MANY` in `src/data/diseaseGuideIdMap.ts`) or an unknown item ID:
- **1 -> 1 renames** auto-migrate to the new ID.
- **1 -> many splits** are **never auto-applied** onto split children; instead they are moved to `legacyNeedsReReview` and logged as `LEGACY_OVERRIDE_QUARANTINED`.
- Admins review quarantined overrides inside the `/admin` Condition Guides tab and dismiss each entry (`DELETE /api/admin/conditions/:id/legacy-overrides/:legacyKey`) once re-applied per specific child food.

---

## 4. Administrator & Reviewer Governance

### Creating a Named Admin Account
```bash
npm run create-admin -- --email editor@institution.dz --name "Dr. Name" --reviewer-id <id-from-reviewers-ts>
```
- **Expert Reviewers Allow-List**: Real human reviewers must be registered explicitly in `src/data/reviewers.ts`. Never fabricate reviewer IDs, dates, or institutional credentials.
- **Unresolved Data & Clinical Backlogs**: See `docs/DATA_REVIEW_TODO.md`, `docs/DISEASE_GUIDES_TODO.md`, and `docs/RELEASE_READINESS.md`.

### Two-Factor Authentication (TOTP) Recovery
Named admins should configure `TOTP_ENCRYPTION_KEY` in production and enroll TOTP in `/admin`. During setup, 8 single-use recovery codes are displayed once and hashed at rest.

---

## 5. Observability, Structured Logging & Sentry Scrubbing

- **Request Correlation**: Every HTTP response returns `X-Request-Id` (`crypto.randomUUID()`), matching `requestId` in structured JSON logs and Sentry events.
- **PII Scrubbing (`server/telemetry.ts`)**: `scrubSensitiveData()` recursively redacts keys such as `email`, `contactEmail`, `actorEmail`, `password`, `passcode`, `token`, `authorization`, `cookie`, `totpSecret`, `totpRecoveryHashes`, `recoveryCode`, and `sessionSecret`.
- **Health Check**: `GET /api/health` returns storage driver health (`200` healthy, `503` degraded).
- **Operational Metrics**: `GET /api/admin/metrics` (admin-only, `Cache-Control: no-store`) returns zero-PII operational counters.

---

## 6. Verification & Release Checklist

Run the full verification and release-readiness pipeline before any tag or deployment:

```bash
npm ci
npm run lint
npm test
npm run validate:data
npm run crosscheck:data
npm run release:check
SITE_URL=https://mizanutra.dz NODE_ENV=production npm run build
npm run test:e2e
```

`npm run release:check` evaluates technical gates and writes `docs/RELEASE_READINESS.md`, explicitly distinguishing passing **Technical Readiness** from blocking **Human & Clinical Launch Blockers**.

CI (`.github/workflows/ci.yml`) runs two stages:
1. `verify`: `npm ci`, `npm audit --omit=dev --audit-level=high`, `npm run lint`, `npm run crosscheck:data`, `npm run validate:data`, `npm test`, `SITE_URL=https://example.org NODE_ENV=production STRICT_SITE_URL=1 npm run build`.
2. `e2e`: installs headless Chromium and runs `npm run test:e2e`.

---

## 7. Secret Rotation & Incident Response

1. **Rotate `SESSION_SECRET`**: Replace `SESSION_SECRET` with a fresh `>= 32` byte random string and restart the server. Configure an explicit `TOTP_ENCRYPTION_KEY` before rotating `SESSION_SECRET` if admin TOTP secrets were previously encrypted using HKDF derivation.
2. **Rotate `ADMIN_PASSCODE`**: Update `ADMIN_PASSCODE` (>= 16 chars) and restart; revoke active sessions via `/api/auth/logout`.
3. **Database Corruption / Bad Override**: Restore the most recent file from `BACKUP_DIR` (or managed PostgreSQL point-in-time recovery) and restart the service.
