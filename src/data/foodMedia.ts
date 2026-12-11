/**
 * Authentic 1-to-1 food photography mapping for MIZANUTRA dishes.
 * Dishes without an exact matching culinary photograph render a clean,
 * scientific botanical specimen card rather than an unrelated food image.
 */
export const DISH_PHOTO_MAP: Record<string, string> = {
  'couscous-algerois': '/src/assets/images/dish_couscous_algerois_1796925005493.jpg',
  'chorba-frik': '/src/assets/images/dish_chorba_frik_1796925006134.jpg',
  'chakhchoukha-biskria': '/src/assets/images/dish_chakhchoukha_1796925007554.jpg',
  'rechta-algeroise': '/src/assets/images/dish_rechta_algeroise_1796936480013.jpg',
  'tajine-zitoune': '/src/assets/images/dish_tajine_zitoune_1796936480621.jpg',
  'harira-oranaise': '/src/assets/images/dish_harira_oranaise_1796936481500.jpg',
  'kesra-rakhsis': '/src/assets/images/dish_kesra_matlouh_1796936481088.jpg',
  'matlouh-pain-tajine': '/src/assets/images/dish_kesra_matlouh_1796936481088.jpg',
  'makroud-el-koucha': '/src/assets/images/dish_makroud_dates_1796936482334.jpg',
  'dobara-biskria': '/src/assets/images/dish_dobara_loubia_1796936482806.jpg',
};

export const HERO_TABLE_IMAGE = '/src/assets/images/hero_algerian_table_1796925005197.jpg';

export function resolveDishImagePath(dish: { id: string; imagePath?: string }): string | undefined {
  return dish.imagePath ?? DISH_PHOTO_MAP[dish.id];
}
