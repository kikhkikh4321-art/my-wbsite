import crypto from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[\s=-]+/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) {
      throw new Error('Invalid Base32 TOTP secret character.');
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(byteLength = 20): string {
  return base32Encode(crypto.randomBytes(byteLength));
}

export function buildOtpAuthUri(params: {
  issuer?: string;
  accountEmail: string;
  secret: string;
}): string {
  const issuer = params.issuer ?? 'MIZANUTRA';
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(params.accountEmail)}`;
  const query = new URLSearchParams({
    secret: params.secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${query.toString()}`;
}

export function computeTotpCode(
  secretBase32: string,
  timestampMs = Date.now(),
  stepSeconds = 30,
  digits = 6
): string {
  const key = base32Decode(secretBase32);
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter), 0);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const codeInt =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  const otp = codeInt % 10 ** digits;
  return String(otp).padStart(digits, '0');
}

export function verifyTotpCode(
  secretBase32: string,
  candidateCode: string,
  timestampMs = Date.now(),
  windowSteps = 1
): boolean {
  const cleaned = candidateCode.trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleaned)) return false;

  const candidateBuf = Buffer.from(cleaned, 'utf8');
  let matched = false;
  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const stepCode = computeTotpCode(secretBase32, timestampMs + delta * 30_000);
    const stepBuf = Buffer.from(stepCode, 'utf8');
    if (candidateBuf.length === stepBuf.length && crypto.timingSafeEqual(candidateBuf, stepBuf)) {
      matched = true;
    }
  }
  return matched;
}

export function deriveTotpEncryptionKey(explicitKey?: string, fallbackKeyMaterial?: Buffer): Buffer {
  const raw = (explicitKey ?? process.env.TOTP_ENCRYPTION_KEY ?? '').trim();
  if (raw) {
    return crypto.createHash('sha256').update(`mizanutra-totp-key:${raw}`, 'utf8').digest();
  }
  if (fallbackKeyMaterial && fallbackKeyMaterial.length > 0) {
    return crypto
      .createHmac('sha256', fallbackKeyMaterial)
      .update('mizanutra-totp-aes-gcm-v1', 'utf8')
      .digest();
  }
  const envSession = (process.env.SESSION_SECRET ?? '').trim();
  if (envSession) {
    return crypto.createHash('sha256').update(`mizanutra-totp-key:${envSession}`, 'utf8').digest();
  }
  throw new Error('Cannot derive TOTP encryption key without TOTP_ENCRYPTION_KEY or SESSION_SECRET.');
}

export function encryptTotpSecret(plainSecret: string, key32Bytes: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key32Bytes, iv);
  const encrypted = Buffer.concat([cipher.update(plainSecret, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptTotpSecret(envelope: string, key32Bytes: Buffer): string {
  const parts = envelope.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Unsupported encrypted TOTP payload format.');
  }
  const iv = Buffer.from(parts[1], 'base64url');
  const tag = Buffer.from(parts[2], 'base64url');
  const cipherText = Buffer.from(parts[3], 'base64url');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key32Bytes, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(cipherText), decipher.final()]);
  return plain.toString('utf8');
}

export function normalizeRecoveryCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function hashRecoveryCode(code: string): string {
  const normalized = normalizeRecoveryCode(code);
  return crypto.createHash('sha256').update(`mizanutra-recovery:${normalized}`, 'utf8').digest('hex');
}

export function generateRecoveryCodes(count = 8): { plainCodes: string[]; hashes: string[] } {
  const plainCodes: string[] = [];
  const hashes: string[] = [];
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < count; i++) {
    const rawBytes = crypto.randomBytes(8);
    let chars = '';
    for (let b = 0; b < 8; b++) {
      chars += charset[rawBytes[b] % charset.length];
    }
    const formatted = `${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
    plainCodes.push(formatted);
    hashes.push(hashRecoveryCode(formatted));
  }
  return { plainCodes, hashes };
}

export function consumeRecoveryCode(
  inputCode: string,
  storedHashes: string[]
): { matched: boolean; remainingHashes: string[] } {
  const normalized = normalizeRecoveryCode(inputCode);
  if (normalized.length < 6 || storedHashes.length === 0) {
    return { matched: false, remainingHashes: storedHashes };
  }
  const targetBuf = Buffer.from(hashRecoveryCode(normalized), 'hex');
  let matchedIndex = -1;
  for (let i = 0; i < storedHashes.length; i++) {
    try {
      const itemBuf = Buffer.from(storedHashes[i], 'hex');
      if (itemBuf.length === targetBuf.length && crypto.timingSafeEqual(itemBuf, targetBuf)) {
        matchedIndex = i;
      }
    } catch {
      // ignore malformed stored hash
    }
  }
  if (matchedIndex === -1) {
    return { matched: false, remainingHashes: storedHashes };
  }
  const remainingHashes = storedHashes.filter((_, idx) => idx !== matchedIndex);
  return { matched: true, remainingHashes };
}
