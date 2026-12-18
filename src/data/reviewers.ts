export interface ExpertReviewer {
  id: string;
  name: string;
  credentials: string;
  licenseOrAffiliation: string;
  addedAt: string;
}

/**
 * Verified expert reviewer allow-list.
 *
 * Intentionally ships EMPTY: a human clinical/editorial maintainer must add
 * real credentialed reviewers here (and link their admin account's reviewerId)
 * before any nutrition record can carry an expert review attestation.
 */
export const EXPERT_REVIEWERS: ExpertReviewer[] = [];

export function findExpertReviewer(reviewerId: string | null | undefined): ExpertReviewer | undefined {
  if (!reviewerId) return undefined;
  return EXPERT_REVIEWERS.find((r) => r.id === reviewerId);
}
