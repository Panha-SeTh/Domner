import { Request, Response } from 'express';
import pool from '../config/db';
import { notifyNewInquiry } from '../utils/telegram';
import { isAuthenticated, getAuthUserId } from '../middleware/auth';
import User from '../models/User';

const router = require('express').Router();

let tableEnsured = false;
async function ensureTable() {
  if (tableEnsured || !pool) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS inquiries (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        account_name TEXT,
        account_email TEXT,
        organization TEXT NOT NULL,
        contact TEXT NOT NULL,
        message TEXT NOT NULL,
        source_page TEXT,
        telegram_sent BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
      ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS account_name TEXT;
      ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS account_email TEXT;
    `);
    tableEnsured = true;
  } catch (err) {
    console.warn('⚠️ Could not verify/create inquiries table:', err instanceof Error ? err.message : err);
  }
}

const MAX_ORG_LENGTH = 200;
const MAX_CONTACT_LENGTH = 200;
const MAX_MSG_LENGTH = 3000;

router.post('/', isAuthenticated, async (req: Request, res: Response) => {
  const { organization, contact, message, sourcePage } = req.body ?? {};

  const cleanOrg = typeof organization === 'string' ? organization.trim() : '';
  const cleanContact = typeof contact === 'string' ? contact.trim() : '';
  const cleanMsg = typeof message === 'string' ? message.trim() : '';
  const cleanSource = typeof sourcePage === 'string' ? sourcePage.trim().slice(0, 100) : 'website';

  if (!cleanOrg) {
    return res.status(400).json({ error: 'Organization name is required.' });
  }
  if (!cleanContact) {
    return res.status(400).json({ error: 'Contact information (email, phone, or Telegram) is required.' });
  }
  if (!cleanMsg) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }
  if (cleanOrg.length > MAX_ORG_LENGTH) {
    return res.status(400).json({ error: `Organization name must be under ${MAX_ORG_LENGTH} characters.` });
  }
  if (cleanContact.length > MAX_CONTACT_LENGTH) {
    return res.status(400).json({ error: `Contact info must be under ${MAX_CONTACT_LENGTH} characters.` });
  }
  if (cleanMsg.length > MAX_MSG_LENGTH) {
    return res.status(400).json({ error: `Message must be under ${MAX_MSG_LENGTH} characters.` });
  }

  await ensureTable();

  // Fetch verified user details from profile
  const userId = getAuthUserId(req);
  let userName: string | null = null;
  let userEmail: string | null = null;

  if (userId) {
    try {
      const userRecord = await User.findById(userId);
      if (userRecord) {
        userName = userRecord.name;
        userEmail = userRecord.email;
      }
    } catch (userErr) {
      console.error('Failed to look up user profile for inquiry:', userErr);
    }
  }

  let inquiryId: number | undefined;

  if (pool) {
    try {
      const result = await pool.query(
        `INSERT INTO inquiries (user_id, account_name, account_email, organization, contact, message, source_page)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [userId, userName, userEmail, cleanOrg, cleanContact, cleanMsg, cleanSource]
      );
      inquiryId = result.rows[0]?.id;
    } catch (dbErr) {
      console.error('Failed to save inquiry to database:', dbErr);
      // We still attempt Telegram dispatch even if DB insert fails
    }
  }

  // Dispatch to Telegram bot
  let telegramSent = false;
  try {
    telegramSent = await notifyNewInquiry({
      id: inquiryId,
      userId,
      userName,
      userEmail,
      organization: cleanOrg,
      contact: cleanContact,
      message: cleanMsg,
      sourcePage: cleanSource
    });

    if (telegramSent && inquiryId && pool) {
      await pool.query(`UPDATE inquiries SET telegram_sent = TRUE WHERE id = $1`, [inquiryId]).catch(() => {});
    }
  } catch (tgErr) {
    console.error('Failed to notify team on Telegram:', tgErr);
  }

  return res.status(201).json({
    success: true,
    id: inquiryId,
    telegramSent,
    message: 'Your inquiry has been received. Our team will contact you shortly.'
  });
});

module.exports = router;
