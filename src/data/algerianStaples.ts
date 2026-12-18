import type { DiseaseGuideItem } from '../types/diseaseGuides.ts';
import type { LocalizedText } from '../types/nutrition.ts';

export const ALGERIAN_STAPLE_IDS = [
  'khobz-white-bread',
  'whole-wheat-bread',
  'semolina',
  'couscous',
  'frik',
  'lentils',
  'chickpeas',
  'fava-beans',
  'white-beans',
  'dried-peas',
  'tomatoes-paste',
  'potatoes',
  'leafy-greens',
  'milk',
  'yogurt',
  'lben',
  'raib',
  'processed-cheese',
  'olives',
  'dates',
  'dried-fruits',
  'bananas',
  'citrus-juice',
  'melon-watermelon',
  'nuts',
  'sesame-tahini-sweets',
  'harira',
  'chorba',
  'sweetened-tea',
  'coffee',
  'sodas-cola',
  'cured-meats',
  'canned-fish',
  'pastries',
] as const;

export type AlgerianStapleId = (typeof ALGERIAN_STAPLE_IDS)[number];

export interface AlgerianStaple {
  id: AlgerianStapleId;
  label: LocalizedText;
  foodIds?: string[];
  dishIds?: string[];
  matchRegex: RegExp;
}

