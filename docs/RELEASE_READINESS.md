# MIZANUTRA — Pre-Publication Release Readiness Report

Generated automatically by `npm run release:check` on `2026-12-19T18:37:15.421Z`.

> **CRITICAL HONESTY & SCOPE STATEMENT**
> Automated engineering checks passing does **NOT** make MIZANUTRA ready for medical or clinical use.
> Clinical readiness remains **BLOCKED (NO-GO)** until qualified Algerian clinicians, nutrition researchers, legal/DPO reviewers, and infrastructure operators sign off every item in Section B below.

---

## Section A — Technical & Engineering Readiness (Automated Checks)

**Status:** **PASS** (all automated technical checks succeeded)

| Check ID | Gate / Control | Status | Details |
| :--- | :--- | :---: | :--- |
| `DATA_VALIDATION` | Catalog & Condition Guide Validation (0 errors) | PASS | 62 dishes, 60 foods, 15 guides; 0 error(s), 97 warning(s) |
| `NO_FABRICATED_CLINICAL_SIGNOFF` | Honest Draft / Zero-Fabrication Policy Enforced | PASS | EXPERT_REVIEWERS=0, catalogReviewed=0, guidesClinicallyReviewed=0/15, verifiedSources=0/33 |
| `PROD_FAIL_FAST_GUARDS` | Production Startup Fail-Fast Config & SITE_URL Enforcement | PASS | Invalid prod rejected 6 misconfigs; missing SITE_URL threw=true; valid prod ok=true |
| `CONDITION_GUIDES_KILL_SWITCH` | Condition Guides Visible by Default (Draft Banner) with Explicit Off Switch | PASS | resolveConditionGuidesEnabled() in NODE_ENV=production: unset => true; ENABLE_CONDITION_GUIDES=false => false |
| `SPLIT_ID_MIGRATION_MAP` | Legacy Condition Item Split Quarantine Map | PASS | 0 auto-migrated 1->1 renames, 142 quarantined 1->many splits |

### Live Catalog & Guide Telemetry Snapshot
- **Catalog Size:** 122 total records (62 dishes, 60 foods)
- **Origin Distribution:**
  - `reference_table`: 48
  - `ingredient_calculated`: 5
  - `estimated`: 59
  - `research_needed` (masked as `Unavailable` publicly): 10
  - `laboratory_measured`: 0
- **Dishes Documentation:** weighed recipes 5/62 (8.1%), explicit salt assumptions 5/62 (8.1%), sodium min–max ranges 5/62 (8.1%)
- **Renal Mineral Completeness:** public potassium available on 112/122 records (10 masked/null); public phosphorus available on 112/122 records (10 masked/null)
- **Condition Dietary Guides:** 15 total guides (15 in `draft_pending_clinical_review`, 0 clinically reviewed); 0/33 guideline sources verified; 15/15 with Ramadan guidance or explicit not-applicable rationale; 513/608 items linked to a catalog `foodId`/`dishId`

---

## Section B — Human, Clinical & Operational Blockers (NO-GO for Medical / Clinical Launch)

| Blocker | Current State | Required Human Owner & Resolution |
| :--- | :--- | :--- |
| **1. Expert Reviewer Allow-List (`src/data/reviewers.ts`)** | **0** registered reviewers | Add real credentialed Algerian physicians / registered dietitians and link admin accounts (`reviewerId`). |
| **2. Condition Guide Clinical Sign-Off** | **15/15** guides remain `draft_pending_clinical_review` | Clinical endocrinology, nephrology, gastroenterology, and dietetics review + sign-off before enabling `ENABLE_CONDITION_GUIDES=true` in production. |
| **3. Primary Clinical Guideline Verification** | **0/33** sources marked `verified: true` | Verify exact edition, year, title, and stable official URLs for every cited organization in `docs/DISEASE_GUIDES_TODO.md`. |
| **4. Unconfirmed FDC Food Specifications** | **13** foods flagged `specificationConfirmed: false` | Resolve mismatches such as `green-olives-brined` (currently linked to USDA #169094 ripe canned olives), `frik-wheat-raw`, `whole-wheat-couscous-cooked`, `ghars-date-paste`, and proxy items tracked in `docs/DATA_REVIEW_TODO.md`. |
| **5. Estimated Dishes & Salt Assumptions** | **57** dishes lack weighed ingredients; **59** records marked `estimated` | Weigh regional recipes + cooked yields and document household vs restaurant salt assumptions (`nutrientRanges.sodiumMg`). |
| **6. Research-Needed & Renal Mineral Gaps** | **10** records masked `research_needed`; **10** records missing K/P publicly | Source primary Algerian lab assays or validated nutrient data for `raib-fermented-milk`, `klila-dried-cheese`, `gueddid-dried-meat`, `zviti-bousaadi`, `taguella-hoggar`, etc. |
| **7. Legal, Medical Disclaimer & Law 18-07 DPO Review** | Draft informational disclaimers only | Qualified legal/regulatory review of medical liability notices, privacy policy, Law 18-07 data handling, and terms of use. |
| **8. Production Domain & Origin Config** | Requires target environment values | Set canonical `SITE_URL=https://...`, `APP_URL`, and `CORS_ALLOWED_ORIGINS` for the live domain. |
| **9. Hosted PostgreSQL & Backup/Restore Drill** | Local SQLite default in dev | Provision managed PostgreSQL (`DATABASE_URL`), run `npm run migrate:db`, and verify a full backup + restore drill. |
| **10. Secrets, 2FA Key & SMTP Provisioning** | Dev defaults only | Generate production `SESSION_SECRET` (>=32 chars), `ADMIN_PASSCODE` (>=16 chars), dedicated `TOTP_ENCRYPTION_KEY`, and configure SMTP if `PUBLIC_SIGNUP_ENABLED=true` or `EMAIL_FLOWS_ENABLED=true`. |
| **11. Independent Pre-Launch Audit** | Not yet signed off externally | Final independent security + clinical governance audit prior to public medical announcement. |

---

## Decision Matrix
- **Engineering / Staging Build Gate:** PASS — safe for technical staging with `ENABLE_CONDITION_GUIDES=false`
- **Public Medical / Clinical Launch Gate:** **NO-GO** — blocked on human clinical, data-verification, legal, and production-operations sign-offs in Section B.
