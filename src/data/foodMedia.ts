import chakhchoukha480Avif from '../assets/images/optimized/dish_chakhchoukha_1796925007554_480.avif';
import chakhchoukha960Avif from '../assets/images/optimized/dish_chakhchoukha_1796925007554_960.avif';
import chakhchoukha480Webp from '../assets/images/optimized/dish_chakhchoukha_1796925007554_480.webp';
import chakhchoukha960Webp from '../assets/images/optimized/dish_chakhchoukha_1796925007554_960.webp';

import chorba480Avif from '../assets/images/optimized/dish_chorba_frik_1796925006134_480.avif';
import chorba960Avif from '../assets/images/optimized/dish_chorba_frik_1796925006134_960.avif';
import chorba480Webp from '../assets/images/optimized/dish_chorba_frik_1796925006134_480.webp';
import chorba960Webp from '../assets/images/optimized/dish_chorba_frik_1796925006134_960.webp';

import couscous480Avif from '../assets/images/optimized/dish_couscous_algerois_1796925005493_480.avif';
import couscous960Avif from '../assets/images/optimized/dish_couscous_algerois_1796925005493_960.avif';
import couscous480Webp from '../assets/images/optimized/dish_couscous_algerois_1796925005493_480.webp';
import couscous960Webp from '../assets/images/optimized/dish_couscous_algerois_1796925005493_960.webp';

import dobara480Avif from '../assets/images/optimized/dish_dobara_loubia_1796936482806_480.avif';
import dobara960Avif from '../assets/images/optimized/dish_dobara_loubia_1796936482806_960.avif';
import dobara480Webp from '../assets/images/optimized/dish_dobara_loubia_1796936482806_480.webp';
import dobara960Webp from '../assets/images/optimized/dish_dobara_loubia_1796936482806_960.webp';

import harira480Avif from '../assets/images/optimized/dish_harira_oranaise_1796936481500_480.avif';
import harira960Avif from '../assets/images/optimized/dish_harira_oranaise_1796936481500_960.avif';
import harira480Webp from '../assets/images/optimized/dish_harira_oranaise_1796936481500_480.webp';
import harira960Webp from '../assets/images/optimized/dish_harira_oranaise_1796936481500_960.webp';

import kesra480Avif from '../assets/images/optimized/dish_kesra_matlouh_1796936481088_480.avif';
import kesra960Avif from '../assets/images/optimized/dish_kesra_matlouh_1796936481088_960.avif';
import kesra480Webp from '../assets/images/optimized/dish_kesra_matlouh_1796936481088_480.webp';
import kesra960Webp from '../assets/images/optimized/dish_kesra_matlouh_1796936481088_960.webp';

import makroud480Avif from '../assets/images/optimized/dish_makroud_dates_1796936482334_480.avif';
import makroud960Avif from '../assets/images/optimized/dish_makroud_dates_1796936482334_960.avif';
import makroud480Webp from '../assets/images/optimized/dish_makroud_dates_1796936482334_480.webp';
import makroud960Webp from '../assets/images/optimized/dish_makroud_dates_1796936482334_960.webp';

import rechta480Avif from '../assets/images/optimized/dish_rechta_algeroise_1796936480013_480.avif';
import rechta960Avif from '../assets/images/optimized/dish_rechta_algeroise_1796936480013_960.avif';
import rechta480Webp from '../assets/images/optimized/dish_rechta_algeroise_1796936480013_480.webp';
import rechta960Webp from '../assets/images/optimized/dish_rechta_algeroise_1796936480013_960.webp';

import tajine480Avif from '../assets/images/optimized/dish_tajine_zitoune_1796936480621_480.avif';
import tajine960Avif from '../assets/images/optimized/dish_tajine_zitoune_1796936480621_960.avif';
import tajine480Webp from '../assets/images/optimized/dish_tajine_zitoune_1796936480621_480.webp';
import tajine960Webp from '../assets/images/optimized/dish_tajine_zitoune_1796936480621_960.webp';

