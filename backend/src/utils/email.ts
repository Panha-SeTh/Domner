// ── Email delivery via HTTP API ───────────────────────────────────────────────
// Primary:  Brevo       (300 free emails/day)  — https://app.brevo.com
// Fallback: MailerSend  (3,000 free/month)     — https://app.mailersend.com
//
// Uses Node's built-in fetch — no nodemailer, no SMTP, no blocked ports.
// Set BREVO_API_KEY and/or MAILERSEND_API_KEY in .env to enable live sending.
// If neither key is set the code falls back to console.log (DEV mode).

import { FRONTEND_URL } from '../config/urls';

const FROM_ADDRESS = process.env.EMAIL_FROM ?? 'Domner Team <noreply@domner.app>';

// Extract plain "Name <addr>" → { name, email } for provider payloads
const parseFrom = (from: string) => {
  const match = from.match(/^(.+?)\s*<(.+?)>$/);
  if (match) return { name: match[1].trim(), email: match[2].trim() };
  return { name: 'Domner Team', email: from.trim() };
};

// ── Provider: Brevo ──────────────────────────────────────────────────────────
const sendViaBrevo = async (
  to: string,
  subject: string,
  html: string,
): Promise<string> => {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) throw new Error('BREVO_API_KEY not set');

  const sender = parseFrom(FROM_ADDRESS);

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender,
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10_000), // 10 s hard timeout
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // The body carries the reason (unverified sender, blocked, bad key), so it
    // is worth logging in full rather than only the status code.
    throw new Error(`Brevo HTTP ${res.status}: ${JSON.stringify(body)}`);
  }

  // The message id is how a single email is traced in Brevo's own logs, which
  // is where its delivery status (delivered / spam / bounced / blocked) is.
  return (body as { messageId?: string }).messageId || '';
};

// ── Provider: MailerSend ─────────────────────────────────────────────────────
const sendViaMailerSend = async (
  to: string,
  subject: string,
  html: string,
): Promise<void> => {
  const apiKey = process.env.MAILERSEND_API_KEY;
  if (!apiKey) throw new Error('MAILERSEND_API_KEY not set');

  const sender = parseFrom(FROM_ADDRESS);

  const res = await fetch('https://api.mailersend.com/v1/email', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: { email: sender.email, name: sender.name },
      to: [{ email: to }],
      subject,
      html,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`MailerSend HTTP ${res.status}: ${body}`);
  }
};

// ── Public API — same signature as before ────────────────────────────────────

const isProduction = () => process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

/**
 * Called when no email provider is configured.
 *
 * In development and in the test suite the code is printed to the console, so
 * the whole flow can be exercised without a mail provider. In production this
 * is an error: the caller has already told the user an email is on its way,
 * and saying so while nothing was sent leaves them waiting for a message
 * that never arrives — with no way to tell that it never did.
 */
const noProviderConfigured = (
  label: string,
  to: string,
  code: string,
  link: string
): void => {
  if (isProduction()) {
    throw new Error(
      `No email provider is configured, so the ${label} for ${to} could not be sent. ` +
      'Set BREVO_API_KEY or MAILERSEND_API_KEY on the backend.'
    );
  }

  console.warn(
    `⚠️  Neither BREVO_API_KEY nor MAILERSEND_API_KEY is set. ` +
    `Running in DEV mode — ${label} codes will be logged to the console.`
  );
  console.log('\n========================================');
  console.log(`📧 [DEV] ${label} for: ${to}`);
  console.log(`🔑 Code: ${code}`);
  console.log(`🔗 Link: ${link}`);
  console.log('========================================\n');
};

