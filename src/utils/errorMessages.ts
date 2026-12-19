import type { Language, LocalizedText } from '../types/nutrition.ts';

export const SERVER_ERROR_CODES = [
  'UNAUTHENTICATED',
  'FORBIDDEN_ADMIN_ONLY',
  'FEATURE_DISABLED',
  'RATE_LIMITED',
  'VALIDATION_ERROR',
  'INVALID_EMAIL',
  'WEAK_PASSWORD',
  'EMAIL_ALREADY_REGISTERED',
  'INVALID_OR_EXPIRED_TOKEN',
  'INVALID_CREDENTIALS',
  'TOTP_REQUIRED',
  'INVALID_TOTP_CODE',
  'TOTP_REQUIRES_NAMED_ADMIN',
  'TOTP_NOT_INITIALIZED',
  'ADMIN_PASSCODE_UNCONFIGURED',
  'EMAIL_NOT_VERIFIED',
  'ENV_ADMIN_NOT_DELETABLE',
  'ACCOUNT_NOT_FOUND',
  'REVIEWER_ROLE_REQUIRED',
  'GOVERNANCE_REVIEWER_REQUIRED',
  'DUPLICATE_RECORD',
  'INVALID_RECORD_KIND',
  'RECORD_NOT_FOUND',
  'GUIDE_NOT_FOUND',
  'ITEM_NOT_FOUND',
  'FEEDBACK_NOT_FOUND',
  'BASELINE_PROTECTED',
  'NON_CUSTOM_RECORD_PROTECTED',
  'API_NOT_FOUND',
  'INVALID_JSON_BODY',
  'PAYLOAD_TOO_LARGE',
  'INTERNAL_SERVER_ERROR',
] as const;

export type ServerErrorCode = (typeof SERVER_ERROR_CODES)[number];

