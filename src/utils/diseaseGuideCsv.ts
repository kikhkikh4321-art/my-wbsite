import { getAllGuideItems, resolveMigratedItemId } from '../data/diseaseGuides.ts';
import {
  DISEASE_GUIDE_IDS,
  type DiseaseFoodGroup,
  type DiseaseGuide,
  type DiseaseGuideId,
  type DiseaseGuideLevel,
  type DiseaseItemConfidence,
} from '../types/diseaseGuides.ts';

export const DISEASE_GUIDE_CSV_HEADERS = [
  'guideId',
  'variantId',
  'itemId',
  'level',
  'foodGroup',
  'labelEn',
  'labelFr',
  'labelAr',
  'foodId',
  'dishId',
  'reasonEn',
  'reasonFr',
  'reasonAr',
  'portionEn',
  'portionFr',
  'portionAr',
  'confidence',
] as const;

const VALID_GUIDE_IDS = new Set<string>(DISEASE_GUIDE_IDS);
const VALID_LEVELS = new Set<DiseaseGuideLevel>(['allowed', 'moderate', 'avoid']);
const VALID_FOOD_GROUPS = new Set<DiseaseFoodGroup>([
  'grains_breads',
  'legumes',
  'vegetables',
  'fruits',
  'proteins',
  'dairy',
  'fats_oils',
  'beverages',
  'spices_condiments',
  'sweets_snacks',
]);

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * RFC-4180 compliant multi-line CSV parser supporting quoted commas, newlines, and escaped double quotes.
 */
function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

