import 'dotenv/config';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { hashPassword, validateEmail, validatePasswordStrength } from '../auth.ts';
import { createDataStoreFromEnv } from '../store.ts';

function readArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const eq = process.argv.find((a) => a.startsWith(`${flag}=`));
  return eq ? eq.slice(flag.length + 1) : undefined;
}

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const store = createDataStoreFromEnv();
  try {
    await store.init();
    const emailInput = readArg('--email') ?? (await rl.question('Admin email: '));
    const email = validateEmail(emailInput);
    if (!email) {
      console.error('Error: Valid email address is required.');
      process.exit(1);
    }

    const nameInput =
      readArg('--name') ?? (await rl.question('Display name [Encyclopedia Administrator]: '));
    const displayName = nameInput.trim() || 'Encyclopedia Administrator';

    const passwordInput =
      readArg('--password') ?? (await rl.question('Password (min 10 chars, letter+number): '));
    const pwErr = validatePasswordStrength(passwordInput);
    if (pwErr) {
      console.error(`Error: ${pwErr}`);
      process.exit(1);
    }

    const reviewerInput = (readArg('--reviewer-id') ?? '').trim();
    if (reviewerInput) {
      const { findExpertReviewer } = await import('../../src/data/reviewers.ts');
      if (!findExpertReviewer(reviewerInput)) {
        console.error(`Error: Reviewer ID "${reviewerInput}" was not found in src/data/reviewers.ts.`);
        process.exit(1);
      }
    }

    const passwordHash = await hashPassword(passwordInput);
    const existing = store.findUserByEmail(email);

    await store.mutate((draft) => {
      if (existing) {
        const target = draft.users.find((u) => u.id === existing.id);
        if (target) {
          target.role = 'admin';
          target.displayName = displayName;
          target.passwordHash = passwordHash;
          target.emailVerified = true;
          if (reviewerInput) {
            target.reviewerId = reviewerInput;
          }
        }
      } else {
        draft.users.push({
          id: `adm-${crypto.randomUUID()}`,
          email,
          displayName,
          role: 'admin',
          reviewerId: reviewerInput || null,
          passwordHash,
          createdAt: new Date().toISOString(),
          emailVerified: true,
          totpSecret: null,
          totpEnabled: false,
          totpRecoveryHashes: [],
        });
      }
      draft.auditLog.unshift({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actorEmail: email,
        action: existing ? 'PROMOTE_ADMIN_CLI' : 'CREATE_ADMIN_CLI',
        target: `user:${email}`,
      });
    });

    console.log(`Administrator account ${existing ? 'updated' : 'created'} in ${store.driver} store: ${email}`);
  } finally {
    await store.close();
    rl.close();
  }
}

main().catch((err) => {
  console.error('Failed to create admin:', err);
  process.exit(1);
});