export const sendVerificationEmail = async (
  to: string,
  code: string,
  uuidTokenOrUrl?: string,
  locale: string = 'en',
  resend: boolean = false,
): Promise<void> => {
  const frontendBase = FRONTEND_URL;
  const verifyLink = uuidTokenOrUrl?.startsWith('http')
    ? uuidTokenOrUrl
    : `${frontendBase}/auth/verify?email=${encodeURIComponent(to)}&code=${uuidTokenOrUrl}`;

  // ── DEV fallback ─────────────────────────────────────────────────────────
  const hasBrevo = !!process.env.BREVO_API_KEY;
  const hasMailerSend = !!process.env.MAILERSEND_API_KEY;

  if (!hasBrevo && !hasMailerSend) {
    noProviderConfigured('Verification email', to, code, verifyLink);
    return;
  }

  // ── Build bilingual HTML ─────────────────────────────────────────────────
  const isKm = locale === 'km';

  // A resend is a *different* message, not a copy of the first one.
  //
  // Two identical emails (same subject, same body, only the code differs) are
  // what Gmail folds into one thread and what its spam classifier scores
  // highest — the second one then disappears into the thread or into the spam
  // folder, and the person cannot tell which email holds the current code.
  // A different subject line, a different opening line and the time it was
  // sent keep every message distinguishable.
  const sentAtUtc = new Date().toISOString().slice(11, 16);

  const subject = resend
    ? (isKm ? 'លេខកូដផ្ទៀងផ្ទាត់ថ្មី សម្រាប់ Domner' : 'Your new Domner verification code')
    : (isKm ? 'ផ្ទៀងផ្ទាត់អាសយដ្ឋានអ៊ីមែលរបស់អ្នក' : 'Verify Your Email Address');
  const welcome = isKm ? 'សូមស្វាគមន៍មកកាន់ Domner!' : 'Welcome to Domner!';
  const heading = resend
    ? (isKm ? 'លេខកូដថ្មី' : 'Here is your new code')
    : welcome;
  const verifyInst = resend
    ? (isKm
      ? 'អ្នកបានស្នើសុឆ្នាឆ្នេះដើម្បីផ្ញើលេខកូដថ្មី។ សូមប្រើលេខកូដខាងក្រោម៖'
      : 'You asked for a new code. Use the one below — it replaces the previous one:')
    : (isKm
      ? 'ចុចប៊ូតុងខាងក្រោមដើម្បីផ្ទៀងផ្ទាត់អ៊ីមែលរបស់អ្នកភ្លាមៗ ហើយចូលប្រើគណនី៖'
      : 'Click the button below to instantly verify your email and log in:');
  const verifyBtn = isKm ? 'ផ្ទៀងផ្ទាត់អ៊ីមែលដោយស្វ័យប្រវត្តិ' : 'Verify Email Automatically';
  const manualInst = isKm
    ? 'ឬបញ្ចូលលេខកូដ ៦ ខ្ទង់នេះនចៅលើគេហទំព័រដោយដៃ៖'
    : 'Or manually enter this 6-digit code on the website:';
  const expireInst = isKm
    ? 'លេខកូដ និងតំណនេះនឹងផុតកំណត់ក្នុងរយៈពេល ១៥ នាទី។'
    : 'This code and link will expire in 15 minutes.';
  const cancelInst = isKm
    ? 'ប្រសិនបើអ្នកមិនបានស្នើសុឆ្នាឆ្នេះទេ សូមព្រងើយកន្តើយនឹងអ៊ីមែលនេះ។'
    : 'If you did not request this, please ignore this email.';
  // Asking for a new code replaces the previous one, so the person must know
  // that an older email no longer works — otherwise they enter the code from
  // the first email and are told it is invalid.
  const replaceInst = resend
    ? (isKm
      ? 'លេខកូដនេះជាការជំនួសលេខកូដដែលយើងបានផ្ញើមុនម្តង។'
      : 'This code replaces any code we sent before — use the newest one.')
    : '';
  // The time, so two emails in the same thread can be told apart.
  const sentInst = isKm
    ? `លេខកូដនេះត្រូវបានផ្ញើមៀង ${sentAtUtc} UTC។`
    : `This code was sent at ${sentAtUtc} UTC.`;



  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; text-align: center;">
      <h2>${heading}</h2>

      <p>${verifyInst}</p>
      <div style="margin: 30px 0;">
        <a href="${verifyLink}" style="display:inline-block; padding:14px 28px; background-color:#4F46E5; color:#ffffff; text-decoration:none; border-radius:8px; font-weight:bold; font-size:16px;">
          ${verifyBtn}
        </a>
      </div>

      <p style="color: #666; margin-top: 20px;">${manualInst}</p>
      <h1 style="font-size: 36px; letter-spacing: 5px; color: #4F46E5; background: #F3F4F6; padding: 10px; border-radius: 8px;">
        ${code}
      </h1>

      <p style="font-size: 12px; color: #999; margin-top: 30px;">${sentInst}</p>
      <p style="font-size: 12px; color: #999; margin-top: 5px;">${expireInst}</p>
      ${replaceInst ? `<p style="font-size: 12px; color: #999; margin-top: 5px;">${replaceInst}</p>` : ''}
      <p style="font-size: 12px; color: #999; margin-top: 5px;">${cancelInst}</p>
    </div>
  `;

  await deliver(to, subject, html, `Verification email (locale: ${locale})`);
};

/**
 * The "set or reset your password" email.
 *
 * Used by both flows that need one: a user who forgot the password of an
 * email account, and a user who signed up with Google and wants to add a
 * password so the sign-in form works for them too.
 *
 * Bilingual, like every other email we send, because accounts do not record a
 * language. The link points at the frontend, which then posts the new password
 * to the API together with the code.
 */
export const sendPasswordResetEmail = async (
  to: string,
  code: string,
  resetUrl: string,
  locale: string = 'en',
): Promise<void> => {
  const hasBrevo = !!process.env.BREVO_API_KEY;
  const hasMailerSend = !!process.env.MAILERSEND_API_KEY;

  if (!hasBrevo && !hasMailerSend) {
    noProviderConfigured('Password reset email', to, code, resetUrl);
    return;
  }

  const isKm = locale === 'km';
  const sentAtUtc = new Date().toISOString().slice(11, 16);
  const subject = isKm ? 'កំណត់ពាក្យសម្ងាត់ Domner របស់អ្នកឡើងវិញ' : 'Set your Domner password';
  const intro = isKm
    ? 'យើងបានទទួលសំណើសមួយដើម្បីកំណត់ពាក្យសម្ងាត់សម្រាប់គណនី Domner របស់អ្នក។ ចុចប៊ូតុងខាងក្រោម ឬបញ្ចូលលេខកូដនៅលើគេហទំព័រ៖'
    : 'We received a request to set a password for your Domner account. Click the button below, or enter the 6-digit code on the website:';
  const button = isKm ? 'កំណត់ពាក្យសម្ងាត់' : 'Set a new password';
  const manualInst = isKm
    ? 'ឬបញ្ចូលលេខកូដ ៦ ខ្ទង់នេះនចៅលើគេហទំព័រដោយដៃ៖'
    : 'Or manually enter this 6-digit code on the website:';
  const expireInst = isKm
    ? 'លេខកូដ និងតំណនេះនឹងផុតកំណត់ក្នុងរយៈពេល ១៥ នាទី។'
    : 'This code and link will expire in 15 minutes.';
  const ignoreInst = isKm
    ? 'ប្រសិនបើអ្នកមិនបានស្នើសុឆ្នាឆ្នេះទេ សូមមិនអើពើន្ត្រឹមទេ ពាក្យសម្ងាត់របស់អ្នកនឹងនៅដដែរ។'
    : 'If you did not request this, please ignore this email — your password stays unchanged.';
  const replaceInst = isKm
    ? 'លេខកូដនេះជាការជំនួសលេខកូដដែលយើងបានផ្ញើមុនម្តង។'
    : 'This code replaces any code we sent before — use the newest one.';
  const sentInst = isKm
    ? `លេខកូដនេះត្រូវបានផ្ញើមៀង ${sentAtUtc} UTC។`
    : `This code was sent at ${sentAtUtc} UTC.`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; text-align: center;">
      <h2>${isKm ? 'កំណត់ពាក្យសម្ងាត់ Domner' : 'Set your Domner password'}</h2>

      <p>${intro}</p>
      <div style="margin: 30px 0;">
        <a href="${resetUrl}" style="display:inline-block; padding:14px 28px; background-color:#4F46E5; color:#ffffff; text-decoration:none; border-radius:8px; font-weight:bold; font-size:16px;">
          ${button}
        </a>
      </div>

      <p style="color: #666; margin-top: 20px;">${manualInst}</p>
      <h1 style="font-size: 36px; letter-spacing: 5px; color: #4F46E5; background: #F3F4F6; padding: 10px; border-radius: 8px;">
        ${code}
      </h1>

      <p style="font-size: 12px; color: #999; margin-top: 30px;">${sentInst}</p>
      <p style="font-size: 12px; color: #999; margin-top: 5px;">${expireInst}</p>
      <p style="font-size: 12px; color: #999; margin-top: 5px;">${replaceInst}</p>
      <p style="font-size: 12px; color: #999; margin-top: 5px;">${ignoreInst}</p>
    </div>
  `;

  await deliver(to, subject, html, `Password reset email (locale: ${locale})`);
};

