/**
 * Sends the review team a message when a student asks us to check something.
 *
 * Telegram rather than email: no SMTP, domain or deliverability setup, it is
 * what the team already uses, and a group chat means whoever is free can pick
 * a request up. One HTTPS POST, no dependency.
 *
 * Note this is one-directional. A Telegram bot cannot message a user who has
 * not messaged it first, which is why the *student's* answer goes to their
 * in-app inbox instead.
 *
 * Disabled unless TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are set — the app
 * runs perfectly well without it.
 */

import dotenv from 'dotenv';

const TOKEN = () => {
  if (!process.env.TELEGRAM_BOT_TOKEN) dotenv.config();
  return process.env.TELEGRAM_BOT_TOKEN;
};
const CHAT_ID = () => {
  if (!process.env.TELEGRAM_CHAT_ID) dotenv.config();
  return process.env.TELEGRAM_CHAT_ID;
};

export const isTelegramConfigured = (): boolean => Boolean(TOKEN() && CHAT_ID());

/** Telegram's MarkdownV2 reserves these; escape before interpolating. */
const escape = (value: string): string =>
  value.replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, m => `\\${m}`);

/**
 * Best-effort: never throws and never blocks the caller's response. A failed
 * notification must not fail a student's submission — the request is already
 * saved and visible in the admin queue regardless.
 */
export const notifyTeam = async (text: string): Promise<boolean> => {
  if (!isTelegramConfigured()) {
    console.warn(
      `⚠️ Telegram notification skipped: ${!TOKEN() ? 'TELEGRAM_BOT_TOKEN is missing' : ''} ${!CHAT_ID() ? 'TELEGRAM_CHAT_ID is missing' : ''}`
    );
    return false;
  }
  if (process.env.NODE_ENV === 'test') return false;

  try {
    const res = await fetch(`https://api.telegram.org/bot${TOKEN()}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID(),
        text,
        parse_mode: 'MarkdownV2',
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(5000)
    });

    if (!res.ok) {
      console.error('❌ Telegram notification failed:', res.status, await res.text().catch(() => ''));
      return false;
    }
    console.log('✅ Telegram notification sent successfully to chat', CHAT_ID());
    return true;
  } catch (err) {
    console.error('Telegram notification error:', err instanceof Error ? err.message : err);
    return false;
  }
};

/**
 * Sends a message along with a photo to the Telegram group.
 */
export const notifyTeamWithPhoto = async (text: string, photoBuffer: Buffer, filename: string): Promise<boolean> => {
  if (!isTelegramConfigured()) return false;
  if (process.env.NODE_ENV === 'test') return false;

  try {
    const form = new FormData();
    form.append('chat_id', CHAT_ID());
    form.append('caption', text);
    form.append('parse_mode', 'MarkdownV2');
    
    // Native fetch requires a Blob for file uploads instead of a Node Buffer
    const blob = new Blob([new Uint8Array(photoBuffer)], { type: 'image/jpeg' });
    form.append('photo', blob, filename);

    const res = await fetch(`https://api.telegram.org/bot${TOKEN()}/sendPhoto`, {
      method: 'POST',
      body: form,
    });

    if (!res.ok) {
      console.error('❌ Telegram photo notification failed:', res.status, await res.text().catch(() => ''));
      return false;
    }
    console.log('✅ Telegram photo sent successfully');
    return true;
  } catch (err) {
    console.error('Telegram photo error:', err instanceof Error ? err.message : err);
    return false;
  }
};

const getCambodiaTimestamp = (): string =>
  new Date().toLocaleString('en-GB', {
    timeZone: 'Asia/Phnom_Penh',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });

export interface RequestAlert {
  id: number;
  title: string;
  url: string | null;
  note: string | null;
  riskLevel: string;
  findings: string[];
  submittedBy: string;
  /** Screenshots attached. They are not forwarded: the admin queue shows them behind a login. */
  imageCount?: number;
}

const RISK_ICON: Record<string, string> = {
  high: '🔴',
  caution: '🟠',
  low: '🟢'
};

/** Formats and sends the "new request" alert. */
export const notifyNewRequest = async (alert: RequestAlert): Promise<boolean> => {
  const icon = RISK_ICON[alert.riskLevel] ?? '⚪';
  const time = getCambodiaTimestamp();

  const lines = [
    `${icon} *New verification request \\#${alert.id}*`,
    '',
    `*What:* ${escape(alert.title)}`,
    alert.url ? `*Link:* ${escape(alert.url)}` : '*Link:* none given',
    ...(alert.imageCount
      ? [`*Screenshots:* ${alert.imageCount} attached — open the admin queue to view`]
      : []),
    `*From:* ${escape(alert.submittedBy)}`,
    `*Auto\\-check:* ${escape(alert.riskLevel)}`
  ];

  if (alert.note) lines.push(`*They said:* ${escape(alert.note)}`);

  if (alert.findings.length > 0) {
    lines.push('', '*Flags:*');
    for (const finding of alert.findings.slice(0, 5)) lines.push(`• ${escape(finding)}`);
  }

  lines.push('', `⏰ *Time:* ${escape(time)} \\(Cambodia\\)`);

  return notifyTeam(lines.join('\n'));
};

export interface InquiryAlert {
  id?: number;
  userId?: number | null;
  userName?: string | null;
  userEmail?: string | null;
  organization: string;
  contact: string;
  message: string;
  sourcePage?: string;
}