import hero480Avif from '../assets/images/optimized/hero_algerian_table_1796925005197_480.avif';
import hero960Avif from '../assets/images/optimized/hero_algerian_table_1796925005197_960.avif';
import hero480Webp from '../assets/images/optimized/hero_algerian_table_1796925005197_480.webp';
import hero960Webp from '../assets/images/optimized/hero_algerian_table_1796925005197_960.webp';

export interface ResponsiveFoodMedia {
  avif480: string;
  avif960: string;
  webp480: string;
  webp960: string;
  width: number;
  height: number;
}

const DISH_MEDIA: Record<string, ResponsiveFoodMedia> = {
  'couscous-algerois': {
    avif480: couscous480Avif,
    avif960: couscous960Avif,
    webp480: couscous480Webp,
    webp960: couscous960Webp,
    width: 960,
    height: 717,
  },
  'chorba-frik': {
    avif480: chorba480Avif,
    avif960: chorba960Avif,
    webp480: chorba480Webp,
    webp960: chorba960Webp,
    width: 960,
    height: 717,
  },
  'chakhchoukha-biskria': {
    avif480: chakhchoukha480Avif,
    avif960: chakhchoukha960Avif,
    webp480: chakhchoukha480Webp,
    webp960: chakhchoukha960Webp,
    width: 960,
    height: 717,
  },
  'rechta-algeroise': {
    avif480: rechta480Avif,
    avif960: rechta960Avif,
    webp480: rechta480Webp,
    webp960: rechta960Webp,
    width: 960,
    height: 717,
  },
  'tajine-zitoune': {
    avif480: tajine480Avif,
    avif960: tajine960Avif,
    webp480: tajine480Webp,
    webp960: tajine960Webp,
    width: 960,
    height: 717,
  },
  'harira-oranaise': {
    avif480: harira480Avif,
    avif960: harira960Avif,
    webp480: harira480Webp,
    webp960: harira960Webp,
    width: 960,
    height: 717,
  },
  'kesra-rakhsis': {
    avif480: kesra480Avif,
    avif960: kesra960Avif,
    webp480: kesra480Webp,
    webp960: kesra960Webp,
    width: 960,
    height: 717,
  },
  'matlouh-pain-tajine': {
    avif480: kesra480Avif,
    avif960: kesra960Avif,
    webp480: kesra480Webp,
    webp960: kesra960Webp,
    width: 960,
    height: 717,
  },
  'makroud-el-koucha': {
    avif480: makroud480Avif,
    avif960: makroud960Avif,
    webp480: makroud480Webp,
    webp960: makroud960Webp,
    width: 960,
    height: 717,
  },
  'dobara-biskria': {
    avif480: dobara480Avif,
    avif960: dobara960Avif,
    webp480: dobara480Webp,
    webp960: dobara960Webp,
    width: 960,
    height: 717,
  },
};

export const HERO_TABLE_MEDIA: ResponsiveFoodMedia = {
  avif480: hero480Avif,
  avif960: hero960Avif,
  webp480: hero480Webp,
  webp960: hero960Webp,
  width: 960,
  height: 536,
};

export const HERO_TABLE_IMAGE: string = HERO_TABLE_MEDIA.webp960;

export const DISH_PHOTO_MAP: Record<string, string> = Object.fromEntries(
  Object.entries(DISH_MEDIA).map(([id, m]) => [id, m.webp960])
);

export function resolveDishResponsiveImage(dish: {
  id: string;
  imagePath?: string;
}): ResponsiveFoodMedia | string | undefined {
  if (DISH_MEDIA[dish.id]) return DISH_MEDIA[dish.id];
  if (dish.imagePath) return dish.imagePath;
  return undefined;
}

export function resolveDishImagePath(dish: { id: string; imagePath?: string }): string | undefined {
  return DISH_PHOTO_MAP[dish.id] ?? dish.imagePath;
}