// ── Shared delivery: Brevo first, then MailerSend ────────────────────────────
const deliver = async (to: string, subject: string, html: string, label: string): Promise<void> => {
  const failures: string[] = [];

  if (process.env.BREVO_API_KEY) {
    try {
      const messageId = await sendViaBrevo(to, subject, html);
      console.log(
        `✅ [Brevo] ${label} sent to ${to}` +
        (messageId ? ` (messageId ${messageId})` : '')
      );
      return;
    } catch (err) {
      const reason = (err as Error).message;
      failures.push(`Brevo: ${reason}`);
      console.warn(`⚠️  Brevo failed — falling back to MailerSend (if configured). Reason: ${reason}`);
    }
  }

  if (process.env.MAILERSEND_API_KEY) {
    try {
      await sendViaMailerSend(to, subject, html);
      console.log(`✅ [MailerSend] ${label} sent to ${to}`);
      return;
    } catch (err) {
      const reason = (err as Error).message;
      failures.push(`MailerSend: ${reason}`);
      console.warn(`⚠️  MailerSend failed. Reason: ${reason}`);
    }
  }

  // Every provider was tried and none of them worked. Say so, instead of
  // returning as if the mail had gone out: the caller then rolls back and
  // tells the user the message could not be sent, which is the truth.
  throw new Error(
    `Could not send the ${label} to ${to}. ` +
    (failures.length
      ? failures.join('; ')
      : 'No email provider is configured (set BREVO_API_KEY or MAILERSEND_API_KEY).')
  );
};

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

