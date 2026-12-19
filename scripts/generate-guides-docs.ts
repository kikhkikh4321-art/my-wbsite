import fs from 'node:fs';
import path from 'node:path';
import { DISEASE_GUIDES, getAllGuideItems } from '../src/data/diseaseGuides.ts';
import { EXPERT_REVIEWERS } from '../src/data/reviewers.ts';

const docsDir = path.resolve(process.cwd(), 'docs');
fs.mkdirSync(docsDir, { recursive: true });

function renderReviewStatusDoc(): string {
  const lines: string[] = [
    '# Disease Nutrition Guides — Clinical Review Status',
    '',
    '> **Notice**: This document reflects the exact static repository state (`src/data/diseaseGuidesPart1.ts`, `src/data/diseaseGuidesPart2.ts`, and `src/data/reviewers.ts`). No reviewer identity, date, or endorsement is fabricated.',
    '',
    `- **Total condition guides**: ${DISEASE_GUIDES.length}`,
    `- **Allow-listed expert reviewers (\`src/data/reviewers.ts\`)**: ${EXPERT_REVIEWERS.length}`,
    `- **Clinically signed-off guides**: ${DISEASE_GUIDES.filter((g) => g.evidenceStatus === 'clinically_reviewed' && g.review).length} / ${DISEASE_GUIDES.length}`,
    '',
    '## Guide Inventory & Bucket Counts',
    '',
    '| ID | Condition (EN) | Category | Variants | Allowed | Moderate | Avoid | Evidence Status | Sources |',
    '|---|---|---|---|---:|---:|---:|---|---|',
  ];

  for (const g of DISEASE_GUIDES) {
    const entries = getAllGuideItems(g);
    const allowedCount = entries.filter((e) => e.item.level === 'allowed').length;
    const moderateCount = entries.filter((e) => e.item.level === 'moderate').length;
    const avoidCount = entries.filter((e) => e.item.level === 'avoid').length;
    const variantCount = g.variants ? g.variants.length : 0;
    const verifiedSrcCount = g.sources.filter((s) => s.verified).length;
    const srcList = g.sources
      .map((s) => `${s.organization} (${s.verified ? 'verified' : 'unverified'})`)
      .join('; ');
    lines.push(
      `| \`${g.id}\` | ${g.name.en} | \`${g.category}\` | ${variantCount} | ${allowedCount} | ${moderateCount} | ${avoidCount} | \`${g.evidenceStatus}\` (${verifiedSrcCount}/${g.sources.length} sources verified) | ${srcList} |`
    );
  }

  // Collect decision points where linked foods differ across related guides or variants
  const byFoodId = new Map<
    string,
    Array<{ guideId: string; variantId: string; level: string; label: string }>
  >();
  for (const g of DISEASE_GUIDES) {
    for (const { variantId, item } of getAllGuideItems(g)) {
      if (!item.foodId) continue;
      const list = byFoodId.get(item.foodId) ?? [];
      list.push({ guideId: g.id, variantId, level: item.level, label: item.label.en });
      byFoodId.set(item.foodId, list);
    }
  }

  const renalDifferences: Array<{
    foodId: string;
    entries: Array<{ guideId: string; variantId: string; level: string; label: string }>;
  }> = [];
  for (const [foodId, entries] of byFoodId.entries()) {
    const renal = entries.filter(
      (e) => e.guideId === 'ckd-non-dialysis' || e.guideId === 'hemodialysis'
    );
    const levels = new Set(renal.map((e) => e.level));
    if (renal.length > 1 && levels.size > 1) {
      renalDifferences.push({ foodId, entries: renal });
    }
  }

  lines.push(
    '',
    '## Decision points for clinicians',
    '',
    'The items below show classifications that intentionally or potentially differ between related guides or variants (especially **CKD non-dialysis stages 1–3 vs 4–5 vs Hemodialysis**). No levels were changed automatically — please confirm or adjust each entry during nephrology/dietetics sign-off:',
    '',
    '### Cross-variant & cross-guide differences in renal guides',
    '',
    '| Food ID | Guide / Variant Classifications | Clinical Question to Confirm |',
    '|---|---|---|'
  );

  for (const diff of renalDifferences) {
    const summary = diff.entries
      .map((e) => `\`${e.guideId}\` (${e.variantId}): **${e.level}** — ${e.label}`)
      .join('<br/>');
    const isLegume = /lentil|chickpea|bean|pea|loubia/i.test(diff.foodId);
    const isProtein = /chicken|fish|bream|sardine|egg|beef|lamb|turkey|meat/i.test(diff.foodId);
    const note = isLegume
      ? 'Confirm soaking/boiling potassium nuance vs phosphorus bioavailability; align CKD 4–5 vs hemodialysis restriction if needed.'
      : isProtein
      ? 'Confirm protein restriction wording (non-dialysis CKD) vs higher protein needs (hemodialysis).'
      : 'Confirm whether preparation method (e.g., double-boiling, unsalted) justifies differing levels across CKD stages and dialysis.';
    lines.push(`| \`${diff.foodId}\` | ${summary} | ${note} |`);
  }

  lines.push(
    '',
    '## Governance Workflow for Clinical Specialists',
    '',
    '1. Register the credentialed reviewer in `src/data/reviewers.ts` (`id`, `name`, `credentials`, `licenseOrAffiliation`, `addedAt`).',
    '2. Verify cited guideline documents directly in `src/data/diseaseGuidesPart1.ts` / `Part2.ts` (`verified: true` with exact source metadata).',
    '3. Any movement of an item to a **less restrictive** level (`avoid -> moderate`, `moderate -> allowed`, or `avoid -> allowed`) requires clinical justification by an allow-listed reviewer.',
    '4. Sign off a guide once all item classifications, Algerian dish/food mappings, Ramadan fasting advice, and guideline citations have been audited.',
    ''
  );

  return lines.join('\n');
}

