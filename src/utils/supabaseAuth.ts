import type { Language } from '../types/nutrition.ts';

const AUTH_QUERY_PARAMS = ['code', 'error', 'error_code', 'error_description'] as const;

/**
 * Removes Supabase PKCE query parameters (such as ?code=...) from the URL
 * while preserving unrelated query parameters and the current #/route hash.
 */
export function stripAuthCodeFromUrl(href: string): string {
  const hashIdx = href.indexOf('#');
  const beforeHash = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
  const hash = hashIdx >= 0 ? href.slice(hashIdx) : '';

  const qIdx = beforeHash.indexOf('?');
  if (qIdx < 0) return href;

  const base = beforeHash.slice(0, qIdx);
  const query = beforeHash.slice(qIdx + 1);
  const params = new URLSearchParams(query);
  let changed = false;

  for (const key of AUTH_QUERY_PARAMS) {
    if (params.has(key)) {
      params.delete(key);
      changed = true;
    }
  }

  if (!changed) return href;
  const nextQuery = params.toString();
  return `${base}${nextQuery ? `?${nextQuery}` : ''}${hash}`;
}

export function cleanBrowserAuthCodeParam(): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  const next = stripAuthCodeFromUrl(window.location.href);
  if (next !== window.location.href) {
    window.history.replaceState(window.history.state, '', next);
  }
}

export function hasAuthCodeInUrl(href: string): boolean {
  const beforeHash = href.split('#')[0];
  const qIdx = beforeHash.indexOf('?');
  if (qIdx < 0) return false;
  const params = new URLSearchParams(beforeHash.slice(qIdx + 1));
  return params.has('code');
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'email_not_confirmed'
  | 'user_already_exists'
  | 'weak_password'
  | 'rate_limited'
  | 'invalid_email'
  | 'network'
  | 'consent_required'
  | 'password_mismatch'
  | 'same_password'
  | 'signup_disabled'
  | 'unknown';

export function classifyAuthError(err: unknown): AuthErrorCode {
  if (!err || typeof err !== 'object') return 'unknown';
  const rec = err as { code?: unknown; status?: unknown; message?: unknown; name?: unknown };
  const code = typeof rec.code === 'string' ? rec.code.toLowerCase() : '';
  const msg = typeof rec.message === 'string' ? rec.message.toLowerCase() : '';
  const status = typeof rec.status === 'number' ? rec.status : 0;

  if (
    status === 429 ||
    code.includes('rate_limit') ||
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('security purposes')
  ) {
    return 'rate_limited';
  }
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'invalid_credentials';
  }
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return 'email_not_confirmed';
  }
  if (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    msg.includes('already registered') ||
    msg.includes('already been registered') ||
    msg.includes('already exists') ||
    msg.includes('email address is already')
  ) {
    return 'user_already_exists';
  }
  if (
    code === 'weak_password' ||
    msg.includes('password should be at least') ||
    msg.includes('weak password') ||
    msg.includes('easy to guess') ||
    msg.includes('known to be weak') ||
    msg.includes('password is too short')
  ) {
    return 'weak_password';
  }
  if (code === 'same_password' || msg.includes('different from the old password')) {
    return 'same_password';
  }
  if (
    code === 'signup_disabled' ||
    msg.includes('signups not allowed') ||
    msg.includes('signup is disabled')
  ) {
    return 'signup_disabled';
  }
  if (
    code === 'email_address_invalid' ||
    code === 'validation_failed' ||
    msg.includes('invalid email') ||
    msg.includes('unable to validate email') ||
    msg.includes('invalid format') ||
    msg.includes('valid email')
  ) {
    return 'invalid_email';
  }
  if (
    status >= 500 ||
    msg.includes('failed to fetch') ||
    msg.includes('load failed') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('timeout') ||
    msg.includes('aborted') ||
    msg.includes('econnrefused') ||
    msg.includes('offline') ||
    (status === 0 &&
      (rec.name === 'TypeError' ||
        rec.name === 'AuthRetryableFetchError' ||
        rec.name === 'AbortError'))
  ) {
    return 'network';
  }
  return 'unknown';
}

