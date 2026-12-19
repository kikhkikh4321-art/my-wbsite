# Disease Nutrition Guides — Clinical Review Status

> **Notice**: This document reflects the exact static repository state (`src/data/diseaseGuidesPart1.ts`, `src/data/diseaseGuidesPart2.ts`, and `src/data/reviewers.ts`). No reviewer identity, date, or endorsement is fabricated.

- **Total condition guides**: 15
- **Allow-listed expert reviewers (`src/data/reviewers.ts`)**: 0
- **Clinically signed-off guides**: 0 / 15

## Guide Inventory & Bucket Counts

| ID | Condition (EN) | Category | Variants | Allowed | Moderate | Avoid | Evidence Status | Sources |
|---|---|---|---|---:|---:|---:|---|---|
| `type-2-diabetes` | Type 2 Diabetes & Prediabetes | `metabolic_cardio` | 0 | 12 | 15 | 11 | `draft_pending_clinical_review` (0/2 sources verified) | American Diabetes Association (ADA) (unverified); International Diabetes Federation & DAR Alliance (IDF-DAR) (unverified) |
| `hypertension` | Hypertension (High Blood Pressure) | `metabolic_cardio` | 0 | 19 | 8 | 9 | `draft_pending_clinical_review` (0/3 sources verified) | World Health Organization (WHO) (unverified); World Health Organization (WHO) (unverified); European Society of Cardiology / ESH (unverified) |
| `cardiovascular-dyslipidemia` | Dyslipidemia & Cardiovascular Risk | `metabolic_cardio` | 0 | 15 | 9 | 12 | `draft_pending_clinical_review` (0/2 sources verified) | European Society of Cardiology / European Atherosclerosis Society (ESC/EAS) (unverified); World Health Organization (WHO) (unverified) |
| `obesity-overweight` | Overweight & Obesity Management | `metabolic_cardio` | 0 | 15 | 9 | 11 | `draft_pending_clinical_review` (0/2 sources verified) | European Society for Clinical Nutrition and Metabolism (ESPEN) / EASO (unverified); World Health Organization (WHO) (unverified) |
| `ckd-non-dialysis` | Chronic Kidney Disease (Non-Dialysis) | `renal` | 2 | 24 | 37 | 37 | `draft_pending_clinical_review` (0/2 sources verified) | KDIGO (Kidney Disease: Improving Global Outcomes) (unverified); KDOQI / National Kidney Foundation (unverified) |
| `hemodialysis` | Hemodialysis | `renal` | 0 | 11 | 11 | 28 | `draft_pending_clinical_review` (0/2 sources verified) | KDOQI / National Kidney Foundation (unverified); KDIGO (unverified) |
| `crohns-disease` | Crohn's Disease | `digestive` | 2 | 21 | 13 | 19 | `draft_pending_clinical_review` (0/2 sources verified) | European Crohn’s and Colitis Organisation (ECCO) / ESPEN (unverified); IOIBD / American Gastroenterological Association (AGA) (unverified) |
| `ulcerative-colitis` | Ulcerative Colitis | `digestive` | 0 | 10 | 6 | 9 | `draft_pending_clinical_review` (0/2 sources verified) | ESPEN / ECCO (unverified); American Gastroenterological Association (AGA) (unverified) |
| `celiac-disease` | Celiac Disease (Gluten-Free) | `digestive` | 0 | 25 | 9 | 22 | `draft_pending_clinical_review` (0/3 sources verified) | ESPGHAN (unverified); ACG (American College of Gastroenterology) (unverified); World Gastroenterology Organisation (WGO) (unverified) |
| `gout-hyperuricemia` | Gout & Hyperuricemia | `bone_blood` | 0 | 13 | 9 | 10 | `draft_pending_clinical_review` (0/2 sources verified) | ACR (American College of Rheumatology) (unverified); EULAR (unverified) |
| `gastritis-gerd` | Gastritis & Acid Reflux (GERD) | `digestive` | 0 | 11 | 7 | 10 | `draft_pending_clinical_review` (0/2 sources verified) | ACG (American College of Gastroenterology) (unverified); NICE (unverified) |
| `nafld-fatty-liver` | Fatty Liver Disease (NAFLD / MASLD) | `metabolic_cardio` | 0 | 16 | 7 | 9 | `draft_pending_clinical_review` (0/2 sources verified) | EASL / EASD / EASO (unverified); AASLD (unverified) |
| `iron-deficiency-anemia` | Iron-Deficiency Anemia | `bone_blood` | 0 | 14 | 6 | 8 | `draft_pending_clinical_review` (0/2 sources verified) | WHO (unverified); British Society of Gastroenterology (BSG) (unverified) |
| `osteoporosis` | Osteoporosis & Bone Health | `bone_blood` | 0 | 13 | 6 | 8 | `draft_pending_clinical_review` (0/2 sources verified) | IOF (International Osteoporosis Foundation) (unverified); WHO / FAO (unverified) |
| `gestational-diabetes` | Gestational Diabetes | `maternal` | 0 | 15 | 9 | 10 | `draft_pending_clinical_review` (0/3 sources verified) | ADA (American Diabetes Association) (unverified); FIGO (International Federation of Gynecology and Obstetrics) (unverified); IDF-DAR (unverified) |

## Governance Workflow for Clinical Specialists

1. Register the credentialed reviewer in `src/data/reviewers.ts` (`id`, `name`, `credentials`, `licenseOrAffiliation`, `addedAt`).
2. Link the administrator user account in SQLite/PostgreSQL to that `reviewerId` (`npm run create-admin -- ... --reviewer-id <id>`).
3. Verify cited guideline documents via Admin UI or `PATCH /api/admin/conditions/:id/sources/:sourceIndex` (`{ verified: true }`).
4. Any movement of an item to a **less restrictive** level (`avoid -> moderate`, `moderate -> allowed`, or `avoid -> allowed`) via Admin UI or `PATCH /api/admin/conditions/:id/items/:itemId` requires that allow-listed `reviewerId` and a written justification.
5. Sign off a guide once all item classifications, Algerian dish/food mappings, Ramadan fasting advice, and guideline citations have been audited.