export function exportDiseaseGuidesToCsv(guides: DiseaseGuide[]): string {
  const lines: string[] = [DISEASE_GUIDE_CSV_HEADERS.join(',')];
  for (const guide of guides) {
    const entries = getAllGuideItems(guide);
    for (const { variantId, item } of entries) {
      if (item.archived) continue;
      lines.push(
        [
          guide.id,
          variantId,
          item.id,
          item.level,
          item.foodGroup,
          item.label.en,
          item.label.fr,
          item.label.ar,
          item.foodId ?? '',
          item.dishId ?? '',
          item.reason.en,
          item.reason.fr,
          item.reason.ar,
          item.portionNote?.en ?? '',
          item.portionNote?.fr ?? '',
          item.portionNote?.ar ?? '',
          item.confidence ?? 'standard',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }
  return lines.join('\n');
}

export function getBlankDiseaseGuideCsvTemplate(): string {
  return [
    DISEASE_GUIDE_CSV_HEADERS.join(','),
    [
      'type-2-diabetes',
      'default',
      'example-steamed-cauliflower',
      'allowed',
      'vegetables',
      'Steamed Cauliflower (Chou-fleur)',
      'Chou-fleur vapeur',
      'قرنبيط مطهو على البخار',
      '',
      '',
      'Very low digestible carbohydrate and high fiber content.',
      'Très pauvre en glucides digestibles et riche en fibres.',
      'قليل الكربوهيدرات القابلة للامتصاص وغني بالألياف.',
      '1–2 cups cooked with olive oil and cumin',
      '1–2 tasses avec huile d’olive et cumin',
      'كوب إلى كوبين مع زيت الزيتون والكمون',
      'standard',
    ]
      .map(escapeCsvCell)
      .join(','),
  ].join('\n');
}

export interface ParsedDiseaseGuideCsvRow {
  rowNumber: number;
  guideId: DiseaseGuideId;
  variantId: string;
  itemId: string;
  level: DiseaseGuideLevel;
  foodGroup: DiseaseFoodGroup;
  label: { en: string; fr: string; ar: string };
  foodId?: string;
  dishId?: string;
  reason: { en: string; fr: string; ar: string };
  portionNote?: { en: string; fr: string; ar: string };
  confidence?: DiseaseItemConfidence;
}

export function parseDiseaseGuidesCsv(
  csvText: string,
  baseGuides: DiseaseGuide[]
): {
  rows: ParsedDiseaseGuideCsvRow[];
  errors: string[];
} {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return {
      rows: [],
      errors: ['CSV must include a header row and at least one data row.'],
    };
  }

  const headerIndex = new Map<string, number>();
  matrix[0].forEach((col, idx) => {
    headerIndex.set(col.trim(), idx);
  });

  const requiredCols = [
    'guideId',
    'itemId',
    'level',
    'foodGroup',
    'labelEn',
    'labelFr',
    'labelAr',
    'reasonEn',
    'reasonFr',
    'reasonAr',
  ];
  const missingCols = requiredCols.filter((c) => !headerIndex.has(c));
  if (missingCols.length > 0) {
    return {
      rows: [],
      errors: [`Missing required CSV columns: ${missingCols.join(', ')}`],
    };
  }

  const guideById = new Map(baseGuides.map((g) => [g.id, g]));
  const rows: ParsedDiseaseGuideCsvRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const rawRow = matrix[i];
    const rowNumber = i + 1;
    const getCell = (col: string): string => {
      const idx = headerIndex.get(col);
      return idx === undefined ? '' : (rawRow[idx] ?? '').trim();
    };

    const guideIdRaw = getCell('guideId');
    if (!VALID_GUIDE_IDS.has(guideIdRaw)) {
      errors.push(`Row ${rowNumber}: Unknown guideId "${guideIdRaw}".`);
      continue;
    }
    const guideId = guideIdRaw as DiseaseGuideId;
    const baseGuide = guideById.get(guideId);
    if (!baseGuide) {
      errors.push(`Row ${rowNumber}: Guide "${guideId}" not found.`);
      continue;
    }

    let variantId = getCell('variantId') || 'default';
    if (baseGuide.variants && baseGuide.variants.length > 0) {
      if (!baseGuide.variants.some((v) => v.id === variantId)) {
        errors.push(
          `Row ${rowNumber}: Guide "${guideId}" requires a valid variantId (${baseGuide.variants
            .map((v) => v.id)
            .join(', ')}), got "${variantId}".`
        );
        continue;
      }
    } else {
      variantId = 'default';
    }

    const rawItemId = getCell('itemId');
    if (!rawItemId || !/^[a-zA-Z0-9._-]{2,120}$/.test(rawItemId)) {
      errors.push(
        `Row ${rowNumber}: Invalid itemId "${rawItemId}" (2–120 chars: letters, numbers, ., _, -).`
      );
      continue;
    }
    const baseVariantIds = new Set(
      getAllGuideItems(baseGuide)
        .filter((e) => e.variantId === variantId)
        .map((e) => e.item.id)
    );
    const itemId = resolveMigratedItemId(rawItemId, baseVariantIds);

    const levelRaw = getCell('level') as DiseaseGuideLevel;
    if (!VALID_LEVELS.has(levelRaw)) {
      errors.push(`Row ${rowNumber}: level must be allowed, moderate, or avoid (got "${levelRaw}").`);
      continue;
    }

    const foodGroupRaw = getCell('foodGroup') as DiseaseFoodGroup;
    if (!VALID_FOOD_GROUPS.has(foodGroupRaw)) {
      errors.push(`Row ${rowNumber}: Unknown foodGroup "${foodGroupRaw}".`);
      continue;
    }

    const labelEn = getCell('labelEn');
    const labelFr = getCell('labelFr');
    const labelAr = getCell('labelAr');
    if (!labelEn || !labelFr || !labelAr) {
      errors.push(`Row ${rowNumber}: labelEn, labelFr, and labelAr are all required.`);
      continue;
    }

    const reasonEn = getCell('reasonEn');
    const reasonFr = getCell('reasonFr');
    const reasonAr = getCell('reasonAr');
    if (!reasonEn || !reasonFr || !reasonAr) {
      errors.push(`Row ${rowNumber}: reasonEn, reasonFr, and reasonAr are all required.`);
      continue;
    }

    const foodId = getCell('foodId') || undefined;
    const dishId = getCell('dishId') || undefined;
    const portionEn = getCell('portionEn');
    const portionFr = getCell('portionFr');
    const portionAr = getCell('portionAr');

    const portionNote =
      portionEn || portionFr || portionAr
        ? {
            en: portionEn || portionFr || portionAr,
            fr: portionFr || portionEn || portionAr,
            ar: portionAr || portionEn || portionFr,
          }
        : undefined;

    const confidenceRaw = getCell('confidence');
    let confidence: DiseaseItemConfidence | undefined;
    if (confidenceRaw) {
      if (confidenceRaw !== 'standard' && confidenceRaw !== 'individualize') {
        errors.push(
          `Row ${rowNumber}: confidence must be "standard" or "individualize" (got "${confidenceRaw}").`
        );
        continue;
      }
      confidence = confidenceRaw;
    }

    rows.push({
      rowNumber,
      guideId,
      variantId,
      itemId,
      level: levelRaw,
      foodGroup: foodGroupRaw,
      label: { en: labelEn, fr: labelFr, ar: labelAr },
      ...(foodId ? { foodId } : {}),
      ...(dishId ? { dishId } : {}),
      reason: { en: reasonEn, fr: reasonFr, ar: reasonAr },
      ...(portionNote ? { portionNote } : {}),
      ...(confidence ? { confidence } : {}),
    });
  }

  return { rows, errors };
}