export function classifySignupError(err: unknown): AuthErrorCode {
  const code = classifyAuthError(err);
  return code === 'unknown' ? 'network' : code;
}

export function getAuthErrorMessage(code: AuthErrorCode, lang: Language): string {
  const messages: Record<AuthErrorCode, Record<Language, string>> = {
    invalid_credentials: {
      en: 'Incorrect email or password. Please try again.',
      fr: 'Adresse e-mail ou mot de passe incorrect. Veuillez réessayer.',
      ar: 'البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى المحاولة مجدداً.',
    },
    email_not_confirmed: {
      en: 'Please confirm your email address using the link we sent before logging in.',
      fr: 'Veuillez confirmer votre adresse e-mail via le lien reçu avant de vous connecter.',
      ar: 'يرجى تأكيد بريدك الإلكتروني عبر الرابط المرسل إليك قبل تسجيل الدخول.',
    },
    user_already_exists: {
      en: 'An account with this email already exists. Try logging in instead.',
      fr: 'Un compte existe déjà avec cette adresse e-mail. Essayez de vous connecter.',
      ar: 'يوجد حساب مسجل بهذا البريد الإلكتروني بالفعل. جرّب تسجيل الدخول.',
    },
    weak_password: {
      en: 'Please choose a password of at least 8 characters.',
      fr: 'Veuillez choisir un mot de passe d’au moins 8 caractères.',
      ar: 'يرجى اختيار كلمة مرور مكونة من 8 أحرف على الأقل.',
    },
    rate_limited: {
      en: 'Too many attempts. Please wait a moment before trying again.',
      fr: 'Trop de tentatives. Veuillez patienter avant de réessayer.',
      ar: 'محاولات كثيرة جداً. يرجى الانتظار قليلاً قبل المحاولة مجدداً.',
    },
    invalid_email: {
      en: 'Please enter a valid email address.',
      fr: 'Veuillez saisir une adresse e-mail valide.',
      ar: 'يرجى إدخال عنوان بريد إلكتروني صالح.',
    },
    network: {
      en: 'Unable to reach the server. Check your connection and try again.',
      fr: 'Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.',
      ar: 'تعذر الاتصال بالخادم. يرجى التحقق من الاتصال والمحاولة مجدداً.',
    },
    consent_required: {
      en: 'Please agree to store your diary data on Supabase servers before signing up.',
      fr: 'Veuillez accepter le stockage de votre journal sur les serveurs Supabase avant de vous inscrire.',
      ar: 'يرجى الموافقة على تخزين بيانات مفكرتك على خوادم Supabase قبل إنشاء الحساب.',
    },
    password_mismatch: {
      en: 'The two passwords do not match.',
      fr: 'Les deux mots de passe ne correspondent pas.',
      ar: 'كلمتا المرور غير متطابقتين.',
    },
    same_password: {
      en: 'Please choose a new password different from your previous one.',
      fr: 'Veuillez choisir un mot de passe différent du précédent.',
      ar: 'يرجى اختيار كلمة مرور جديدة مختلفة عن السابقة.',
    },
    signup_disabled: {
      en: 'New account sign-ups are temporarily disabled. Please try again later.',
      fr: 'La création de nouveaux comptes est temporairement désactivée. Veuillez réessayer plus tard.',
      ar: 'تم تعطيل إنشاء الحسابات الجديدة مؤقتاً. يرجى المحاولة لاحقاً.',
    },
    unknown: {
      en: 'Something went wrong. Please try again in a moment.',
      fr: 'Une erreur est survenue. Veuillez réessayer dans un instant.',
      ar: 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى بعد قليل.',
    },
  };
  return messages[code][lang];
}
