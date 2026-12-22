import { Language } from '../types/nutrition';

export const WEB3FORMS_SUBMIT_URL = 'https://api.web3forms.com/submit';
export const WEB3FORMS_ACCESS_KEY = '44c63ae7-e72f-4d6b-915b-f609c4f832db';
export const CONTACT_MESSAGE_MAX_LENGTH = 2000;

export type ContactTopic = 'recipe_variant' | 'lab_correction' | 'general_feedback';

export interface ContactSubmissionInput {
  name: string;
  email: string;
  topic: ContactTopic;
  reference: string;
  message: string;
  botcheck: boolean;
}

export interface Web3FormsPayload {
  access_key: string;
  name: string;
  email: string;
  replyto: string;
  topic: ContactTopic;
  reference: string;
  message: string;
  subject: string;
  botcheck: boolean;
}

export type ContactValidationErrorCode =
  | 'missing_required'
  | 'invalid_email'
  | 'message_too_long';

export interface ContactValidationResult {
  valid: boolean;
  errorCode?: ContactValidationErrorCode;
}

const CONTACT_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidContactEmail(email: string): boolean {
  return CONTACT_EMAIL_PATTERN.test(email.trim());
}

export function validateContactInput(
  input: Pick<ContactSubmissionInput, 'name' | 'email' | 'message'>
): ContactValidationResult {
  const trimmedName = input.name.trim();
  const trimmedEmail = input.email.trim();
  const trimmedMessage = input.message.trim();

  if (trimmedEmail && !isValidContactEmail(trimmedEmail)) {
    return { valid: false, errorCode: 'invalid_email' };
  }

  if (!trimmedName || !trimmedMessage) {
    return { valid: false, errorCode: 'missing_required' };
  }

  if (!trimmedEmail) {
    return { valid: false, errorCode: 'invalid_email' };
  }

  if (input.message.length > CONTACT_MESSAGE_MAX_LENGTH) {
    return { valid: false, errorCode: 'message_too_long' };
  }

  return { valid: true };
}

export function buildWeb3FormsPayload(input: ContactSubmissionInput): Web3FormsPayload {
  const trimmedEmail = input.email.trim();
  return {
    access_key: WEB3FORMS_ACCESS_KEY,
    name: input.name.trim(),
    email: trimmedEmail,
    replyto: trimmedEmail,
    topic: input.topic,
    reference: input.reference.trim(),
    message: input.message.trim(),
    subject: `MIZANUTRA feedback: ${input.topic}`,
    botcheck: input.botcheck,
  };
}

export function getContactValidationMessage(
  code: ContactValidationErrorCode,
  lang: Language
): string {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  if (code === 'invalid_email') {
    return tr(
      'Please enter a valid email address so we can reply.',
      'Veuillez saisir une adresse e-mail valide pour que nous puissions vous répondre.',
      'يرجى إدخال بريد إلكتروني صالح حتى نتمكن من الرد عليك.'
    );
  }

  if (code === 'message_too_long') {
    return tr(
      `Details cannot exceed ${CONTACT_MESSAGE_MAX_LENGTH} characters.`,
      `Les détails ne doivent pas dépasser ${CONTACT_MESSAGE_MAX_LENGTH} caractères.`,
      `يجب ألا تتجاوز التفاصيل ${CONTACT_MESSAGE_MAX_LENGTH} حرف.`
    );
  }

  return tr(
    'Please provide your name, email address, and message details.',
    'Veuillez saisir votre nom, votre adresse e-mail et les détails du message.',
    'يرجى إدخال الاسم والبريد الإلكتروني وتفاصيل الرسالة.'
  );
}

export interface Web3FormsSubmitResult {
  success: boolean;
  apiMessage?: string;
}

export async function submitContactToWeb3Forms(
  input: ContactSubmissionInput,
  fetchImpl: typeof fetch = fetch
): Promise<Web3FormsSubmitResult> {
  const payload = buildWeb3FormsPayload(input);
  const response = await fetchImpl(WEB3FORMS_SUBMIT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  let data: { success?: unknown; message?: unknown } | null = null;
  try {
    data = (await response.json()) as { success?: unknown; message?: unknown };
  } catch {
    return { success: false };
  }

  if (response.ok && data?.success === true) {
    return {
      success: true,
      apiMessage: typeof data.message === 'string' ? data.message : undefined,
    };
  }

  return {
    success: false,
    apiMessage: typeof data?.message === 'string' ? data.message : undefined,
  };
}