export const ERROR_MESSAGES: Record<ServerErrorCode, LocalizedText> = {
  UNAUTHENTICATED: {
    en: 'Please sign in to access this resource.',
    fr: 'Veuillez vous connecter pour accéder à cette ressource.',
    ar: 'يرجى تسجيل الدخول للوصول إلى هذه الخدمة.',
  },
  FORBIDDEN_ADMIN_ONLY: {
    en: 'Administrator privileges are required for this action.',
    fr: 'Des privilèges administrateur sont requis pour cette action.',
    ar: 'تتطلب هذه العملية صلاحيات المشرف المخوّل.',
  },
  FEATURE_DISABLED: {
    en: 'This feature is disabled in the current deployment mode.',
    fr: 'Cette fonctionnalité est désactivée dans ce mode de déploiement.',
    ar: 'هذه الميزة معطّلة في وضع النشر الحالي.',
  },
  RATE_LIMITED: {
    en: 'Too many requests. Please wait a few minutes and try again.',
    fr: 'Trop de tentatives. Veuillez patienter quelques minutes avant de réessayer.',
    ar: 'عدد محاولات مرتفع جداً. يرجى الانتظار بضع دقائق ثم المحاولة مجدداً.',
  },
  VALIDATION_ERROR: {
    en: 'Please verify the submitted fields and try again.',
    fr: 'Veuillez vérifier les champs saisis et réessayer.',
    ar: 'يرجى التحقق من البيانات المدخلة والمحاولة مرة أخرى.',
  },
  INVALID_EMAIL: {
    en: 'Please enter a valid email address.',
    fr: 'Veuillez saisir une adresse e-mail valide.',
    ar: 'يرجى إدخال بريد إلكتروني صحيح.',
  },
  WEAK_PASSWORD: {
    en: 'Password must be 10–128 characters and include at least one letter and one number.',
    fr: 'Le mot de passe doit contenir entre 10 et 128 caractères avec au moins une lettre et un chiffre.',
    ar: 'يجب أن تتكون كلمة المرور من 10 إلى 128 حرفاً وتحتوي على حرف ورقم على الأقل.',
  },
  EMAIL_ALREADY_REGISTERED: {
    en: 'An account with this email address already exists.',
    fr: 'Un compte existe déjà avec cette adresse e-mail.',
    ar: 'يوجد حساب مسجّل بهذا البريد الإلكتروني بالفعل.',
  },
  INVALID_OR_EXPIRED_TOKEN: {
    en: 'This verification or reset link/token is invalid or has expired.',
    fr: 'Ce lien ou jeton de vérification est invalide ou expiré.',
    ar: 'رمز التحقق أو الاستعادة غير صالح أو منتهي الصلاحية.',
  },
  INVALID_CREDENTIALS: {
    en: 'The provided credentials are incorrect.',
    fr: 'Les identifiants fournis sont incorrects.',
    ar: 'بيانات الدخول المقدّمة غير صحيحة.',
  },
  TOTP_REQUIRED: {
    en: 'Enter your 6-digit authenticator code or a single-use recovery code.',
    fr: 'Saisissez votre code d’authentification à 6 chiffres ou un code de secours.',
    ar: 'أدخل رمز المصادقة الثنائية المكون من 6 أرقام أو أحد رموز الاسترداد.',
  },
  INVALID_TOTP_CODE: {
    en: 'The two-factor authentication or recovery code is invalid.',
    fr: 'Le code de double authentification ou de secours est invalide.',
    ar: 'رمز المصادقة الثنائية أو رمز الاسترداد غير صحيح.',
  },
  TOTP_REQUIRES_NAMED_ADMIN: {
    en: 'Two-factor authentication can only be configured on a named administrator account.',
    fr: 'La double authentification TOTP nécessite un compte administrateur nommé.',
    ar: 'تفعيل المصادقة الثنائية متاح فقط لحسابات المشرفين المسمّاة.',
  },
  TOTP_NOT_INITIALIZED: {
    en: 'Initialize TOTP setup before verifying a 6-digit code.',
    fr: 'Veuillez lancer la configuration TOTP avant d’activer le code.',
    ar: 'يرجى بدء إعداد المصادقة الثنائية قبل تأكيد الرمز.',
  },
  ADMIN_PASSCODE_UNCONFIGURED: {
    en: 'Administrator passcode sign-in is not enabled on this server.',
    fr: 'La connexion par code administrateur n’est pas activée sur ce serveur.',
    ar: 'الدخول برمز المشرف العام غير مفعّل على هذا الخادم.',
  },
  EMAIL_NOT_VERIFIED: {
    en: 'Please verify your email address before signing in.',
    fr: 'Veuillez confirmer votre adresse e-mail avant de vous connecter.',
    ar: 'يرجى تأكيد بريدك الإلكتروني قبل تسجيل الدخول.',
  },
  ENV_ADMIN_NOT_DELETABLE: {
    en: 'Temporary passcode sessions cannot delete a persistent database account.',
    fr: 'Une session par code d’environnement ne peut pas supprimer de compte en base.',
    ar: 'جلسات رمز البيئة المؤقت لا تملك حساباً مخزّناً للحذف.',
  },
  ACCOUNT_NOT_FOUND: {
    en: 'The requested account could not be found.',
    fr: 'Le compte demandé est introuvable.',
    ar: 'تعذر العثور على الحساب المطلوب.',
  },
  REVIEWER_ROLE_REQUIRED: {
    en: 'Only administrators linked to an allow-listed reviewer ID can record an expert review.',
    fr: 'Seuls les administrateurs associés à un référent agréé peuvent enregistrer une révision.',
    ar: 'يُسمح فقط للمشرفين المرتبطين بمعرّف مُراجع معتمد بتوثيق المراجعة العلمية.',
  },
  GOVERNANCE_REVIEWER_REQUIRED: {
    en: 'Moving a food to a less restrictive level requires an allow-listed reviewer ID and a clinical justification.',
    fr: 'Assouplir le niveau d’un aliment exige un identifiant de référent agréé et une justification clinique.',
    ar: 'تخفيف تقييد غذاء ما يتطلب معرّف مُراجع معتمد في القائمة البيضاء ومبرراً سريرياً مكتوباً.',
  },
  DUPLICATE_RECORD: {
    en: 'A record with this name already exists in the encyclopedia.',
    fr: 'Un enregistrement portant ce nom existe déjà dans l’encyclopédie.',
    ar: 'يوجد سجل بهذا الاسم بالفعل في الموسوعة.',
  },
  INVALID_RECORD_KIND: {
    en: 'Record type must be either dish or food.',
    fr: 'Le type d’enregistrement doit être dish ou food.',
    ar: 'يجب أن يكون نوع السجل إما طبقاً أو غذاءً.',
  },
  RECORD_NOT_FOUND: {
    en: 'The specified encyclopedia record was not found.',
    fr: 'L’enregistrement demandé est introuvable.',
    ar: 'تعذر العثور على السجل المطلوب في الموسوعة.',
  },
  GUIDE_NOT_FOUND: {
    en: 'The requested condition guide was not found.',
    fr: 'Le guide pathologique demandé est introuvable.',
    ar: 'تعذر العثور على الدليل الغذائي المطلوب.',
  },
  ITEM_NOT_FOUND: {
    en: 'The specified food entry in this guide was not found.',
    fr: 'L’aliment spécifié dans ce guide est introuvable.',
    ar: 'تعذر العثور على العنصر الغذائي المطلوب في هذا الدليل.',
  },
  FEEDBACK_NOT_FOUND: {
    en: 'The requested feedback report was not found.',
    fr: 'Le signalement demandé est introuvable.',
    ar: 'تعذر العثور على بلاغ التصحيح المطلوب.',
  },
  BASELINE_PROTECTED: {
    en: 'Protected baseline reference records cannot be unpublished or deleted.',
    fr: 'Les fiches de référence initiales ne peuvent pas être dépubliées ou supprimées.',
    ar: 'لا يمكن إلغاء نشر السجلات المرجعية الأساسية أو حذفها.',
  },
  NON_CUSTOM_RECORD_PROTECTED: {
    en: 'Only administrator-added custom or CSV-imported records can be deleted.',
    fr: 'Seuls les enregistrements personnalisés ou importés par CSV peuvent être supprimés.',
    ar: 'يمكن حذف السجلات المخصصة أو المستوردة عبر CSV فقط.',
  },
  API_NOT_FOUND: {
    en: 'The requested API endpoint does not exist.',
    fr: 'Le point de terminaison API demandé est introuvable.',
    ar: 'نقطة الاتصال المطلوبة غير موجودة.',
  },
  INVALID_JSON_BODY: {
    en: 'The request payload is not valid JSON.',
    fr: 'Le corps de la requête n’est pas un JSON valide.',
    ar: 'تنسيق البيانات المرسلة (JSON) غير صالح.',
  },
  PAYLOAD_TOO_LARGE: {
    en: 'The submitted request payload exceeds the maximum allowed size.',
    fr: 'La taille des données envoyées dépasse la limite autorisée.',
    ar: 'حجم البيانات المرسلة يتجاوز الحد المسموح به.',
  },
  INTERNAL_SERVER_ERROR: {
    en: 'An unexpected server error occurred. Please try again shortly.',
    fr: 'Une erreur interne est survenue. Veuillez réessayer dans un instant.',
    ar: 'حدث خطأ غير متوقع في الخادم. يرجى المحاولة لاحقاً.',
  },
};

