import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWeb3FormsPayload,
  CONTACT_MESSAGE_MAX_LENGTH,
  getContactValidationMessage,
  submitContactToWeb3Forms,
  validateContactInput,
  WEB3FORMS_ACCESS_KEY,
  WEB3FORMS_SUBMIT_URL,
} from './contactForm';

test('validateContactInput enforces required name, valid email, details, and 2000 char max', () => {
  assert.deepEqual(validateContactInput({ name: '', email: 'user@example.com', message: 'Valid note' }), {
    valid: false,
    errorCode: 'missing_required',
  });
  assert.deepEqual(validateContactInput({ name: '   ', email: 'user@example.com', message: 'Valid note' }), {
    valid: false,
    errorCode: 'missing_required',
  });
  assert.deepEqual(validateContactInput({ name: 'Karim', email: 'user@example.com', message: '   ' }), {
    valid: false,
    errorCode: 'missing_required',
  });
  assert.deepEqual(validateContactInput({ name: 'Karim', email: '', message: 'Valid note' }), {
    valid: false,
    errorCode: 'invalid_email',
  });
  assert.deepEqual(validateContactInput({ name: 'Karim', email: 'not-an-email', message: 'Valid note' }), {
    valid: false,
    errorCode: 'invalid_email',
  });
  assert.deepEqual(validateContactInput({ name: 'Karim', email: 'a@b', message: 'Valid note' }), {
    valid: false,
    errorCode: 'invalid_email',
  });
  assert.deepEqual(validateContactInput({ name: '', email: 'not-an-email', message: '' }), {
    valid: false,
    errorCode: 'invalid_email',
  });
  assert.deepEqual(
    validateContactInput({
      name: 'Karim',
      email: 'karim@example.com',
      message: 'a'.repeat(CONTACT_MESSAGE_MAX_LENGTH + 1),
    }),
    {
      valid: false,
      errorCode: 'message_too_long',
    }
  );
  assert.deepEqual(
    validateContactInput({
      name: 'Karim',
      email: 'karim@example.com',
      message: 'a'.repeat(CONTACT_MESSAGE_MAX_LENGTH),
    }),
    { valid: true }
  );
});

test('buildWeb3FormsPayload includes exact access_key, trimmed fields, email/replyto, botcheck, and subject', () => {
  const payload = buildWeb3FormsPayload({
    name: '  Amina  ',
    email: '  amina@example.com  ',
    topic: 'lab_correction',
    reference: '  CIQUAL 2020 ',
    message: '  Potassium note for chorba frik.  ',
    botcheck: false,
  });

  assert.deepEqual(payload, {
    access_key: WEB3FORMS_ACCESS_KEY,
    name: 'Amina',
    email: 'amina@example.com',
    replyto: 'amina@example.com',
    topic: 'lab_correction',
    reference: 'CIQUAL 2020',
    message: 'Potassium note for chorba frik.',
    subject: 'MIZANUTRA feedback: lab_correction',
    botcheck: false,
  });
  assert.equal(payload.access_key, '44c63ae7-e72f-4d6b-915b-f609c4f832db');
});

test('getContactValidationMessage returns EN/FR/AR strings', () => {
  assert.ok(getContactValidationMessage('missing_required', 'en').includes('name'));
  assert.ok(getContactValidationMessage('missing_required', 'fr').includes('nom'));
  assert.ok(getContactValidationMessage('missing_required', 'ar').includes('الاسم'));
  assert.ok(getContactValidationMessage('invalid_email', 'en').includes('valid email'));
  assert.ok(getContactValidationMessage('invalid_email', 'fr').includes('adresse e-mail valide'));
  assert.ok(getContactValidationMessage('invalid_email', 'ar').includes('بريد إلكتروني صالح'));
  assert.ok(getContactValidationMessage('message_too_long', 'en').includes('2000'));
  assert.ok(getContactValidationMessage('message_too_long', 'fr').includes('2000'));
  assert.ok(getContactValidationMessage('message_too_long', 'ar').includes('2000'));
});

test('submitContactToWeb3Forms POSTs JSON with required headers, replyto email, and checks success === true', async () => {
  let capturedUrl = '';
  let capturedInit: RequestInit | undefined;

  const okFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(url);
    capturedInit = init;
    return new Response(JSON.stringify({ success: true, message: 'Email sent' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const res = await submitContactToWeb3Forms(
    {
      name: 'Yacine',
      email: 'yacine@example.com',
      topic: 'recipe_variant',
      reference: 'Rechta',
      message: 'Traditional white sauce variation.',
      botcheck: false,
    },
    okFetch
  );

  assert.equal(capturedUrl, WEB3FORMS_SUBMIT_URL);
  assert.equal(capturedInit?.method, 'POST');
  assert.deepEqual(capturedInit?.headers, {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  });
  assert.deepEqual(JSON.parse(String(capturedInit?.body)), {
    access_key: '44c63ae7-e72f-4d6b-915b-f609c4f832db',
    name: 'Yacine',
    email: 'yacine@example.com',
    replyto: 'yacine@example.com',
    topic: 'recipe_variant',
    reference: 'Rechta',
    message: 'Traditional white sauce variation.',
    subject: 'MIZANUTRA feedback: recipe_variant',
    botcheck: false,
  });
  assert.deepEqual(res, { success: true, apiMessage: 'Email sent' });
});

test('submitContactToWeb3Forms returns success: false on API failure or non-JSON response', async () => {
  const apiFailFetch = (async () =>
    new Response(JSON.stringify({ success: false, message: 'Invalid key' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;

  const resFail = await submitContactToWeb3Forms(
    {
      name: 'Yacine',
      email: 'yacine@example.com',
      topic: 'general_feedback',
      reference: '',
      message: 'Translation comment.',
      botcheck: false,
    },
    apiFailFetch
  );
  assert.deepEqual(resFail, { success: false, apiMessage: 'Invalid key' });

  const invalidJsonFetch = (async () =>
    new Response('Service Unavailable', { status: 503 })) as typeof fetch;

  const resInvalidJson = await submitContactToWeb3Forms(
    {
      name: 'Yacine',
      email: 'yacine@example.com',
      topic: 'general_feedback',
      reference: '',
      message: 'Translation comment.',
      botcheck: false,
    },
    invalidJsonFetch
  );
  assert.deepEqual(resInvalidJson, { success: false });
});
