export const SUPABASE_URL = 'https://wfkqlgjiplihmevoykkr.supabase.co';
export const SUPABASE_PUBLIC_KEY = 'sb_publishable_UMEltF7s1EnCdCHwEK01CA_1_1JIM4A';

export const ACCOUNT_REDIRECT_URL = 'https://mizanutra.cv/#/account';

const URL_PLACEHOLDER = 'PASTE_SUPABASE_URL';
const KEY_PLACEHOLDER = 'PASTE_SUPABASE_PUBLIC_KEY';

export function isSupabaseConfigValid(url: string, publicKey: string): boolean {
  const trimmedUrl = url.trim();
  const trimmedKey = publicKey.trim();
  if (!trimmedUrl || !trimmedKey) return false;
  if (trimmedUrl === URL_PLACEHOLDER || trimmedKey === KEY_PLACEHOLDER) return false;
  if (trimmedUrl.includes('PASTE_') || trimmedKey.includes('PASTE_')) return false;

  try {
    const parsed = new URL(trimmedUrl);
    if (parsed.protocol === 'https:') return true;
    if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export const SUPABASE_CONFIGURED = isSupabaseConfigValid(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
