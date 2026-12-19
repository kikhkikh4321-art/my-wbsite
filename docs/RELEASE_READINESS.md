# MIZANUTRA — Pre-Publication Release Readiness Report

> **CRITICAL HONESTY & SCOPE STATEMENT**
> Automated engineering checks passing does **NOT** make MIZANUTRA ready for medical or clinical use.
> Clinical readiness remains **BLOCKED (NO-GO)** until qualified Algerian clinicians, nutrition researchers, and reviewers sign off every clinical item below.

---

## Section A — Architecture (Static GitHub Pages Edition)

- **Hosting**: 100% static frontend-only SPA (`vite build` → `./dist`) deployed via GitHub Pages (`actions/deploy-pages`).
- **Routing**: Hash-based SPA routing (`#/...`) with `public/404.html` fallback and relative `./` asset base.
- **User Storage**: Daily Meal Diary, saved recipes, experience selection, language, and theme are stored locally in the browser (`localStorage`) on the current device only.
- **Data Governance**: Content and datasets in `src/data/` are updated directly by the site owner.

---

## Section B — Human & Clinical Blockers (NO-GO for Medical / Clinical Launch)

| Blocker | Current State | Required Human Owner & Resolution |
| :--- | :--- | :--- |
| **1. Expert Reviewer Allow-List (`src/data/reviewers.ts`)** | **0** registered reviewers | Add real credentialed Algerian physicians / registered dietitians in `src/data/reviewers.ts`. |
| **2. Condition Guide Clinical Sign-Off** | All **15** guides remain `draft_pending_clinical_review` | Clinical endocrinology, nephrology, gastroenterology, and dietetics review and sign-off. |
| **3. Primary Clinical Guideline Verification** | **0** sources marked `verified: true` | Verify exact edition, year, title, and stable official URLs for every cited organization in `docs/DISEASE_GUIDES_TODO.md`. |
| **4. Unconfirmed FDC Food Specifications** | Foods flagged `specificationConfirmed: false` | Resolve specification mismatches tracked in `docs/DATA_REVIEW_TODO.md`. |
| **5. Research-Needed & Renal Mineral Gaps** | `research_needed` records masked publicly as `Unavailable` | Source primary Algerian lab assays or validated nutrient data before public release of nutrient values. |
| **6. Legal & Medical Disclaimer Review** | Draft informational disclaimers only | Qualified legal/regulatory review of medical liability notices and terms of use. |