function renderTodoDoc(): string {
  const lines: string[] = [
    '# Disease Nutrition Guides — Open Clinical & Mapping Tasks',
    '',
    'This checklist enumerates every item human Algerian clinicians and nutrition editors still need to complete before removing `draft_pending_clinical_review` badges.',
    '',
    '## 1. Reviewer Allow-List & Guide Sign-Offs Pending',
    '',
  ];

  if (EXPERT_REVIEWERS.length === 0) {
    lines.push(
      '- [ ] Add real, credentialed Algerian physicians / registered dietitians to `src/data/reviewers.ts` (currently **0** reviewers).'
    );
  }

  for (const g of DISEASE_GUIDES) {
    if (g.evidenceStatus !== 'clinically_reviewed' || !g.review) {
      lines.push(
        `- [ ] Review and sign off **${g.name.en}** (\`${g.id}\`) — currently \`${g.evidenceStatus}\`.`
      );
    }
  }

  lines.push('', '## 2. Sources to verify by a human', '');
  for (const g of DISEASE_GUIDES) {
    const unverified = g.sources
      .map((src, idx) => ({ src, idx }))
      .filter(({ src }) => !src.verified);
    if (unverified.length > 0) {
      lines.push(`### ${g.name.en} (\`${g.id}\`) — ${unverified.length}/${g.sources.length} unverified sources`);
      for (const { src, idx } of unverified) {
        lines.push(
          `- [ ] Source #${idx}: **${src.organization}** — ${src.topic}${src.url ? ` (${src.url})` : ' _(no direct URL — attach exact document title/year/URL once verified)_'}`
        );
      }
      lines.push('');
    }
  }

  lines.push('', '## 3. Guides Without Ramadan Fasting Notes', '');
  const withoutRamadan = DISEASE_GUIDES.filter((g) => !g.ramadanNote);
  if (withoutRamadan.length === 0) {
    lines.push('- Every guide currently includes a Ramadan note.');
  } else {
    for (const g of withoutRamadan) {
      lines.push(
        `- [ ] Confirm whether fasting guidance applies to **${g.name.en}** (\`${g.id}\`) and author a localized \`ramadanNote\` if clinically relevant.`
      );
    }
  }

  lines.push('', '## 4. Food Entries Not Yet Linked to MIZANUTRA Composition Records (`foodId` / `dishId`)', '');
  for (const g of DISEASE_GUIDES) {
    const unlinked = getAllGuideItems(g).filter(
      ({ item }) => !item.foodId && !item.dishId
    );
    if (unlinked.length > 0) {
      lines.push(`### ${g.name.en} (\`${g.id}\`) — ${unlinked.length} unlinked items`);
      for (const { variantId, item } of unlinked) {
        lines.push(
          `- [ ] \`[${variantId}]\` **${item.label.en}** (\`${item.id}\`, level: \`${item.level}\`) — add composition record or link existing \`foodId\`/\`dishId\`.`
        );
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

const reviewPath = path.join(docsDir, 'DISEASE_GUIDES_REVIEW.md');
const todoPath = path.join(docsDir, 'DISEASE_GUIDES_TODO.md');

fs.writeFileSync(reviewPath, renderReviewStatusDoc(), 'utf8');
fs.writeFileSync(todoPath, renderTodoDoc(), 'utf8');

console.log(
  `Generated ${path.relative(process.cwd(), reviewPath)} and ${path.relative(process.cwd(), todoPath)} for ${DISEASE_GUIDES.length} disease guides.`
);