type EmailVerdict = 'legitimate' | 'scam' | 'outdated' | 'unverifiable';

/** Same wording as the verify page (frontend/messages, verify.*), so email and inbox agree. */
const VERDICT_EMAIL: Record<EmailVerdict, { en: string; km: string; color: string; background: string }> = {
  legitimate: { en: 'Looks legitimate', km: 'មើលទៅពិតប្រាកដ', color: '#047857', background: '#ECFDF5' },
  scam: { en: 'Scam — do not apply', km: 'ក្លែងក្លាយ — កុំដាក់ពាក្យ', color: '#BE123C', background: '#FFF1F2' },
  outdated: { en: 'Out of date', km: 'ហួសសម័យ', color: '#92400E', background: '#FFFBEB' },
  unverifiable: { en: 'Could not verify', km: 'មិនអាចផ្ទៀងផ្ទាត់បាន', color: '#334155', background: '#F1F5F9' }
};

export interface VerdictEmailInput {
  name: string;
  requestTitle: string;
  verdict: EmailVerdict;
  /** The reviewer's explanation to the student, if they wrote one. */
  response: string | null;
  reviewerName: string | null;
}

/**
 * The result email: the verdict and the reviewer's own explanation, together,
 * so the verdict is never read without the reason for it. Bilingual because
 * accounts do not record a language. Everything the student or reviewer typed
 * is escaped — this HTML is sent to a real inbox.
 */
