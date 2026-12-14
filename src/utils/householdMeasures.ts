import type { AlgerianDish, DishCategory, FoodCategory, FoodItem, Language } from '../types/nutrition';

export interface HouseholdMeasureUnit {
  id: string;
  grams: number;
  label: Record<Language, string>;
  shortUnit: Record<Language, string>;
}

export const ALGERIAN_HOUSEHOLD_UNITS: Record<string, HouseholdMeasureUnit> = {
  tablespoon: {
    id: 'tablespoon',
    grams: 14,
    label: {
      en: 'Tablespoon (14 g)',
      fr: 'Cuillère à soupe (14 g)',
      ar: 'ملعقة كبيرة (14 غ)',
    },
    shortUnit: { en: 'tbsp', fr: 'c. à s.', ar: 'م.ك' },
  },
  date_piece: {
    id: 'date_piece',
    grams: 8,
    label: {
      en: '1 Medjool / Deglet Nour piece (~8 g)',
      fr: '1 datte moyenne (~8 g)',
      ar: 'حبة تمر واحدة (~8 غ)',
    },
    shortUnit: { en: 'piece', fr: 'pièce', ar: 'حبة' },
  },
  tea_glass: {
    id: 'tea_glass',
    grams: 120,
    label: {
      en: 'Algerian glass (120 ml / g)',
      fr: 'Verre moyen (120 ml / g)',
      ar: 'كأس متوسط (120 مل / غ)',
    },
    shortUnit: { en: 'glass', fr: 'verre', ar: 'كأس' },
  },
  ladle: {
    id: 'ladle',
    grams: 125,
    label: {
      en: 'Soup ladle (125 g)',
      fr: 'Louche moyenne (125 g)',
      ar: 'مغرفة حساء (125 غ)',
    },
    shortUnit: { en: 'ladle', fr: 'louche', ar: 'مغرفة' },
  },
  bowl: {
    id: 'bowl',
    grams: 250,
    label: {
      en: 'Traditional Zlafa bowl (250 g)',
      fr: 'Bol Zlafa (250 g)',
      ar: 'زلافة متوسطة (250 غ)',
    },
    shortUnit: { en: 'bowl', fr: 'bol', ar: 'زلافة' },
  },
  plate: {
    id: 'plate',
    grams: 320,
    label: {
      en: 'Standard dinner plate (320 g)',
      fr: 'Assiette standard (320 g)',
      ar: 'صحن قياسي (320 غ)',
    },
    shortUnit: { en: 'plate', fr: 'assiette', ar: 'صحن' },
  },
  loaf_slice: {
    id: 'loaf_slice',
    grams: 85,
    label: {
      en: '1 wedge / piece of Kesra or Matlouh (85 g)',
      fr: '1 part de Kesra ou Matlouh (85 g)',
      ar: 'قطعة كسرة أو مطلوع (85 غ)',
    },
    shortUnit: { en: 'piece', fr: 'part', ar: 'قطعة' },
  },
  sweet_piece: {
    id: 'sweet_piece',
    grams: 45,
    label: {
      en: '1 pastry piece (~45 g)',
      fr: '1 pièce de pâtisserie (~45 g)',
      ar: 'قطعة حلوى تقليدية (~45 غ)',
    },
    shortUnit: { en: 'piece', fr: 'pièce', ar: 'حبة' },
  },
};

export interface MeasureOption {
  id: string;
  gramsPerUnit: number;
  label: Record<Language, string>;
}

const DISH_CATEGORY_UNIT_IDS: Record<DishCategory, string[]> = {
  couscous: ['plate', 'bowl', 'ladle'],
  soup: ['bowl', 'ladle'],
  tajine_stew: ['plate', 'bowl', 'ladle'],
  flatbread_pastry: ['loaf_slice', 'sweet_piece'],
  legume_dish: ['bowl', 'ladle', 'plate'],
  regional_dish: ['plate', 'bowl', 'ladle'],
  bread_dough: ['loaf_slice', 'tea_glass'],
  dessert: ['sweet_piece', 'tablespoon'],
  traditional_drink: ['tea_glass', 'bowl'],
};

const FOOD_CATEGORY_UNIT_IDS: Partial<Record<FoodCategory, string[]>> = {
  fruits: ['date_piece', 'bowl'],
  dairy: ['tea_glass', 'bowl', 'tablespoon'],
  beverages: ['tea_glass', 'bowl'],
  oils: ['tablespoon', 'tea_glass'],
  spices: ['tablespoon'],
  breads_pastries: ['loaf_slice', 'sweet_piece'],
  desserts: ['sweet_piece', 'tablespoon'],
  legumes: ['ladle', 'bowl'],
  cereals: ['ladle', 'bowl'],
};

export function getMeasuresForDish(dish: Pick<AlgerianDish, 'servingSizeG' | 'category'>): MeasureOption[] {
  const options: MeasureOption[] = [
    {
      id: 'standard_serving',
      gramsPerUnit: dish.servingSizeG,
      label: {
        en: `Documented serving (${dish.servingSizeG} g)`,
        fr: `Portion documentée (${dish.servingSizeG} g)`,
        ar: `الحصة الموثقة (${dish.servingSizeG} غ)`,
      },
    },
    {
      id: '100g',
      gramsPerUnit: 100,
      label: { en: '100 g reference', fr: 'Référence 100 g', ar: 'مرجع 100 غ' },
    },
  ];

  const unitIds = DISH_CATEGORY_UNIT_IDS[dish.category] ?? ['bowl', 'plate'];
  for (const id of unitIds) {
    const u = ALGERIAN_HOUSEHOLD_UNITS[id];
    if (u && u.grams !== dish.servingSizeG) {
      options.push({ id: u.id, gramsPerUnit: u.grams, label: u.label });
    }
  }
  return options;
}

export function getMeasuresForFood(food: Pick<FoodItem, 'defaultServingG' | 'category'>): MeasureOption[] {
  const options: MeasureOption[] = [
    {
      id: 'default_serving',
      gramsPerUnit: food.defaultServingG,
      label: {
        en: `Standard serving (${food.defaultServingG} g)`,
        fr: `Portion standard (${food.defaultServingG} g)`,
        ar: `الحصة القياسية (${food.defaultServingG} غ)`,
      },
    },
    {
      id: '100g',
      gramsPerUnit: 100,
      label: { en: '100 g reference', fr: 'Référence 100 g', ar: 'مرجع 100 غ' },
    },
  ];

  const unitIds = FOOD_CATEGORY_UNIT_IDS[food.category] ?? ['tablespoon', 'bowl'];
  for (const id of unitIds) {
    const u = ALGERIAN_HOUSEHOLD_UNITS[id];
    if (u && u.grams !== food.defaultServingG) {
      options.push({ id: u.id, gramsPerUnit: u.grams, label: u.label });
    }
  }
  return options;
}