export const ALGERIAN_STAPLES: AlgerianStaple[] = [
  {
    id: 'khobz-white-bread',
    label: {
      en: 'Khobz / white bread',
      fr: 'Khobz / pain blanc',
      ar: 'الخبز الأبيض / خبز الدار',
    },
    dishIds: ['khobz-eddar', 'matlouh-pain-tajine', 'kesra-rakhsis'],
    matchRegex: /\b(khobz|white bread|baguette|pain blanc|kesra rakhsis|matlouh)\b/i,
  },
  {
    id: 'whole-wheat-bread',
    label: {
      en: 'Whole-wheat bread',
      fr: 'Pain complet / blé entier',
      ar: 'الخبز الكامل / خبز القمح الكامل',
    },
    dishIds: ['kesra-chair-orge'],
    matchRegex: /\b(whole[- ]wheat bread|whole[- ]grain bread|bran bread|pain complet|kesra cha[ïi]r|barley flatbread)\b/i,
  },
  {
    id: 'semolina',
    label: {
      en: 'Semolina',
      fr: 'Semoule',
      ar: 'السميد',
    },
    foodIds: ['semolina-durum-raw'],
    matchRegex: /\b(semolina|semoule)\b/i,
  },
  {
    id: 'couscous',
    label: {
      en: 'Couscous',
      fr: 'Couscous',
      ar: 'الكسكس',
    },
    foodIds: ['couscous-semolina-cooked', 'whole-wheat-couscous-cooked'],
    dishIds: ['couscous-algerois', 'couscous-kabyle', 'couscous-rouge-merguez', 'couscous-poisson', 'couscous-mzab'],
    matchRegex: /\bcouscous\b/i,
  },
  {
    id: 'frik',
    label: {
      en: 'Frik (cracked green wheat)',
      fr: 'Frik (blé vert concassé)',
      ar: 'الفريك',
    },
    foodIds: ['frik-wheat-raw'],
    matchRegex: /\b(frik|freekeh)\b/i,
  },
  {
    id: 'lentils',
    label: {
      en: 'Lentils',
      fr: 'Lentilles',
      ar: 'العدس',
    },
    foodIds: ['lentils-raw', 'lentils-cooked'],
    matchRegex: /\b(lentils?|lentilles|عدس)\b/i,
  },
  {
    id: 'chickpeas',
    label: {
      en: 'Chickpeas',
      fr: 'Pois chiches',
      ar: 'الحمص',
    },
    foodIds: ['chickpeas-raw', 'chickpeas-cooked'],
    matchRegex: /\b(chickpeas?|pois chiches?|حمص)\b/i,
  },
  {
    id: 'fava-beans',
    label: {
      en: 'Fava beans (broad beans)',
      fr: 'Fèves',
      ar: 'الفول',
    },
    foodIds: ['fava-beans-raw', 'fava-beans-cooked', 'broad-beans-boiled-cooked'],
    matchRegex: /\b(fava beans?|broad beans?|fèv(es)?|فول)\b/i,
  },
  {
    id: 'white-beans',
    label: {
      en: 'White beans (Loubia)',
      fr: 'Haricots blancs (Loubia)',
      ar: 'اللوبيا البيضاء',
    },
    foodIds: ['white-beans-dry-raw', 'white-beans-boiled-cooked'],
    dishIds: ['loubia-bida', 'dobara-biskria'],
    matchRegex: /\b(white beans?|loubia|haricots? blancs?|لوبيا)\b/i,
  },
  {
    id: 'dried-peas',
    label: {
      en: 'Dried split peas',
      fr: 'Pois cassés',
      ar: 'البازلاء الجافة / القسطل',
    },
    matchRegex: /\b(dried (split )?peas?|pois cassés|بازلاء جافة|قسطل)\b/i,
  },
  {
    id: 'tomatoes-paste',
    label: {
      en: 'Tomatoes & tomato sauce / paste',
      fr: 'Tomates et sauce / concentré de tomate',
      ar: 'الطماطم وصلصة / معجون الطماطم',
    },
    foodIds: ['tomato-raw', 'packaged-tomato-paste'],
    matchRegex: /\b(tomato(es)?|tomato paste|tomato sauce|concentr[ée] de tomate)\b/i,
  },
  {
    id: 'potatoes',
    label: {
      en: 'Potatoes',
      fr: 'Pommes de terre',
      ar: 'البطاطس',
    },
    foodIds: ['potato-boiled-cooked'],
    dishIds: ['chtitha-batata'],
    matchRegex: /\b(potato(es)?|pommes? de terre)\b/i,
  },
  {
    id: 'leafy-greens',
    label: {
      en: 'Spinach & leafy greens',
      fr: 'Épinards et légumes-feuilles',
      ar: 'السبانخ والخضروات الورقية',
    },
    matchRegex: /\b(spinach|leafy greens?|chard|mouloukhia|[ée]pinards?|blettes?)\b/i,
  },
  {
    id: 'milk',
    label: {
      en: 'Milk',
      fr: 'Lait',
      ar: 'الحليب',
    },
    foodIds: ['milk-semi-skim'],
    matchRegex: /\b(milk|semi[- ]skim milk|lait)\b/i,
  },
  {
    id: 'yogurt',
    label: {
      en: 'Yogurt',
      fr: 'Yaourt',
      ar: 'الياغورت',
    },
    foodIds: ['yogurt-plain-natural'],
    matchRegex: /\b(yogurt|yaourt)\b/i,
  },
  {
    id: 'lben',
    label: {
      en: 'Lben (cultured buttermilk)',
      fr: 'Lben (lait fermenté battu)',
      ar: 'اللبن',
    },
    foodIds: ['lben-fermented-buttermilk'],
    matchRegex: /\blben\b/i,
  },
  {
    id: 'raib',
    label: {
      en: 'Raïb (curdled fermented milk)',
      fr: 'Raïb (lait caillé fermenté)',
      ar: 'الرايب',
    },
    foodIds: ['raib-fermented-milk'],
    matchRegex: /\bra[ïi]b\b/i,
  },
  {
    id: 'processed-cheese',
    label: {
      en: 'Processed / spreadable cheese',
      fr: 'Fromages fondus / à tartiner',
      ar: 'الأجبان المطبوخة / القابلة للدهن',
    },
    matchRegex: /\b(processed.*cheeses?|spreadable cheeses?|salted cheeses?|fromages? fondus?)\b/i,
  },
  {
    id: 'olives',
    label: {
      en: 'Olives',
      fr: 'Olives',
      ar: 'الزيتون',
    },
    foodIds: ['green-olives-brined'],
    dishIds: ['tajine-zitoune'],
    matchRegex: /\bolives?\b(?!\s+oil)/i,
  },
  {
    id: 'dates',
    label: {
      en: 'Dates',
      fr: 'Dattes',
      ar: 'التمر',
    },
    foodIds: ['dates-deglet-nour-raw', 'ghars-date-paste'],
    matchRegex: /\b(dates?|deglet nour|ghars)\b/i,
  },
  {
    id: 'dried-fruits',
    label: {
      en: 'Dried fruits',
      fr: 'Fruits secs séchés',
      ar: 'الفواكه المجففة',
    },
    foodIds: ['figs-dried-algerian'],
    matchRegex: /\b(dried figs?|dried fruits?|raisins?|prunes?|figues? s[èe]ches?)\b/i,
  },
  {
    id: 'bananas',
    label: {
      en: 'Bananas',
      fr: 'Bananes',
      ar: 'الموز',
    },
    matchRegex: /\bbananas?\b/i,
  },
  {
    id: 'citrus-juice',
    label: {
      en: 'Citrus fruits & juice',
      fr: 'Agrumes et jus d’agrumes',
      ar: 'الحمضيات وعصائرها',
    },
    foodIds: ['orange-fresh-raw', 'cherbet-lemon-drink'],
    matchRegex: /\b(oranges?|orange juice|citrus|lemon juice|grapefruit|cherbet)\b/i,
  },
  {
    id: 'melon-watermelon',
    label: {
      en: 'Melon & watermelon',
      fr: 'Melon et pastèque',
      ar: 'البطيخ والشمام',
    },
    matchRegex: /\b(melon|watermelon|past[èe]que)\b/i,
  },
  {
    id: 'nuts',
    label: {
      en: 'Almonds, walnuts & peanuts',
      fr: 'Amandes, noix et cacahuètes',
      ar: 'اللوز والجوز والفول السوداني',
    },
    foodIds: ['almonds-raw', 'walnuts-shelled-raw'],
    matchRegex: /\b(almonds?|walnuts?|peanuts?|nuts?)\b/i,
  },
  {
    id: 'sesame-tahini-sweets',
    label: {
      en: 'Sesame & tahini sweets',
      fr: 'Graines de sésame et confiseries au tahini',
      ar: 'السمسم وحلوى الطحينة / الشامية',
    },
    foodIds: ['sesame-seeds-raw'],
    matchRegex: /\b(sesame|tahini|halwa|chamia)\b/i,
  },
  {
    id: 'harira',
    label: {
      en: 'Harira',
      fr: 'Harira',
      ar: 'الحريرة',
    },
    dishIds: ['harira-oranaise'],
    matchRegex: /\bharira\b/i,
  },
  {
    id: 'chorba',
    label: {
      en: 'Chorba',
      fr: 'Chorba',
      ar: 'الشربة',
    },
    dishIds: ['chorba-frik', 'chorba-beida', 'djari-constantinois', 'chorba-adas-lentilles'],
    matchRegex: /\b(chorba|shorbat|djari)\b/i,
  },
  {
    id: 'sweetened-tea',
    label: {
      en: 'Sweetened tea',
      fr: 'Thé sucré',
      ar: 'الشاي المحلى',
    },
    foodIds: ['mint-tea-sweetened'],
    matchRegex: /\b((?:sugar[- ]|lightly\s+|heavily\s+)?sweetened.*tea|sweet\s+mint\s+tea|th[ée]\s+sucr[ée])\b/i,
  },
  {
    id: 'coffee',
    label: {
      en: 'Coffee',
      fr: 'Café',
      ar: 'القهوة',
    },
    matchRegex: /\b(coffee|espresso|caf[ée])\b/i,
  },
  {
    id: 'sodas-cola',
    label: {
      en: 'Sodas & colas',
      fr: 'Sodas et colas',
      ar: 'المشروبات الغازية والكولا',
    },
    matchRegex: /\b(sodas?|colas?|soft drinks?|carbonated|energy drinks?)\b/i,
  },
  {
    id: 'cured-meats',
    label: {
      en: 'Cured / charcuterie meats (Merguez, Gueddid)',
      fr: 'Viandes transformées / charcuterie (Merguez, Gueddid)',
      ar: 'اللحوم المصنعة والمقددة (مرقاز، قديد)',
    },
    foodIds: ['merguez-sausage-cooked', 'gueddid-dried-meat'],
    matchRegex: /\b(merguez|gueddid|cured meat|processed meat|charcuterie|sausage)\b/i,
  },
  {
    id: 'canned-fish',
    label: {
      en: 'Canned fish',
      fr: 'Poisson en conserve',
      ar: 'السمك المعلب',
    },
    foodIds: ['packaged-canned-sardines'],
    matchRegex: /\b(canned fish|canned sardines|canned tuna|poisson en conserve)\b/i,
  },
  {
    id: 'pastries',
    label: {
      en: 'Pastries (Makroud, Zlabia, Kalb El Louz)',
      fr: 'Pâtisseries (Makroud, Zlabia, Kalb El Louz)',
      ar: 'الحلويات التقليدية (مقروط، زلابية، قلب اللوز)',
    },
    dishIds: [
      'makroud-el-koucha',
      'makroud-el-makla',
      'zlabia-boufarik',
      'kalb-el-louz',
      'griwech-miel',
      'baklawa-algeroise',
      'tamina',
      'sfenj-traditionnel',
      'msemmen-feuilletes',
    ],
    matchRegex: /\b(makroud|zlabia|kalb el louz|qalb el louz|griwech|baklawa|pastr(y|ies)|tamina)\b/i,
  },
];