export const buildVerdictEmail = (input: VerdictEmailInput): { subject: string; html: string } => {
  const verdict = VERDICT_EMAIL[input.verdict];
  const inboxLink = `${FRONTEND_URL}/verify`;
  const response = input.response?.trim()
    ? `<p style="margin: 12px 0 0; color: #1F2937; text-align: left; white-space: pre-line;">${escapeHtml(input.response.trim())}</p>`
    : '';
  const reviewer = input.reviewerName
    ? `<p style="margin: 12px 0 0; font-size: 12px; color: #6B7280; text-align: left;">Checked by ${escapeHtml(input.reviewerName)} · បានពិនិត្យដោយ ${escapeHtml(input.reviewerName)}</p>`
    : '';

  const subject = `Result: ${verdict.en} · លទ្ធផល៖ ${verdict.km}`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; text-align: center;">
      <h2>Hi ${escapeHtml(input.name)},</h2>
      <p>Our team has finished checking what you sent us:<br/>
         ក្រុមការងាររបស់យើងបានពិនិត្យរួចរាល់នូវអ្វីដែលអ្នកបានផ្ញើមក៖</p>
      <p style="font-weight: bold; background: #F3F4F6; padding: 12px; border-radius: 8px;">${escapeHtml(input.requestTitle)}</p>

      <div style="background: ${verdict.background}; border: 1px solid ${verdict.color}; border-radius: 12px; padding: 16px 20px; margin: 24px 0;">
        <p style="margin: 0; font-size: 20px; font-weight: bold; color: ${verdict.color}; text-align: left;">${verdict.en}</p>
        <p style="margin: 4px 0 0; font-size: 16px; font-weight: bold; color: ${verdict.color}; text-align: left;">${verdict.km}</p>
        ${response}
        ${reviewer}
      </div>

      <div style="margin: 30px 0;">
        <a href="${inboxLink}" style="display:inline-block; padding:14px 28px; background-color:#4F46E5; color:#ffffff; text-decoration:none; border-radius:8px; font-weight:bold; font-size:16px;">
          View in Domner · មើលនៅក្នុង Domner
        </a>
      </div>
      <p style="font-size: 12px; color: #999;">
        You are receiving this because you asked Domner to check a scholarship.<br/>
        អ្នកទទួលបានអ៊ីមែលនេះ ព្រោះអ្នកបានស្នើឱ្យ Domner ពិនិត្យអាហារូបករណ៍មួយ។
      </p>
    </div>
  `;

  return { subject, html };
};

/** Emails a student the result of their verification request. */
export const sendVerdictEmail = async (to: string, input: VerdictEmailInput): Promise<void> => {
  if (process.env.NODE_ENV === 'test') return;
  const { subject, html } = buildVerdictEmail(input);

  if (!process.env.BREVO_API_KEY && !process.env.MAILERSEND_API_KEY) {
    console.log(`📧 [DEV] Verdict email for ${to} — ${subject}${input.response ? ` — "${input.response}"` : ''}`);
    return;
  }

  await deliver(to, subject, html, 'Verdict email');
};

export const sendPremiumWelcomeEmail = async (to: string, name: string): Promise<void> => {
  if (process.env.NODE_ENV === 'test') return;
  const subject = `Welcome to Domner Premium! · សូមស្វាគមន៍មកកាន់ Domner Premium!`;
  
  const frontendUrl = FRONTEND_URL;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; text-align: center;">
      <h2>Hi ${escapeHtml(name)},</h2>
      <p>Your account has been successfully upgraded to <strong>Domner Premium</strong>!<br/>
         គណនីរបស់អ្នកត្រូវបានដំឡើងទៅ <strong>Domner Premium</strong> ដោយជោគជ័យ!</p>
         
      <div style="background: #F0F9FF; border: 1px solid #0EA5E9; border-radius: 12px; padding: 16px 20px; margin: 24px 0;">
        <p style="margin: 0; font-size: 16px; font-weight: bold; color: #0369A1; text-align: left;">
          You can now verify up to 100 links per week and access all premium quizzes.<br/><br/>
          ឥឡូវនេះអ្នកអាចផ្ទៀងផ្ទាត់តំណភ្ជាប់រហូតដល់ ១០០ ក្នុងមួយសប្តាហ៍ និងប្រើប្រាស់សំណួរពិសេសៗទាំងអស់។
        </p>
      </div>

      <div style="margin: 30px 0;">
        <a href="${frontendUrl}/profile" style="display:inline-block; padding:14px 28px; background-color:#4F46E5; color:#ffffff; text-decoration:none; border-radius:8px; font-weight:bold; font-size:16px;">
          View Profile · មើលប្រវត្តិរូប
        </a>
      </div>
    </div>
  `;

  if (!process.env.BREVO_API_KEY && !process.env.MAILERSEND_API_KEY) {
    console.log(`📧 [DEV] Premium Welcome email for ${to}`);
    return;
  }

  await deliver(to, subject, html, 'Premium Welcome email');
};

