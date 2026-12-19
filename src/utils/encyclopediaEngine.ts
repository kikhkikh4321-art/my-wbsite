import { ALGERIAN_ENCYCLOPEDIA_DISHES } from '../data/algerianEncyclopediaDishes.ts';
import { ALGERIAN_ENCYCLOPEDIA_FOODS } from '../data/algerianEncyclopediaFoods.ts';
import type {
  AlgerianDish,
  ApprovalStatus,
  EncyclopediaRecordOverride,
  FoodItem,
} from '../types/nutrition.ts';
import {
  buildUnifiedDishesFromSources,
  buildUnifiedFoodsFromSources,
} from './encyclopediaCore.ts';

export * from './encyclopediaCore.ts';

export function buildUnifiedDishes(
  extraDishes: AlgerianDish[] = [],
  approvalOverrides: Record<string, ApprovalStatus> = {},
  recordOverrides: Record<string, EncyclopediaRecordOverride> = {}
): AlgerianDish[] {
  return buildUnifiedDishesFromSources(
    ALGERIAN_ENCYCLOPEDIA_DISHES,
    extraDishes,
    approvalOverrides,
    recordOverrides
  );
}

export function buildUnifiedFoods(
  extraFoods: FoodItem[] = [],
  approvalOverrides: Record<string, ApprovalStatus> = {},
  recordOverrides: Record<string, EncyclopediaRecordOverride> = {}
): FoodItem[] {
  return buildUnifiedFoodsFromSources(
    ALGERIAN_ENCYCLOPEDIA_FOODS,
    extraFoods,
    approvalOverrides,
    recordOverrides
  );
}
