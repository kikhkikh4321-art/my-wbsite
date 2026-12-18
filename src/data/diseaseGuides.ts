import type {
  DiseaseGuide,
  DiseaseGuideApprovalState,
  DiseaseGuideItem,
  DiseaseGuideLevel,
  DiseaseGuideOverride,
  QuarantinedLegacyOverride,
} from '../types/diseaseGuides.ts';
import {
  classifyLegacyItemId,
  DISEASE_ITEM_ID_MIGRATIONS,
  DISEASE_ITEM_RENAMES_1_TO_1,
  DISEASE_ITEM_SPLITS_1_TO_MANY,
  type DiseaseGuideIdMapConfig,
} from './diseaseGuideIdMap.ts';
import { DISEASE_GUIDES_PART_1 } from './diseaseGuidesPart1.ts';
import { DISEASE_GUIDES_PART_2 } from './diseaseGuidesPart2.ts';

export {
  classifyLegacyItemId,
  DISEASE_ITEM_ID_MIGRATIONS,
  DISEASE_ITEM_RENAMES_1_TO_1,
  DISEASE_ITEM_SPLITS_1_TO_MANY,
  type DiseaseGuideIdMapConfig,
};

export const DISEASE_GUIDES: DiseaseGuide[] = [
  ...DISEASE_GUIDES_PART_1,
  ...DISEASE_GUIDES_PART_2,
];

export const DISEASE_GUIDE_MAP: Record<string, DiseaseGuide> = Object.fromEntries(
  DISEASE_GUIDES.map((guide) => [guide.id, guide])
);

export function getDiseaseGuideById(
  id: string | null | undefined,
  guides: DiseaseGuide[] = DISEASE_GUIDES
): DiseaseGuide | undefined {
  if (!id) return undefined;
  return guides.find((g) => g.id === id);
}

export function getGuideItemsForVariant(
  guide: DiseaseGuide,
  variantId?: string
): {
  activeVariantId: string | undefined;
  allowed: DiseaseGuideItem[];
  moderate: DiseaseGuideItem[];
  avoid: DiseaseGuideItem[];
} {
  if (guide.variants && guide.variants.length > 0) {
    const selected =
      guide.variants.find((v) => v.id === variantId) ?? guide.variants[0];
    return {
      activeVariantId: selected.id,
      allowed: selected.allowed.filter((i) => !i.archived),
      moderate: selected.moderate.filter((i) => !i.archived),
      avoid: selected.avoid.filter((i) => !i.archived),
    };
  }
  return {
    activeVariantId: undefined,
    allowed: (guide.allowed ?? []).filter((i) => !i.archived),
    moderate: (guide.moderate ?? []).filter((i) => !i.archived),
    avoid: (guide.avoid ?? []).filter((i) => !i.archived),
  };
}

export function getAllGuideItems(guide: DiseaseGuide): Array<{
  variantId: string;
  item: DiseaseGuideItem;
}> {
  const out: Array<{ variantId: string; item: DiseaseGuideItem }> = [];
  if (guide.variants && guide.variants.length > 0) {
    for (const v of guide.variants) {
      for (const item of [...v.allowed, ...v.moderate, ...v.avoid]) {
        out.push({ variantId: v.id, item });
      }
    }
  } else {
    for (const item of [
      ...(guide.allowed ?? []),
      ...(guide.moderate ?? []),
      ...(guide.avoid ?? []),
    ]) {
      out.push({ variantId: 'default', item });
    }
  }
  return out;
}

function regroupItemsByLevel(items: DiseaseGuideItem[]): {
  allowed: DiseaseGuideItem[];
  moderate: DiseaseGuideItem[];
  avoid: DiseaseGuideItem[];
} {
  const allowed: DiseaseGuideItem[] = [];
  const moderate: DiseaseGuideItem[] = [];
  const avoid: DiseaseGuideItem[] = [];
  for (const item of items) {
    if (item.archived) continue;
    if (item.level === 'allowed') allowed.push(item);
    else if (item.level === 'moderate') moderate.push(item);
    else avoid.push(item);
  }
  return { allowed, moderate, avoid };
}

const RENAME_REVERSE_MAP = new Map<string, string>();
for (const [legacyId, targetId] of Object.entries(DISEASE_ITEM_RENAMES_1_TO_1)) {
  if (!RENAME_REVERSE_MAP.has(targetId)) {
    RENAME_REVERSE_MAP.set(targetId, legacyId);
  }
}