/** Formats and sends the "new inquiry" alert to the team. */
export const notifyNewInquiry = async (inquiry: InquiryAlert): Promise<boolean> => {
  const time = getCambodiaTimestamp();

  const lines = [
    `📢 *New Promote / Contact Inquiry*${inquiry.id ? ` \\#${inquiry.id}` : ''}`,
    '',
    `👤 *Verified Account:* ${escape(inquiry.userName || 'Unknown')}`,
    `📧 *Account Email:* ${escape(inquiry.userEmail || 'Unknown')}`,
    inquiry.userId ? `🆔 *User ID:* \\#${inquiry.userId}` : '',
    '',
    `🏢 *Organization Stated:* ${escape(inquiry.organization)}`,
    `📞 *Contact Info Stated:* ${escape(inquiry.contact)}`,
    inquiry.sourcePage ? `📍 *Source:* ${escape(inquiry.sourcePage)}` : '',
    '',
    `💬 *Message:*`,
    escape(inquiry.message),
    '',
    `⏰ *Time:* ${escape(time)} \\(Cambodia\\)`
  ].filter(Boolean);

  return notifyTeam(lines.join('\n'));
};

export const notifyPaymentSuccess = async (data: { tranId: string, amount: string | number, currency: string, userId: number, userName: string, userEmail?: string, status: string }): Promise<boolean> => {
  const text = 
    `💰 *Payment Success*\n\n` +
    `*User:* ${escape(data.userName)} \\(ID: ${escape(String(data.userId))}\\)\n` +
    (data.userEmail ? `*Email:* ${escape(data.userEmail)}\n` : '') +
    `*Amount:* ${escape(String(data.amount))} ${escape(data.currency)}\n` +
    `*Status:* ${escape(data.status)}\n` +
    `*Tran ID:* ${escape(data.tranId)}`;
  return notifyTeam(text);
};

export const notifyPaymentRejected = async (data: { tranId: string, amount: string | number, currency: string, userId: number, userName: string, userEmail?: string, adminName: string }): Promise<boolean> => {
  const text = 
    `❌ *Payment Rejected*\n\n` +
    `*User:* ${escape(data.userName)} \\(ID: ${escape(String(data.userId))}\\)\n` +
    (data.userEmail ? `*Email:* ${escape(data.userEmail)}\n` : '') +
    `*Amount:* ${escape(String(data.amount))} ${escape(data.currency)}\n` +
    `*Tran ID:* ${escape(data.tranId)}\n` +
    `*Rejected By:* ${escape(data.adminName)}`;
  return notifyTeam(text);
};

export interface ManualPaymentAlert {
  tranId: string;
  providerTranId?: string;
  amount: number;
  currency: string;
  userId?: number;
  userName?: string;
  userEmail?: string;
}

export const notifyManualPayment = async (payment: ManualPaymentAlert, photoBuffer?: Buffer, filename?: string): Promise<boolean> => {
  const time = getCambodiaTimestamp();
  
  const lines = [
    `🔔 *Manual Payment Pending Approval*`,
    '',
    `🆔 *Internal ID:* \`${escape(payment.tranId)}\``,
    payment.providerTranId ? `🏦 *Bank Transaction ID:* \`${escape(payment.providerTranId)}\`` : '',
    `💰 *Amount:* ${escape(String(payment.amount))} ${escape(payment.currency)}`,
    payment.userId ? `👤 *User ID:* \\#${escape(String(payment.userId))}` : '',
    payment.userName ? `📛 *User Name:* ${escape(payment.userName)}` : '',
    payment.userEmail ? `📧 *Email:* ${escape(payment.userEmail)}` : '',
    '',
    `Please review the receipt and approve via the Admin portal\\.`,
    `⏰ *Time:* ${escape(time)} \\(Cambodia\\)`
  ].filter(Boolean);

  const text = lines.join('\n');
  if (photoBuffer && filename) {
    return notifyTeamWithPhoto(text, photoBuffer, filename);
  } else {
    return notifyTeam(text);
  }
};

export const notifyRoleChange = async (userId: number, userName: string, userEmail: string, newRole: string, adminName: string): Promise<boolean> => {
  const text = 
    `👤 *User Role Changed*\n\n` +
    `*User ID:* ${escape(String(userId))}\n` +
    `*Name:* ${escape(userName)}\n` +
    `*Email:* ${escape(userEmail)}\n` +
    `*New Role:* ${escape(newRole.toUpperCase())}\n` +
    `*Changed By:* ${escape(adminName)}`;
  return notifyTeam(text);
};

export const notifyPremiumUpgrade = async (userId: number, userName: string, userEmail: string, adminName: string): Promise<boolean> => {
  const text = 
    `⭐ *Premium Granted (Manual)*\n\n` +
    `*User ID:* ${escape(String(userId))}\n` +
    `*Name:* ${escape(userName)}\n` +
    `*Email:* ${escape(userEmail)}\n` +
    `*Granted By:* ${escape(adminName)}`;
  return notifyTeam(text);
};

export const notifyVerificationAnswered = async (requestId: string, adminName: string, verdict: string, userName?: string, userEmail?: string): Promise<boolean> => {
  const text = 
    `✅ *Verification Request Answered*\n\n` +
    `*Request ID:* ${escape(requestId)}\n` +
    (userName ? `*Submitter:* ${escape(userName)}\n` : '') +
    (userEmail ? `*Email:* ${escape(userEmail)}\n` : '') +
    `*Answered By:* ${escape(adminName)}\n` +
    `*Verdict:* ${escape(verdict)}`;
  return notifyTeam(text);
};

export const notifyNewUser = async (userId: number, userName: string, userEmail: string): Promise<boolean> => {
  const time = getCambodiaTimestamp();
  const text = 
    `🎉 *New User Registered*\n\n` +
    `*User ID:* ${escape(String(userId))}\n` +
    `*Name:* ${escape(userName)}\n` +
    `*Email:* ${escape(userEmail)}\n\n` +
    `⏰ *Time:* ${escape(time)} \\(Cambodia\\)`;
  return notifyTeam(text);
};
