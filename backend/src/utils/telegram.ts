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