export function getMigratedChildItemIds(itemId: string): readonly string[] {
  return DISEASE_ITEM_ID_MIGRATIONS[itemId] ?? [itemId];
}

/**
 * Only deterministically resolves exact 1->1 renames.
 * Legacy 1->many splits are never guessed automatically and must be handled explicitly.
 */
export function resolveMigratedItemId(
  itemId: string,
  availableIds?: Set<string>,
  config?: DiseaseGuideIdMapConfig
): string {
  const classified = classifyLegacyItemId(itemId, config);
  if (classified.kind === 'rename') {
    if (!availableIds || availableIds.has(classified.targetId)) {
      return classified.targetId;
    }
  }
  return itemId;
}

function buildKnownGuideItemIdsByVariant(baseGuide: DiseaseGuide): Map<string, Set<string>> {
  const byVariant = new Map<string, Set<string>>();
  for (const entry of getAllGuideItems(baseGuide)) {
    let set = byVariant.get(entry.variantId);
    if (!set) {
      set = new Set<string>();
      byVariant.set(entry.variantId, set);
    }
    set.add(entry.item.id);
  }
  return byVariant;
}

/**
 * Safely migrates a DiseaseGuideOverride:
 * - 1->1 renames are migrated automatically to the new item ID.
 * - 1->many bundled splits are NEVER auto-applied; they are removed from `itemOverrides`
 *   and `addedItems` and quarantined in `legacyNeedsReReview` for human review.
 * - Unknown legacy IDs (not present in `baseGuide` or custom `addedItems`) are also
 *   quarantined in `legacyNeedsReReview` instead of sitting silently.
 */
