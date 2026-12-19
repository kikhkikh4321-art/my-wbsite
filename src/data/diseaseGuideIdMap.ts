export interface DiseaseGuideIdMapConfig {
  renames1To1?: Record<string, string>;
  splits1ToMany?: Record<string, readonly string[]>;
}

/**
 * Exact 1-to-1 legacy item ID renames that can be auto-migrated deterministically
 * without human clinical re-review.
 */
export const DISEASE_ITEM_RENAMES_1_TO_1: Record<string, string> = {};

/**
 * 1-to-many bundled legacy item IDs that were split into separate single-food items.
 * Overrides targeting these keys MUST NOT auto-apply to children; stores quarantine them
 * into `legacyNeedsReReview` for explicit human admin/clinical resolution.
 */
export const DISEASE_ITEM_SPLITS_1_TO_MANY: Record<string, readonly string[]> = {
  // Type 2 Diabetes
  't2d-zucchini': ['t2d-zucchini-zucchini', 't2d-zucchini-turnips', 't2d-zucchini-leafy-greens'],
  't2d-sardines': ['t2d-sardines-sardines', 't2d-sardines-chicken'],
  't2d-yogurt': ['t2d-yogurt-yogurt', 't2d-yogurt-lben'],
  't2d-mint-tea': ['t2d-mint-tea-tea', 't2d-mint-tea-water'],
  't2d-chickpeas-lentils': ['t2d-chickpeas-lentils-lentils', 't2d-chickpeas-lentils-chickpeas'],
  't2d-zlabia': ['t2d-zlabia-zlabia', 't2d-zlabia-griwech', 't2d-zlabia-makroud'],
  't2d-cherbet': ['t2d-cherbet-cherbet', 't2d-cherbet-sodas', 't2d-cherbet-juices'],
  't2d-sfenj': ['t2d-sfenj-sfenj', 't2d-sfenj-spreads'],

  // Hypertension
  'htn-vegetables': ['htn-vegetables-tomatoes', 'htn-vegetables-zucchini', 'htn-vegetables-carrots', 'htn-vegetables-salads'],
  'htn-lentils': ['htn-lentils-lentils', 'htn-lentils-white-beans'],
  'htn-fresh-fish': ['htn-fresh-fish-sardines', 'htn-fresh-fish-sea-bream', 'htn-fresh-fish-chicken'],
  'htn-spices': ['htn-spices-ras-el-hanout', 'htn-spices-garlic-herbs', 'htn-spices-lemon'],
  'htn-olive-oil': ['htn-olive-oil-evoo', 'htn-olive-oil-walnuts', 'htn-olive-oil-almonds'],
  'htn-homemade-bread': ['htn-homemade-bread-kesra', 'htn-homemade-bread-matlouh'],
  'htn-harissa-condiments': ['htn-harissa-condiments-bouillon', 'htn-harissa-condiments-harissa'],

  // Cardiovascular & Dyslipidemia
  'cvd-sardines': ['cvd-sardines-sardines', 'cvd-sardines-sea-bream'],
  'cvd-barley': ['cvd-barley-kesra', 'cvd-barley-tchicha'],
  'cvd-legumes': ['cvd-legumes-chickpeas', 'cvd-legumes-lentils', 'cvd-legumes-broad-beans'],
  'cvd-walnuts': ['cvd-walnuts-walnuts', 'cvd-walnuts-almonds'],
  'cvd-produce': ['cvd-produce-artichokes', 'cvd-produce-tomatoes', 'cvd-produce-oranges'],
  'cvd-lean-red-meat': ['cvd-lean-red-meat-beef', 'cvd-lean-red-meat-lamb'],
  'cvd-semi-skim': ['cvd-semi-skim-milk', 'cvd-semi-skim-yogurt'],
  'cvd-smen': ['cvd-smen-smen', 'cvd-smen-butter'],
  'cvd-merguez': ['cvd-merguez-merguez', 'cvd-merguez-gueddid'],
  'cvd-fried-sweets': ['cvd-fried-sweets-tamina', 'cvd-fried-sweets-sfenj', 'cvd-fried-sweets-makroud', 'cvd-fried-sweets-kalb-el-louz'],
  'cvd-sugary-drinks': ['cvd-sugary-drinks-cherbet', 'cvd-sugary-drinks-sweet-tea', 'cvd-sugary-drinks-sodas'],

  // Obesity & Overweight
  'ob-veg': ['ob-veg-zucchini', 'ob-veg-carrots', 'ob-veg-turnips', 'ob-veg-tomatoes'],
  'ob-chicken': ['ob-chicken-chicken', 'ob-chicken-eggs', 'ob-chicken-sardines'],
  'ob-lentils': ['ob-lentils-lentils', 'ob-lentils-chorba-adas'],
  'ob-water-tea': ['ob-water-tea-tea', 'ob-water-tea-water'],
  'ob-couscous-kesra': ['ob-couscous-kesra-couscous', 'ob-couscous-kesra-kesra'],
  'ob-almonds': ['ob-almonds-almonds', 'ob-almonds-walnuts'],
  'ob-pastries': ['ob-pastries-kalb-el-louz', 'ob-pastries-zlabia', 'ob-pastries-griwech', 'ob-pastries-makroud'],
  'ob-fried-doughs': ['ob-fried-doughs-msemmen', 'ob-fried-doughs-sfenj', 'ob-fried-doughs-bourek'],
  'ob-sweet-drinks': ['ob-sweet-drinks-cherbet', 'ob-sweet-drinks-sodas'],

  // CKD Non-Dialysis (Stages 1-3 & 4-5)
  'ckd13-zucchini': ['ckd13-zucchini-zucchini', 'ckd13-zucchini-green-beans', 'ckd13-zucchini-onions'],
  'ckd13-rice': ['ckd13-rice-rice', 'ckd13-rice-couscous'],
  'ckd13-egg': ['ckd13-egg-egg', 'ckd13-egg-chicken'],
  'ckd13-lentils': ['ckd13-lentils-lentils', 'ckd13-lentils-chickpeas'],
  'ckd13-processed-meat': ['ckd13-processed-meat-merguez', 'ckd13-processed-meat-gueddid'],
  'ckd13-olives': ['ckd13-olives-olives', 'ckd13-olives-bouillon'],
  'ckd45-zucchini': ['ckd45-zucchini-zucchini', 'ckd45-zucchini-carrots'],
  'ckd45-protein': ['ckd45-protein-chicken', 'ckd45-protein-egg'],
  'ckd45-dates-figs': ['ckd45-dates-figs-dates', 'ckd45-dates-figs-figs', 'ckd45-dates-figs-ghars'],
  'ckd45-tomato-paste': ['ckd45-tomato-paste-paste', 'ckd45-tomato-paste-harira'],
  'ckd45-nuts-seeds': ['ckd45-nuts-seeds-almonds', 'ckd45-nuts-seeds-walnuts', 'ckd45-nuts-seeds-sesame'],
  'ckd45-salty-cured': ['ckd45-salty-cured-gueddid', 'ckd45-salty-cured-merguez', 'ckd45-salty-cured-olives'],

  // Hemodialysis
  'hd-chicken-egg': ['hd-chicken-egg-chicken', 'hd-chicken-egg-sea-bream', 'hd-chicken-egg-egg-whites'],
  'hd-leached-veg': ['hd-leached-veg-potato', 'hd-leached-veg-zucchini'],
  'hd-dates-dried-fruit': ['hd-dates-dried-fruit-dates', 'hd-dates-dried-fruit-figs', 'hd-dates-dried-fruit-bananas', 'hd-dates-dried-fruit-orange-juice'],
  'hd-soups-fluids': ['hd-soups-fluids-harira', 'hd-soups-fluids-cherbet', 'hd-soups-fluids-sodas'],
  'hd-nuts-processed': ['hd-nuts-processed-olives', 'hd-nuts-processed-merguez', 'hd-nuts-processed-gueddid', 'hd-nuts-processed-almonds', 'hd-nuts-processed-sesame'],
  'hd-legumes': ['hd-white-beans', 'hd-lentils', 'hd-chickpeas', 'hd-fava-beans'],

  // Crohn's Disease
  'cr-rem-fish': ['cr-rem-fish-sea-bream', 'cr-rem-fish-sardines', 'cr-rem-fish-chicken', 'cr-rem-fish-eggs'],
  'cr-rem-cooked-veg': ['cr-rem-cooked-veg-carrots', 'cr-rem-cooked-veg-zucchini', 'cr-rem-cooked-veg-potato'],
  'cr-rem-processed': ['cr-rem-processed-merguez', 'cr-rem-processed-gueddid'],
  'cr-rem-fried-spicy': ['cr-rem-fried-spicy-harissa', 'cr-rem-fried-spicy-sfenj'],
  'cr-fl-rice': ['cr-fl-rice-rice', 'cr-fl-rice-potato'],
  'cr-fl-protein': ['cr-fl-protein-chicken', 'cr-fl-protein-fish', 'cr-fl-protein-eggs'],
  'cr-fl-puree-veg': ['cr-fl-puree-veg-zucchini', 'cr-fl-puree-veg-carrots'],
  'cr-fl-seeds': ['cr-fl-seeds-prickly-pear', 'cr-fl-seeds-pomegranate', 'cr-fl-seeds-figs'],
  'cr-fl-nuts-legumes': ['cr-fl-nuts-legumes-chickpeas', 'cr-fl-nuts-legumes-broad-beans', 'cr-fl-nuts-legumes-almonds', 'cr-fl-nuts-legumes-sesame'],
  'cr-fl-spicy-fried': ['cr-fl-spicy-fried-harissa', 'cr-fl-spicy-fried-sfenj', 'cr-fl-spicy-fried-merguez', 'cr-fl-spicy-fried-salads'],

  // Ulcerative Colitis
  'uc-fish': ['uc-fish-sea-bream', 'uc-fish-sardines', 'uc-fish-chicken'],
  'uc-rice-potato': ['uc-rice-potato-rice', 'uc-rice-potato-potato'],
  'uc-cooked-zucchini': ['uc-cooked-zucchini-zucchini', 'uc-cooked-zucchini-carrots'],
  'uc-merguez-red': ['uc-merguez-red-merguez', 'uc-merguez-red-gueddid'],
  'uc-harissa': ['uc-harissa-harissa', 'uc-harissa-sfenj'],
  'uc-cherbet-soda': ['uc-cherbet-soda-cherbet', 'uc-cherbet-soda-sodas', 'uc-cherbet-soda-alcohol'],

  // Celiac Disease
  'cel-chickpeas': ['cel-chickpeas-chickpeas', 'cel-chickpeas-karantika'],
  'cel-carob': ['cel-carob-carob', 'cel-carob-corn-rice-flours'],
  'cel-vegetables': ['cel-vegetables-zucchini', 'cel-vegetables-carrots', 'cel-vegetables-turnips', 'cel-vegetables-tomatoes', 'cel-vegetables-artichokes'],
  'cel-fruits': ['cel-fruits-oranges', 'cel-fruits-dates', 'cel-fruits-pomegranate', 'cel-fruits-prickly-pear', 'cel-fruits-figs'],
  'cel-proteins': ['cel-proteins-sardines', 'cel-proteins-sea-bream', 'cel-proteins-chicken', 'cel-proteins-beef', 'cel-proteins-eggs'],
  'cel-dairy-olive': ['cel-dairy-olive-milk', 'cel-dairy-olive-yogurt', 'cel-dairy-olive-lben', 'cel-dairy-olive-evoo'],
  'cel-spices': ['cel-spices-ras-el-hanout', 'cel-spices-tomato-paste', 'cel-spices-harissa'],
  'cel-nuts': ['cel-nuts-almonds', 'cel-nuts-walnuts', 'cel-nuts-sesame'],
  'cel-canned': ['cel-canned-sardines', 'cel-canned-processed-meats'],
  'cel-semolina-couscous': ['cel-semolina-couscous-semolina', 'cel-semolina-couscous-couscous', 'cel-semolina-couscous-kesra', 'cel-semolina-couscous-matlouh', 'cel-semolina-couscous-khobz', 'cel-semolina-couscous-rechta'],
  'cel-frik': ['cel-frik-frik', 'cel-frik-chorba', 'cel-frik-mhamsa'],
  'cel-barley': ['cel-barley-flour', 'cel-barley-tchicha', 'cel-barley-kesra', 'cel-barley-tamina'],
  'cel-pastries': ['cel-pastries-bourek', 'cel-pastries-makroud', 'cel-pastries-kalb-el-louz', 'cel-pastries-zlabia', 'cel-pastries-msemmen'],

  // Gout
  'gout-water-tea': ['gout-water-tea-water', 'gout-water-tea-tea'],
  'gout-dairy': ['gout-dairy-milk', 'gout-dairy-yogurt', 'gout-dairy-lben'],
  'gout-vegetables': ['gout-vegetables-zucchini', 'gout-vegetables-carrots', 'gout-vegetables-tomatoes', 'gout-vegetables-turnips'],
  'gout-olive-oil': ['gout-olive-oil-evoo', 'gout-olive-oil-almonds'],
  'gout-legumes': ['gout-legumes-lentils', 'gout-legumes-chickpeas', 'gout-legumes-white-beans'],
  'gout-chicken': ['gout-chicken-chicken', 'gout-chicken-sea-bream'],
  'gout-red-meat': ['gout-red-meat-beef', 'gout-red-meat-lamb'],
  'gout-dates': ['gout-dates-dates', 'gout-dates-figs'],
  'gout-organ-meats': ['gout-organ-meats-kebda', 'gout-organ-meats-stocks'],
  'gout-sardines-flare': ['gout-sardines-flare-sardines', 'gout-sardines-flare-gueddid', 'gout-sardines-flare-shellfish'],
  'gout-cherbet-fructose': ['gout-cherbet-fructose-cherbet', 'gout-cherbet-fructose-sodas'],
  'gout-honey-pastries': ['gout-honey-pastries-tea', 'gout-honey-pastries-zlabia', 'gout-honey-pastries-kalb-el-louz'],

  // Gastritis & GERD
  'gerd-zucchini-carrot': ['gerd-zucchini-carrot-carrots', 'gerd-zucchini-carrot-zucchini', 'gerd-zucchini-carrot-potato'],
  'gerd-rice-couscous': ['gerd-rice-couscous-rice', 'gerd-rice-couscous-couscous'],
  'gerd-lean-protein': ['gerd-lean-protein-chicken', 'gerd-lean-protein-sea-bream', 'gerd-lean-protein-eggs'],
  'gerd-yogurt': ['gerd-yogurt-yogurt', 'gerd-yogurt-jben'],
  'gerd-legumes': ['gerd-legumes-lentils', 'gerd-legumes-chickpeas'],
  'gerd-dates-fruits': ['gerd-dates-fruits-dates', 'gerd-dates-fruits-bananas'],
  'gerd-tomato-paste': ['gerd-tomato-paste-paste', 'gerd-tomato-paste-pickles'],
  'gerd-fried-fatty': ['gerd-fried-fatty-merguez', 'gerd-fried-fatty-smen', 'gerd-fried-fatty-bourek', 'gerd-fried-fatty-sfenj'],
  'gerd-citrus-cherbet': ['gerd-citrus-cherbet-cherbet', 'gerd-citrus-cherbet-sodas', 'gerd-citrus-cherbet-coffee'],

  // NAFLD / MASLD
  'nafld-sardines': ['nafld-sardines-sardines', 'nafld-sardines-sea-bream'],
  'nafld-olive-oil': ['nafld-olive-oil-evoo', 'nafld-olive-oil-walnuts', 'nafld-olive-oil-almonds'],
  'nafld-vegetables': ['nafld-vegetables-artichokes', 'nafld-vegetables-zucchini', 'nafld-vegetables-turnips', 'nafld-vegetables-carrots'],
  'nafld-legumes': ['nafld-legumes-lentils', 'nafld-legumes-chickpeas', 'nafld-legumes-white-beans'],
  'nafld-tea': ['nafld-tea-tea', 'nafld-tea-water'],
  'nafld-whole-grains': ['nafld-whole-grains-couscous', 'nafld-whole-grains-barley', 'nafld-whole-grains-frik'],
  'nafld-fruit': ['nafld-fruit-pomegranate', 'nafld-fruit-oranges', 'nafld-fruit-dates'],
  'nafld-poultry': ['nafld-poultry-chicken', 'nafld-poultry-yogurt', 'nafld-poultry-eggs'],
  'nafld-sugary-drinks': ['nafld-sugary-drinks-cherbet', 'nafld-sugary-drinks-sweet-tea', 'nafld-sugary-drinks-sodas'],
  'nafld-fried-sweets': ['nafld-fried-sweets-zlabia', 'nafld-fried-sweets-makroud', 'nafld-fried-sweets-kalb-el-louz', 'nafld-fried-sweets-baklawa'],
  'nafld-processed-sat-fat': ['nafld-processed-sat-fat-merguez', 'nafld-processed-sat-fat-smen'],

  // Iron-Deficiency Anemia
  'ida-beef-lamb': ['ida-beef-lamb-beef', 'ida-beef-lamb-lamb', 'ida-beef-lamb-chicken'],
  'ida-sardines': ['ida-sardines-sardines', 'ida-sardines-sea-bream'],
  'ida-lentils-citrus': ['ida-lentils-citrus-lentils', 'ida-lentils-citrus-chickpeas', 'ida-lentils-citrus-white-beans'],
  'ida-oranges-tomatoes': ['ida-oranges-tomatoes-oranges', 'ida-oranges-tomatoes-pomegranate', 'ida-oranges-tomatoes-tomatoes'],
  'ida-sesame-almonds': ['ida-sesame-almonds-sesame', 'ida-sesame-almonds-figs', 'ida-sesame-almonds-almonds'],
  'ida-dairy': ['ida-dairy-yogurt', 'ida-dairy-milk', 'ida-dairy-lben'],
  'ida-tea-with-meals': ['ida-tea-with-meals-tea', 'ida-tea-with-meals-coffee'],
  'ida-sweet-tea-empty-calories': ['ida-sweet-tea-empty-calories-cherbet', 'ida-sweet-tea-empty-calories-sodas'],

  // Osteoporosis
  'ost-dairy': ['ost-dairy-yogurt', 'ost-dairy-milk', 'ost-dairy-lben', 'ost-dairy-raib', 'ost-dairy-jben'],
  'ost-sesame-almonds': ['ost-sesame-almonds-sesame', 'ost-sesame-almonds-almonds', 'ost-sesame-almonds-figs'],
  'ost-vegetables-protein': ['ost-vegetables-protein-eggs', 'ost-vegetables-protein-chicken', 'ost-vegetables-protein-chickpeas', 'ost-vegetables-protein-artichoke'],
  'ost-klila-olives': ['ost-klila-olives-klila', 'ost-klila-olives-salted-cheese'],
  'ost-coffee-tea': ['ost-coffee-tea-tea', 'ost-coffee-tea-coffee'],
  'ost-dates-figs': ['ost-dates-figs-dates', 'ost-sesame-almonds-figs'],
  'ost-colas': ['ost-colas-colas', 'ost-colas-sweet-drinks'],
  'ost-excess-salt': ['ost-excess-salt-gueddid', 'ost-excess-salt-olives'],
  'ost-alcohol-smoking-dietary': ['ost-alcohol-smoking-dietary-zlabia', 'ost-alcohol-smoking-dietary-energy-drinks'],

  // Gestational Diabetes
  'gdm-vegetables': ['gdm-vegetables-zucchini', 'gdm-vegetables-artichokes', 'gdm-vegetables-turnips', 'gdm-vegetables-tomatoes'],
  'gdm-cooked-proteins': ['gdm-cooked-proteins-sardines', 'gdm-cooked-proteins-chicken', 'gdm-cooked-proteins-beef', 'gdm-cooked-proteins-eggs'],
  'gdm-pasteurized-dairy': ['gdm-pasteurized-dairy-yogurt', 'gdm-pasteurized-dairy-milk', 'gdm-pasteurized-dairy-lben'],
  'gdm-olive-oil-almonds': ['gdm-olive-oil-almonds-almonds', 'gdm-olive-oil-almonds-evoo'],
  'gdm-water': ['gdm-water-water', 'gdm-water-tea'],
  'gdm-legumes': ['gdm-legumes-chickpeas', 'gdm-legumes-lentils', 'gdm-legumes-white-beans'],
  'gdm-whole-grains': ['gdm-whole-grains-couscous', 'gdm-whole-grains-kesra-chair', 'gdm-whole-grains-chorba-frik'],
  'gdm-fruit': ['gdm-fruit-orange', 'gdm-fruit-pomegranate', 'gdm-fruit-dates'],
  'gdm-sweet-drinks': ['gdm-sweet-drinks-cherbet', 'gdm-sweet-drinks-sweet-tea', 'gdm-sweet-drinks-sodas'],
  'gdm-pastries': ['gdm-pastries-kalb-el-louz', 'gdm-pastries-zlabia', 'gdm-pastries-makroud', 'gdm-pastries-tamina'],
  'gdm-unpasteurized-liver': ['gdm-unpasteurized-liver-jben', 'gdm-unpasteurized-liver-kebda', 'gdm-unpasteurized-liver-undercooked'],
};

