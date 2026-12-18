import type { AuthStatusInfo } from '../types/nutrition';

export function getDefaultConditionGuidesEnabled(): boolean {
  const env = (import.meta as unknown as { env?: Record<string, string | boolean | undefined> }).env;
  const raw = env?.VITE_ENABLE_CONDITION_GUIDES;
  if (raw === 'true' || raw === '1' || raw === true) return true;
  if (raw === 'false' || raw === '0' || raw === false) return false;
  return !Boolean(env?.PROD);
}

export function isConditionGuidesEnabledClient(authStatus?: AuthStatusInfo | null): boolean {
  if (authStatus?.features?.conditionGuidesEnabled !== undefined) {
    return authStatus.features.conditionGuidesEnabled;
  }
  return getDefaultConditionGuidesEnabled();
}