export function migrateDiseaseGuideOverride(
  override: DiseaseGuideOverride,
  baseGuide?: DiseaseGuide,
  config?: DiseaseGuideIdMapConfig
): {
  override: DiseaseGuideOverride;
  migrated: boolean;
  quarantined: QuarantinedLegacyOverride[];
} {
  let migrated = false;
  const now = new Date().toISOString();
  const newlyQuarantined: QuarantinedLegacyOverride[] = [];
  const existingQuarantine = Array.isArray(override.legacyNeedsReReview)
    ? [...override.legacyNeedsReReview]
    : [];
  const seenQuarantineKeys = new Set(existingQuarantine.map((q) => q.legacyKey));

  const pushQuarantine = (entry: QuarantinedLegacyOverride) => {
    migrated = true;
    if (!seenQuarantineKeys.has(entry.legacyKey)) {
      seenQuarantineKeys.add(entry.legacyKey);
      existingQuarantine.push(entry);
      newlyQuarantined.push(entry);
    }
  };

  const next: DiseaseGuideOverride = {
    ...override,
    ...(override.itemOverrides ? { itemOverrides: { ...override.itemOverrides } } : {}),
    ...(override.addedItems ? { addedItems: { ...override.addedItems } } : {}),
  };

  // Collect custom added items first so overrides on non-legacy custom added items remain valid
  const validCustomIdsByVariant = new Map<string, Set<string>>();
  if (next.addedItems) {
    const nextAddedItems: NonNullable<DiseaseGuideOverride['addedItems']> = {};
    for (const [variantKey, items] of Object.entries(next.addedItems)) {
      const seen = new Set<string>();
      const remapped: DiseaseGuideItem[] = [];
      for (const item of items) {
        const classified = classifyLegacyItemId(item.id, config);
        if (classified.kind === 'rename') {
          migrated = true;
          if (!seen.has(classified.targetId)) {
            seen.add(classified.targetId);
            remapped.push({ ...item, id: classified.targetId });
          }
        } else if (classified.kind === 'split') {
          pushQuarantine({
            legacyKey: `added:${variantKey}:${item.id}`,
            variantId: variantKey,
            legacyItemId: item.id,
            reason: 'split_1_to_many',
            candidateItemIds: [...classified.candidateIds],
            legacyAddedItem: item,
            detectedAt: now,
          });
        } else if (!seen.has(item.id)) {
          seen.add(item.id);
          remapped.push(item);
        }
      }
      if (remapped.length > 0) {
        nextAddedItems[variantKey] = remapped;
        validCustomIdsByVariant.set(variantKey, seen);
      } else {
        // drop empty array if everything was quarantined
        if (items.length > 0) migrated = true;
      }
    }
    if (Object.keys(nextAddedItems).length > 0) {
      next.addedItems = nextAddedItems;
    } else {
      delete next.addedItems;
    }
  }

  const baseIdsByVariant = baseGuide ? buildKnownGuideItemIdsByVariant(baseGuide) : null;

  if (next.itemOverrides) {
    const nextItemOverrides: NonNullable<DiseaseGuideOverride['itemOverrides']> = {};

    // First pass: preserve standard keys that exist in baseGuide/customItems (or unknown checks) and quarantine splits/unknowns
    for (const [key, patch] of Object.entries(next.itemOverrides)) {
      const colonIdx = key.indexOf(':');
      const variantKey = colonIdx >= 0 ? key.slice(0, colonIdx) : 'default';
      const rawItemId = colonIdx >= 0 ? key.slice(colonIdx + 1) : key;
      const classified = classifyLegacyItemId(rawItemId, config);

      if (classified.kind === 'rename') {
        // Handled in second pass so newer target overrides take precedence
        continue;
      }

      if (classified.kind === 'split') {
        pushQuarantine({
          legacyKey: key,
          variantId: variantKey,
          legacyItemId: rawItemId,
          reason: 'split_1_to_many',
          candidateItemIds: [...classified.candidateIds],
          archivedPatch: patch,
          detectedAt: now,
        });
        continue;
      }

      if (baseIdsByVariant) {
        const knownBase = baseIdsByVariant.get(variantKey);
        const knownCustom = validCustomIdsByVariant.get(variantKey);
        const isKnown =
          Boolean(knownBase?.has(rawItemId)) || Boolean(knownCustom?.has(rawItemId));
        if (!isKnown) {
          pushQuarantine({
            legacyKey: key,
            variantId: variantKey,
            legacyItemId: rawItemId,
            reason: 'unknown_item_id',
            candidateItemIds: [],
            archivedPatch: patch,
            detectedAt: now,
          });
          continue;
        }
      }

      nextItemOverrides[key] = patch;
    }

    // Second pass: auto-migrate 1->1 renames cleanly
    for (const [key, patch] of Object.entries(next.itemOverrides)) {
      const colonIdx = key.indexOf(':');
      const variantKey = colonIdx >= 0 ? key.slice(0, colonIdx) : 'default';
      const rawItemId = colonIdx >= 0 ? key.slice(colonIdx + 1) : key;
      const classified = classifyLegacyItemId(rawItemId, config);
      if (classified.kind !== 'rename') continue;

      migrated = true;
      const targetKey = `${variantKey}:${classified.targetId}`;
      nextItemOverrides[targetKey] = nextItemOverrides[targetKey]
        ? { ...patch, ...nextItemOverrides[targetKey] }
        : { ...patch };
    }

    next.itemOverrides = nextItemOverrides;
  }

  if (existingQuarantine.length > 0) {
    next.legacyNeedsReReview = existingQuarantine;
  } else {
    delete next.legacyNeedsReReview;
  }

  return { override: next, migrated, quarantined: newlyQuarantined };
}

export function migrateDiseaseGuideOverridesMap(
  overrides: Record<string, DiseaseGuideOverride>,
  guideMap: Record<string, DiseaseGuide> = DISEASE_GUIDE_MAP,
  config?: DiseaseGuideIdMapConfig
): {
  overrides: Record<string, DiseaseGuideOverride>;
  migrated: boolean;
  quarantinedByGuide: Array<{ guideId: string; entries: QuarantinedLegacyOverride[] }>;
} {
  let anyMigrated = false;
  const quarantinedByGuide: Array<{ guideId: string; entries: QuarantinedLegacyOverride[] }> = [];
  const out: Record<string, DiseaseGuideOverride> = {};
  for (const [guideId, ov] of Object.entries(overrides)) {
    const res = migrateDiseaseGuideOverride(ov, guideMap[guideId], config);
    if (res.migrated) anyMigrated = true;
    if (res.quarantined.length > 0) {
      quarantinedByGuide.push({ guideId, entries: res.quarantined });
    }
    out[guideId] = res.override;
  }
  return { overrides: out, migrated: anyMigrated, quarantinedByGuide };
}