/**
 * Combined reference table of all legacy item IDs -> replacement child IDs.
 */
export const DISEASE_ITEM_ID_MIGRATIONS: Record<string, readonly string[]> = {
  ...Object.fromEntries(
    Object.entries(DISEASE_ITEM_RENAMES_1_TO_1).map(([k, v]) => [k, [v] as const])
  ),
  ...DISEASE_ITEM_SPLITS_1_TO_MANY,
};

export type LegacyItemIdClassification =
  | { kind: 'rename'; targetId: string }
  | { kind: 'split'; candidateIds: readonly string[] }
  | { kind: 'none' };

export function classifyLegacyItemId(
  itemId: string,
  config: DiseaseGuideIdMapConfig = {}
): LegacyItemIdClassification {
  const renames = config.renames1To1 ?? DISEASE_ITEM_RENAMES_1_TO_1;
  const splits = config.splits1ToMany ?? DISEASE_ITEM_SPLITS_1_TO_MANY;

  if (Object.prototype.hasOwnProperty.call(renames, itemId)) {
    return { kind: 'rename', targetId: renames[itemId] };
  }
  if (Object.prototype.hasOwnProperty.call(splits, itemId)) {
    return { kind: 'split', candidateIds: splits[itemId] };
  }
  return { kind: 'none' };
}
