# MIZANUTRA — Algerian Clinical Nutrition & Food Encyclopedia Platform

**MIZANUTRA** (*Where Food Meets Science*) is a trilingual (**English / French / Arabic with full RTL**) Algerian clinical nutrition and culinary composition platform.

---

## ملخص بالعربية (Arabic Summary)

**ميزانوترا (MIZANUTRA)** منصة علمية جزائرية ثلاثية اللغات (العربية، الفرنسية، الإنجليزية) متخصصة في التغذية السريرية وموسوعة الأطباق والمكونات الغذائية الجزائرية:
- قيم غذائية لكل 100 غرام ولكل حصة معيارية مع الفصل التام بين الغذاء النيء والمطبوخ.
- عرض البيانات غير الموثقة أو غير المقاسة كـ **«غير متوفر»** (وليس صفراً أبداً).
- 12 حاسبة تغذوية سريرية (مؤشر كتلة الجسم للبالغين، معدل الأيض الأساسي، السعرات، البروتين، الفوسفور/الصوديوم/البوتاسيوم، إلخ) مع تنبيهات طبية واضحة.
- واجهة تحكّم إدارية محمية بخادم Express والمصادقة الثنائية TOTP وتسجيل الدخول المنفصل.

---

## Architecture Overview

- **Frontend (`/src`)**: React 19, Vite 8, Tailwind CSS v4, TypeScript, code-split lazy views, self-hosted `@fontsource/*` fonts (including *IBM Plex Sans Arabic*), responsive multi-width `.avif`/`.webp` assets, and dark/light theme support.
- **Backend (`/server` & `/server.ts`)**: Express API server with Helmet security headers, `trust proxy`-backed rate limiting, Zod schema validation, scrypt password hashing, HMAC-SHA256 bearer sessions, `ADMIN_PASSCODE` admin login, and a single zero-config **SQLite** store (`node:sqlite` at `.data/mizanutra.sqlite`). Email verification, SMTP, and TOTP 2FA are currently disabled.
- **Nutrition & Validation (`/src/data`, `/src/utils`, `/scripts`)**: Verified USDA FDC / CIQUAL datasets, Glycemic Load calculations strictly tied to cited GI measurements, clinical mineral tiers (WHO Sodium limits, K/P thresholds), and an automated schema + Atwater consistency validator (`npm run validate:data`).

---

## Nutrition Data Policy

1. **Missing Nutrients = `null` -> "Unavailable"**: Missing or unmeasured nutrients are never replaced with `0`.
2. **Data Origin Badges**: Every dish and food distinguishes `laboratory_measured`, `ingredient_calculated`, `estimated`, and `research_needed`, along with `reviewedAt`, `reviewedBy`, and clickable reference URLs when verified.
3. **Clinical Disclaimer**: Educational reference only; not a substitute for individualized medical or dietetic consultation.

---

## Setup & Local Development

```bash
npm install
npm run dev
```

Only **`ADMIN_PASSCODE`** and **`SESSION_SECRET`** are needed to start the app (and in development `SESSION_SECRET` even falls back automatically). All other variables are optional with safe built-in defaults, and the server listens on **port 3000** (`http://localhost:3000`).

---

## Environment Variables

| Variable | Required? | Default / Notes |
| --- | --- | --- |
| `ADMIN_PASSCODE` | Yes (for admin login) | Server-side passcode protecting `/admin` and `/api/admin/*` |
| `SESSION_SECRET` | Yes in production | HMAC-SHA256 signing secret (`>=32` random chars) |
| `PORT` | Optional | `3000` |
| `SQLITE_PATH` | Optional | `.data/mizanutra.sqlite` |
| `TRUST_PROXY` | Optional | `1` |
| `APP_URL`, `CORS_ALLOWED_ORIGINS` | Optional | Same-origin allowed automatically |
| `LOG_LEVEL` | Optional | `info` (`error` in tests) |

---

## Useful Commands

- **Type-check (`tsc --noEmit`)**: `npm run lint`
- **Validate all nutrition records**: `npm run validate:data`
- **Run unit, security & storage tests**: `npm test`
- **Generate SEO sitemap (`public/sitemap.xml`)**: `npm run generate:seo`
- **Run Playwright CLI E2E smoke test**: `npm run test:e2e`
- **Build production bundle & PWA service worker**: `npm run build`
- **Run production server**: `NODE_ENV=production npm start`

---

## Production & Cloud Run Deployment Note

- **Active Data Store (`SQLite`)**: `.data/mizanutra.sqlite` runs locally inside the app container without external database setup, preserving all records during preview/local restarts.
- **Important for Cloud Run**: Because Cloud Run container disks are **ephemeral** (local files reset when an instance restarts, scales to zero, or deploys a new revision), SQLite alone will **not** retain user changes across Cloud Run redeploys/restarts. To keep data permanently after publishing to Cloud Run, connect a managed cloud database (**Cloud SQL PostgreSQL** or **Firestore** / Cloud Run GCS volume mount) and set `ADMIN_PASSCODE` and `SESSION_SECRET` as Cloud Run secret/env variables.

