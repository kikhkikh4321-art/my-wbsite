# MIZANUTRA — Algerian Clinical Nutrition & Food Encyclopedia Platform

**MIZANUTRA** (*Where Food Meets Science*) is a trilingual (**English / French / Arabic with full RTL**) Algerian clinical nutrition and culinary composition platform.

---

## ملخص بالعربية (Arabic Summary)

**ميزانوترا (MIZANUTRA)** منصة علمية جزائرية ثلاثية اللغات (العربية، الفرنسية، الإنجليزية) متخصصة في التغذية السريرية وموسوعة الأطباق والمكونات الغذائية الجزائرية:
- قيم غذائية لكل 100 غرام ولكل حصة معيارية مع الفصل التام بين الغذاء النيء والمطبوخ.
- عرض البيانات غير الموثقة أو غير المقاسة كـ **«غير متوفر»** (وليس صفراً أبداً).
- 12 حاسبة تغذوية سريرية للبالغين (مؤشر كتلة الجسم، معدل الأيض الأساسي، السعرات، البروتين، الفوسفور/الصوديوم/البوتاسيوم، إلخ) مع تنبيهات طبية واضحة.
- واجهة تحكّم إدارية محمية بخادم Express وقابلية التشغيل بقاعدة SQLite محلياً أو PostgreSQL للإنتاج السحابي.

---

## Architecture Overview

- **Frontend (`/src`)**: React 19, Vite 8, Tailwind CSS v4, TypeScript, code-split lazy views, self-hosted `@fontsource/*` fonts (including *IBM Plex Sans Arabic*), responsive multi-width `.avif`/`.webp` assets, and dark/light theme support.
- **Backend (`/server` & `/server.ts`)**: Express API server with Helmet security headers, `trust proxy`-backed rate limiting, Zod schema validation, async scrypt password hashing, HMAC-SHA256 bearer sessions, `ADMIN_PASSCODE` and named admin login, graceful `SIGTERM`/`SIGINT` shutdown, and dual persistence (**SQLite** via `node:sqlite` by default, or **PostgreSQL** via `pg` when `DATABASE_URL` is configured).
- **Nutrition & Validation (`/src/data`, `/src/utils`, `/scripts`)**: Verified USDA FDC / CIQUAL datasets, Glycemic Load calculations strictly tied to cited GI measurements, clinical mineral tiers (WHO Sodium limits, K/P thresholds), automated schema + Atwater consistency validator (`npm run validate:data`), and FDC cross-check script (`npm run crosscheck:data`).

---

## Nutrition Data Policy

1. **Missing Nutrients = `null` -> "Unavailable"**: Missing or unmeasured nutrients are never replaced with `0`.
2. **Data Origin Badges**: Every dish and food distinguishes `reference_table`, `laboratory_measured`, `ingredient_calculated`, `estimated`, and `research_needed`.
3. **Expert Review Verification**: Records without a verified entry in `src/data/reviewers.ts` display a neutral *"Not yet expert-reviewed"* status.
4. **Clinical Disclaimer**: Educational reference only; not a substitute for individualized medical or dietetic consultation.

---

## Setup & Local Development

```bash
npm install
npm run dev
```

Only **`ADMIN_PASSCODE`** and **`SESSION_SECRET`** are needed to start the app (and in development `SESSION_SECRET` falls back automatically). All other variables are optional with safe built-in defaults, and the server listens on **port 3000** (`http://localhost:3000`).

---

## Environment Variables

| Variable | Required? | Default / Notes |
| --- | --- | --- |
| `ADMIN_PASSCODE` | Yes (for admin passcode login) | Server-side passcode protecting `/admin` and `/api/admin/*` |
| `SESSION_SECRET` | Yes in production | HMAC-SHA256 signing secret (`>=32` random chars) |
| `DATABASE_URL` | Optional | PostgreSQL connection string (`postgres://...`); switches storage driver from SQLite to PostgreSQL |
| `DATABASE_SSL` | Optional | `require`, `true`, `no-verify`, or `false` |
| `SQLITE_PATH` | Optional | `.data/mizanutra.sqlite` (used when `DATABASE_URL` is unset) |
| `BACKUP_DIR` | Optional | `.data/backups` |
| `PORT` | Optional | `3000` |
| `TRUST_PROXY` | Optional | `1` |
| `APP_URL`, `CORS_ALLOWED_ORIGINS` | Optional | Same-origin allowed automatically |
| `SITE_URL` | Required in CI / strict production builds (`CI=true` or `STRICT_SITE_URL=1`) | Base canonical URL for sitemap, robots.txt, and SEO prerendering (warns and defaults to `http://localhost:3000` when unset outside CI) |
| `LOG_LEVEL` | Optional | `info` (`error` in tests) |

---

## Useful Commands

- **Type-check (`tsc --noEmit`)**: `npm run lint`
- **Validate all nutrition records**: `npm run validate:data`
- **Cross-check USDA FDC references**: `npm run crosscheck:data`
- **Run unit, security & storage tests**: `npm test`
- **Create named administrator**: `npm run create-admin`
- **Migrate JSON or SQLite to PostgreSQL**:
  ```bash
  # From legacy JSON into active store (SQLite or PostgreSQL when DATABASE_URL is set)
  npm run migrate:db -- --source .data/mizanutra-db.json

  # From SQLite to PostgreSQL
  DATABASE_URL="postgres://user:pass@host:5432/mizanutra" npm run migrate:db -- --source-sqlite .data/mizanutra.sqlite
  ```
- **Generate SEO sitemap (`public/sitemap.xml`)**: `npm run generate:seo`
- **Build production bundle & PWA service worker**: `NODE_ENV=production SITE_URL=https://mizanutra.dz npm run build`
- **Run production server**: `NODE_ENV=production npm start`

---

## Docker & Cloud Run Deployment

1. **Build and run locally with Docker**:
   ```bash
   docker build -t mizanutra .
   docker run -p 3000:3000 \
     -e NODE_ENV=production \
     -e ADMIN_PASSCODE="your-strong-passcode" \
     -e SESSION_SECRET="$(openssl rand -hex 32)" \
     -e DATABASE_URL="postgres://..." \
     mizanutra
   ```
2. **Persistence Note for Cloud Run**: Because Cloud Run container disks are ephemeral, use **PostgreSQL (`DATABASE_URL`)** (e.g. Cloud SQL for PostgreSQL, Neon, or Supabase) so admin edits, users, and audit logs survive container restarts and new revisions. If `DATABASE_URL` is omitted, the app falls back to SQLite (`.data/mizanutra.sqlite`).
3. **Graceful Shutdown**: The server traps `SIGTERM` and `SIGINT`, drains open HTTP connections, and calls `store.close()` before exiting.