export const sendRoleChangeEmail = async (to: string, name: string, newRole: string): Promise<void> => {
  if (process.env.NODE_ENV === 'test') return;
  const subject = `Your role has been updated · តួនាទីរបស់អ្នកត្រូវបានធ្វើបច្ចុប្បន្នភាព`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; text-align: center;">
      <h2>Hi ${escapeHtml(name)},</h2>
      <p>An administrator has changed your account role.<br/>
         អ្នកគ្រប់គ្រងបានផ្លាស់ប្តូរតួនាទីគណនីរបស់អ្នក។</p>
         
      <div style="background: #F3F4F6; border-radius: 12px; padding: 16px 20px; margin: 24px 0;">
        <p style="margin: 0; font-size: 18px; font-weight: bold; color: #1F2937; text-align: center;">
          New Role / តួនាទីថ្មី៖ ${escapeHtml(newRole.toUpperCase())}
        </p>
      </div>
    </div>
  `;

  if (!process.env.BREVO_API_KEY && !process.env.MAILERSEND_API_KEY) {
    console.log(`📧 [DEV] Role Change email for ${to} to ${newRole}`);
    return;
  }

  await deliver(to, subject, html, 'Role Change email');
};

export const sendPaymentRejectedEmail = async (to: string, name: string): Promise<void> => {
  if (process.env.NODE_ENV === 'test') return;
  const subject = `Notice regarding your payment · ព័ត៌មានអំពីការបង់ប្រាក់របស់អ្នក`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; text-align: center;">
      <h2>Hi ${escapeHtml(name)},</h2>
      <p>We are sorry to inform you that your manual payment submission could not be verified and has been rejected by our team.<br/>
         យើងសូមអភ័យទោសដែលការបញ្ជូនការបង់ប្រាក់របស់អ្នកមិនអាចផ្ទៀងផ្ទាត់បាន ហើយត្រូវបានបដិសេធដោយក្រុមការងាររបស់យើង។</p>
         
      <div style="background: #FEE2E2; border-radius: 12px; padding: 16px 20px; margin: 24px 0;">
        <p style="margin: 0; font-size: 16px; font-weight: bold; color: #991B1B; text-align: left;">
          Please ensure that you uploaded a valid receipt or correct transaction ID.<br/><br/>
          សូមប្រាកដថាអ្នកបានបញ្ចូលបង្កាន់ដៃត្រឹមត្រូវ ឬលេខសម្គាល់ប្រតិបត្តិការត្រឹមត្រូវ។
        </p>
      </div>

      <p>If you believe this was a mistake or need further assistance, please contact our support team.<br/>
         ប្រសិនបើអ្នកគិតថានេះជាការភាន់ច្រឡំ ឬត្រូវការជំនួយបន្ថែម សូមទាក់ទងក្រុមគាំទ្ររបស់យើង។</p>
    </div>
  `;

  if (!process.env.BREVO_API_KEY && !process.env.MAILERSEND_API_KEY) {
    console.log(`📧 [DEV] Payment Rejected email for ${to}`);
    return;
  }

  await deliver(to, subject, html, 'Payment Rejected email');
};