function applyItemOverrides(
  baseItems: DiseaseGuideItem[],
  variantKey: string,
  override: DiseaseGuideOverride
): DiseaseGuideItem[] {
  const itemOverrides = override.itemOverrides ?? {};
  const added = override.addedItems?.[variantKey] ?? [];
  const resolvePatch = (itemId: string) => {
    const direct = itemOverrides[`${variantKey}:${itemId}`];
    // Only exact 1->1 renames inherit from legacy keys; 1->many splits never auto-apply
    const legacyRenameId = RENAME_REVERSE_MAP.get(itemId);
    const legacy = legacyRenameId
      ? itemOverrides[`${variantKey}:${legacyRenameId}`]
      : undefined;
    if (legacy && direct) return { ...legacy, ...direct };
    return direct ?? legacy;
  };

  const mergedBase = baseItems.map((item) => {
    const patch = resolvePatch(item.id);
    return patch ? { ...item, ...patch, id: item.id } : item;
  });
  const baseIds = new Set(baseItems.map((i) => i.id));
  const mergedAdded = added
    .filter((item) => classifyLegacyItemId(item.id).kind !== 'split')
    .map((item) => {
      const targetId = resolveMigratedItemId(item.id, baseIds);
      const patch = resolvePatch(targetId);
      return patch ? { ...item, ...patch, id: targetId } : { ...item, id: targetId };
    })
    .filter((item) => !baseIds.has(item.id));
  return [...mergedBase, ...mergedAdded];
}

export function resolveDiseaseGuide(
  base: DiseaseGuide,
  override?: DiseaseGuideOverride
): DiseaseGuide {
  if (!override) return base;
  const resolvedSources = base.sources.map((src, idx) => {
    const patch = override.sourceVerifications?.[idx];
    if (!patch) {
      return { ...src, verified: src.verified ?? false };
    }
    return {
      ...src,
      verified: patch.verified,
      ...(patch.verifiedAt ? { verifiedAt: patch.verifiedAt } : { verifiedAt: undefined }),
    };
  });
  const resolved: DiseaseGuide = {
    ...base,
    summary: override.summary ?? base.summary,
    generalTips: override.generalTips ?? base.generalTips,
    ramadanNote:
      override.ramadanNote !== undefined ? override.ramadanNote : base.ramadanNote,
    whenToSeeADoctor: override.whenToSeeADoctor ?? base.whenToSeeADoctor,
    sources: resolvedSources,
    evidenceStatus: override.evidenceStatus ?? base.evidenceStatus,
    review: override.review !== undefined ? override.review : base.review,
    archived: override.archived !== undefined ? override.archived : base.archived,
  };

  if (base.variants && base.variants.length > 0) {
    resolved.variants = base.variants.map((variant) => {
      const merged = applyItemOverrides(
        [...variant.allowed, ...variant.moderate, ...variant.avoid],
        variant.id,
        override
      );
      const grouped = regroupItemsByLevel(merged);
      return {
        ...variant,
        ...grouped,
      };
    });
  } else {
    const merged = applyItemOverrides(
      [...(base.allowed ?? []), ...(base.moderate ?? []), ...(base.avoid ?? [])],
      'default',
      override
    );
    const grouped = regroupItemsByLevel(merged);
    resolved.allowed = grouped.allowed;
    resolved.moderate = grouped.moderate;
    resolved.avoid = grouped.avoid;
  }

  return resolved;
}

export function resolveDiseaseGuides(
  overrides: Record<string, DiseaseGuideOverride> = {},
  approvalOverrides: Record<string, DiseaseGuideApprovalState> = {},
  includeArchived = false
): DiseaseGuide[] {
  return DISEASE_GUIDES.map((base) =>
    resolveDiseaseGuide(base, overrides[base.id])
  ).filter((guide) => {
    if (includeArchived) return true;
    if (guide.archived) return false;
    const approval = approvalOverrides[guide.id];
    if (approval === 'rejected') return false;
    return true;
  });
}

const LEVEL_RESTRICTIVENESS: Record<DiseaseGuideLevel, number> = {
  avoid: 0,
  moderate: 1,
  allowed: 2,
};

/**
 * Governance rule: moving an item to a LESS restrictive level
 * (avoid -> moderate, moderate -> allowed, or avoid -> allowed)
 * requires an allow-listed reviewerId and a non-empty justification.
 */
export function isRelaxationLevelMove(
  fromLevel: DiseaseGuideLevel,
  toLevel: DiseaseGuideLevel
): boolean {
  return LEVEL_RESTRICTIVENESS[toLevel] > LEVEL_RESTRICTIVENESS[fromLevel];
}