const DEFAULT_FALLBACK: LocalizedText = {
  en: 'Unable to complete the request.',
  fr: 'Impossible de finaliser la requête.',
  ar: 'تعذر إتمام الطلب.',
};

export function localizeErrorCode(
  code: string | undefined,
  lang: Language,
  fallbackMessage?: string
): string {
  if (code && code in ERROR_MESSAGES) {
    return ERROR_MESSAGES[code as ServerErrorCode][lang];
  }
  if (fallbackMessage && fallbackMessage.trim().length > 0) {
    return fallbackMessage;
  }
  return DEFAULT_FALLBACK[lang];
}

const NETWORK_ERROR_RE =
  /^(?:failed to fetch|load failed|networkerror.*|fetch failed)$/i;

const GENERIC_ENGLISH_ERROR_RE =
  /^unable to complete the request\.?$/i;

const HTTP_FALLBACK_MESSAGES: Record<'unavailable' | 'endpoint' | 'network' | 'server', LocalizedText> = {
  unavailable: {
    en: 'The server is temporarily unavailable. Please try again shortly.',
    fr: 'Le serveur est temporairement indisponible. Veuillez réessayer dans un instant.',
    ar: 'الخادم غير متاح مؤقتاً. يرجى المحاولة مرة أخرى بعد قليل.',
  },
  endpoint: {
    en: 'The backend service is unavailable on this deployment.',
    fr: 'Le service serveur est indisponible sur ce déploiement.',
    ar: 'خدمة الخادم غير متوفرة في هذا النشر.',
  },
  network: {
    en: 'Network error while contacting the server. Check your connection and try again.',
    fr: 'Erreur réseau lors de la connexion au serveur. Vérifiez votre connexion et réessayez.',
    ar: 'حدث خطأ في الشبكة أثناء الاتصال بالخادم. تحقق من الاتصال وأعد المحاولة.',
  },
  server: {
    en: 'Unable to process the request on the server right now.',
    fr: 'Impossible de traiter la requête sur le serveur pour le moment.',
    ar: 'تعذر معالجة الطلب على الخادم حالياً.',
  },
};

export function formatApiError(
  err: unknown,
  lang: Language,
  fallbackText?: LocalizedText
): string {
  if (err && typeof err === 'object') {
    const record = err as { code?: unknown; message?: unknown; status?: unknown };
    const code = typeof record.code === 'string' ? record.code : undefined;
    if (code && code in ERROR_MESSAGES) {
      return ERROR_MESSAGES[code as ServerErrorCode][lang];
    }
    const status = typeof record.status === 'number' ? record.status : undefined;
    const rawMsg = typeof record.message === 'string' ? record.message.trim() : '';
    const isHtml = /<[a-z][\s\S]*>/i.test(rawMsg);
    const isNetworkError = rawMsg.length > 0 && NETWORK_ERROR_RE.test(rawMsg);
    const isGenericEnglish = rawMsg.length > 0 && GENERIC_ENGLISH_ERROR_RE.test(rawMsg);

    if (isNetworkError && status === undefined) {
      return HTTP_FALLBACK_MESSAGES.network[lang];
    }
    if (status === 404 || status === 405) {
      return HTTP_FALLBACK_MESSAGES.endpoint[lang];
    }
    if (status === 429) {
      return ERROR_MESSAGES.RATE_LIMITED[lang];
    }
    if (status === 502 || status === 503 || status === 504) {
      return HTTP_FALLBACK_MESSAGES.unavailable[lang];
    }
    if (status !== undefined && status >= 500) {
      return HTTP_FALLBACK_MESSAGES.server[lang];
    }
    if (rawMsg.length > 0 && !isHtml && !isGenericEnglish && !isNetworkError) {
      return rawMsg;
    }
  }
  return fallbackText ? fallbackText[lang] : DEFAULT_FALLBACK[lang];
}
