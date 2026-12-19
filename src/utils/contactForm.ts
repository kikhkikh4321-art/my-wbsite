import { Language } from '../types/nutrition';

export const WEB3FORMS_SUBMIT_URL = 'https://api.web3forms.com/submit';
export const WEB3FORMS_ACCESS_KEY = '44c63ae7-e72f-4d6b-915b-f609c4f832db';
export const CONTACT_MESSAGE_MAX_LENGTH = 2000;

export type ContactTopic = 'recipe_variant' | 'lab_correction' | 'general_feedback';

export interface ContactSubmissionInput {
  name: string;
  topic: ContactTopic;
  reference: string;
  message: string;
  botcheck: boolean;
}

export interface Web3FormsPayload {
  access_key: string;
  name: string;
  topic: ContactTopic;
  reference: string;
  message: string;
  subject: string;
  botcheck: boolean;
}

export type ContactValidationErrorCode = 'missing_required' | 'message_too_long';

export interface ContactValidationResult {
  valid: boolean;
  errorCode?: ContactValidationErrorCode;
}

export function validateContactInput(input: Pick<ContactSubmissionInput, 'name' | 'message'>): ContactValidationResult {
  const trimmedName = input.name.trim();
  const trimmedMessage = input.message.trim();

  if (!trimmedName || !trimmedMessage) {
    return { valid: false, errorCode: 'missing_required' };
  }

  if (input.message.length > CONTACT_MESSAGE_MAX_LENGTH) {
    return { valid: false, errorCode: 'message_too_long' };
  }

  return { valid: true };
}

export function buildWeb3FormsPayload(input: ContactSubmissionInput): Web3FormsPayload {
  return {
    access_key: WEB3FORMS_ACCESS_KEY,
    name: input.name.trim(),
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

  if (code === 'message_too_long') {
    return tr(
      `Details cannot exceed ${CONTACT_MESSAGE_MAX_LENGTH} characters.`,
      `Les détails ne doivent pas dépasser ${CONTACT_MESSAGE_MAX_LENGTH} caractères.`,
      `يجب ألا تتجاوز التفاصيل ${CONTACT_MESSAGE_MAX_LENGTH} حرف.`
    );
  }

  return tr(
    'Please provide both your name and message details.',
    'Veuillez saisir votre nom et les détails du message.',
    'يرجى إدخال الاسم وتفاصيل الرسالة.'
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