export const ALGERIAN_STAPLE_MAP: Record<AlgerianStapleId, AlgerianStaple> = Object.fromEntries(
  ALGERIAN_STAPLES.map((s) => [s.id, s])
) as Record<AlgerianStapleId, AlgerianStaple>;

/**
 * Infers which Algerian staples a guide item addresses via explicit `stapleIds`,
 * linked `foodId`/`dishId`, and conservative label matching.
 */
export function inferItemStapleIds(item: DiseaseGuideItem): AlgerianStapleId[] {
  const explicit = item.stapleIds;
  const ids: AlgerianStapleId[] = [];
  if (explicit && explicit.length > 0) {
    for (const sId of explicit) {
      if (sId === ('legumes' as any)) {
        ids.push('lentils', 'chickpeas', 'fava-beans', 'white-beans', 'dried-peas');
      } else {
        ids.push(sId as AlgerianStapleId);
      }
    }
    return Array.from(new Set(ids));
  }
  const matched = new Set<AlgerianStapleId>();
  const enLabel = item.label.en || '';
  for (const staple of ALGERIAN_STAPLES) {
    if (item.foodId && staple.foodIds?.includes(item.foodId)) {
      matched.add(staple.id);
      continue;
    }
    if (item.dishId && staple.dishIds?.includes(item.dishId)) {
      matched.add(staple.id);
      continue;
    }
    if (staple.id === 'sweetened-tea' && /\bunsweetened\b/i.test(enLabel)) {
      continue;
    }
    if (staple.matchRegex.test(enLabel)) {
      matched.add(staple.id);
    }
  }
  return Array.from(matched);
}
