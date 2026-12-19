import nodemailer from 'nodemailer';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface Mailer {
  readonly isConfigured: boolean;
  sendMail(message: EmailMessage): Promise<void>;
}

export function createMailerFromEnv(): Mailer {
  const smtpUrl = (process.env.SMTP_URL ?? '').trim();
  const smtpHost = (process.env.SMTP_HOST ?? '').trim();
  const fromAddress = (process.env.SMTP_FROM ?? '').trim();

  if (!smtpUrl && !smtpHost) {
    return {
      isConfigured: false,
      async sendMail(): Promise<void> {
        throw new Error('SMTP is not configured.');
      },
    };
  }

  if (!fromAddress) {
    throw new Error(
      'SMTP_FROM must be explicitly configured when SMTP_URL or SMTP_HOST is set.'
    );
  }

  const transporter = smtpUrl
    ? nodemailer.createTransport(smtpUrl)
    : nodemailer.createTransport({
        host: smtpHost,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth:
          process.env.SMTP_USER && process.env.SMTP_PASS
            ? {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS,
              }
            : undefined,
      });

  return {
    isConfigured: true,
    async sendMail(message: EmailMessage): Promise<void> {
      await transporter.sendMail({
        from: fromAddress,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
    },
  };
}

export function buildVerificationEmail(params: {
  displayName: string;
  appUrl: string;
  token: string;
}): Omit<EmailMessage, 'to'> {
  const base = params.appUrl.replace(/\/+$/, '');
  const verifyUrl = `${base}/login?verifyToken=${encodeURIComponent(params.token)}`;
  return {
    subject: 'MIZANUTRA — Verify your email address',
    text: [
      `Hello ${params.displayName},`,
      '',
      'Please verify your MIZANUTRA email address using the link or verification token below (valid for 24 hours):',
      verifyUrl,
      `Verification token: ${params.token}`,
      '',
      'If you did not create this account, you can safely ignore this message.',
    ].join('\n'),
  };
}

export function buildPasswordResetEmail(params: {
  displayName: string;
  appUrl: string;
  token: string;
}): Omit<EmailMessage, 'to'> {
  const base = params.appUrl.replace(/\/+$/, '');
  const resetUrl = `${base}/login?resetToken=${encodeURIComponent(params.token)}`;
  return {
    subject: 'MIZANUTRA — Password reset instructions',
    text: [
      `Hello ${params.displayName},`,
      '',
      'A password reset was requested for your MIZANUTRA account. Use the link or token below within 60 minutes:',
      resetUrl,
      `Reset token: ${params.token}`,
      '',
      'If you did not request a password reset, you can ignore this message.',
    ].join('\n'),
  };
}
