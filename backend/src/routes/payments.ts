import { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import crypto from 'crypto';
import pool from '../config/db';
import { getAuthUserId, isAuthenticated } from '../middleware/auth';
import { isAdmin } from '../middleware/admin';
import { createAbaQrRequest, verifyWebhookHash } from '../utils/abaPayway';
import { notifyPaymentSuccess, notifyManualPayment, notifyPremiumUpgrade, notifyPaymentRejected } from '../utils/telegram';
import { getStorage } from '../utils/storage';
import { sendPremiumWelcomeEmail, sendPaymentRejectedEmail } from '../utils/email';
import PromoCode from '../models/PromoCode';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

const router = require('express').Router();

const promoRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: { error: 'Too many attempts, try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * POST /payments/aba/generate-qr
 * Generates an ABA PayWay QR code / deeplink for a transaction
 */
router.post('/aba/generate-qr', isAuthenticated, async (req: Request, res: Response) => {
  try {
    let { amount, currency = 'USD', items = [], promoCode } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Valid amount is required.' });
    }

    if (promoCode) {
      const pc = await PromoCode.findByCode(promoCode);
      if (pc) {
        if (pc.deadline && new Date(pc.deadline) < new Date()) {
          return res.status(400).json({ error: 'Promo code expired.' });
        }
        if (pc.count_limit && pc.usage_count >= pc.count_limit) {
          return res.status(400).json({ error: 'Promo code usage limit reached.' });
        }
        amount = amount - (amount * pc.discount_percentage / 100);
        amount = Math.max(0, amount); // Prevent negative amount
      } else {
        return res.status(400).json({ error: 'Invalid promo code.' });
      }
    }

    if (amount <= 0) {
       return res.status(400).json({ error: 'Amount cannot be zero here. Use /promo/apply for 100% discount codes.' });
    }
    
    // ABA PayWay requires amounts to have exactly 2 decimal places
    const formattedAmount = Number(amount).toFixed(2);
    
    // Update the items array to reflect the discounted price so ABA validation passes
    if (items && items.length > 0) {
       items[0].price = formattedAmount;
    }

    // Convert items to Base64 JSON array as required by ABA
    const itemsJsonStr = JSON.stringify(items.length > 0 ? items : [{ name: "Premium Subscription", quantity: 1, price: formattedAmount }]);
    const itemsBase64 = Buffer.from(itemsJsonStr).toString('base64');

    // Generate a unique transaction ID (using timestamp and user id)
    const userId = getAuthUserId(req);
    const tran_id = `${Date.now()}${userId}`;

    const payload = {
      tran_id,
      amount: formattedAmount,
      items: itemsBase64,
      payment_option: 'abapay_khqr',
      currency: currency.toUpperCase(),
      purchase_type: 'purchase',
      lifetime: 30, // 30 minutes
      qr_image_template: 'template3_color'
    };

    const result = await createAbaQrRequest(payload);
    
    // Save to database as pending
    if (userId) {
      await pool.query(
        'INSERT INTO transactions (tran_id, user_id, amount, status, promo_code) VALUES ($1, $2, $3, $4, $5)',
        [tran_id, userId, amount, 'PENDING', promoCode || null]
      );
    }

    res.status(200).json({
      success: true,
      tran_id,
      data: result
    });
  } catch (error: any) {
    console.error('ABA Generate QR Error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate payment QR.' });
  }
});

/**
 * POST /payments/aba/webhook
 * Receives the callback from ABA Payway upon successful payment
 */
router.post('/aba/webhook', async (req: Request, res: Response) => {
  try {
    const payload = req.body;
    console.log('Received ABA Webhook:', payload);

    // Verify the hash
    if (!verifyWebhookHash(payload)) {
      console.error('Invalid ABA Webhook Hash', payload);
      // Even if invalid, return 200 so ABA stops retrying, or return 400 depending on preference.
      return res.status(400).json({ error: 'Invalid hash' });
    }

    const { tran_id, status } = payload;
    
    if (status === 'SUCCESS' || status === 'APPROVED') {
      const dbRes = await pool.query(
        'UPDATE transactions SET status = $1, updated_at = NOW() WHERE tran_id = $2 RETURNING *',
        ['PAID', tran_id]
      );
      
      const transaction = dbRes.rows[0];
      if (transaction && transaction.user_id) {
        // Upgrade user premium (naive logic based on price for example)
        let months = 1;
        if (Number(transaction.amount) === 7.99) months = 3;
        else if (Number(transaction.amount) > 10) months = 6;
        
        const userRes = await pool.query(
          `UPDATE users SET premium_until = NOW() + INTERVAL '${months} months' WHERE id = $1 RETURNING name, email`,
          [transaction.user_id]
        );
        const userName = userRes.rows[0]?.name || 'Unknown';
        const userEmail = userRes.rows[0]?.email;
        
        if (userEmail) {
          sendPremiumWelcomeEmail(userEmail, userName).catch(() => {});
        }
        
        if (transaction.promo_code) {
           const pc = await PromoCode.findByCode(transaction.promo_code);
           if (pc) await PromoCode.incrementUsage(pc.id);
        }
        
        notifyPaymentSuccess({
          tranId: tran_id,
          amount: transaction.amount,
          currency: 'USD',
          userId: transaction.user_id,
          userName: userName,
          userEmail: userEmail,
          status: 'PAID'
        }).catch(() => {});
      }
    }

    // ABA requires a plain text response or JSON acknowledging receipt
    res.status(200).json({ message: 'Success' });
  } catch (error: any) {
    console.error('ABA Webhook Error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /payments/aba/status/:tran_id
 * Returns the current status of a transaction (for frontend polling)
 */
router.get('/aba/status/:tran_id', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const { tran_id } = req.params;
    const userId = getAuthUserId(req);

    const dbRes = await pool.query(
      'SELECT status FROM transactions WHERE tran_id = $1 AND user_id = $2',
      [tran_id, userId]
    );

    if (dbRes.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    res.status(200).json({ status: dbRes.rows[0].status });
  } catch (error: any) {
    console.error('Check Status Error:', error);
    res.status(500).json({ error: 'Failed to check status.' });
  }
});

/**
 * POST /payments/manual
 * Submit a manual payment with a transaction ID and/or a receipt image
 */
router.post('/manual', isAuthenticated, upload.single('receiptImage'), async (req: Request, res: Response) => {
  try {
    const userId = getAuthUserId(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    let { amount, providerTranId, promoCode } = req.body;
    const file = req.file;

    if (!providerTranId && !file) {
      return res.status(400).json({ error: 'Please provide a transaction ID or upload a receipt.' });
    }
    
    if (promoCode) {
      const pc = await PromoCode.findByCode(promoCode);
      if (pc) {
        if (pc.deadline && new Date(pc.deadline) < new Date()) {
          return res.status(400).json({ error: 'Promo code expired.' });
        }
        if (pc.count_limit && pc.usage_count >= pc.count_limit) {
          return res.status(400).json({ error: 'Promo code usage limit reached.' });
        }
        amount = amount - (amount * pc.discount_percentage / 100);
        amount = Math.max(0, amount);
      } else {
        return res.status(400).json({ error: 'Invalid promo code.' });
      }
    }

    const tranId = `MAN-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    let receiptKey = null;

    if (file) {
      const storage = getStorage();
      if (storage) {
        receiptKey = `receipts/${new Date().getUTCFullYear()}/${new Date().getUTCMonth() + 1}/${tranId.toLowerCase()}.jpg`;
        await storage.put(receiptKey, file.buffer, file.mimetype);
      }
    }

    await pool.query(
      `INSERT INTO transactions 
       (tran_id, user_id, amount, status, payment_method, provider_tran_id, receipt_key, promo_code) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [tranId, userId, amount || 0, 'PENDING_MANUAL', 'MANUAL', providerTranId || null, receiptKey, promoCode || null]
    );

    const userRes = await pool.query('SELECT name, email FROM users WHERE id = $1', [userId]);
    const userName = userRes.rows[0]?.name || 'Unknown';
    const userEmail = userRes.rows[0]?.email || 'Unknown';

    // Notify telegram
    await notifyManualPayment(
      {
        tranId,
        providerTranId,
        amount: Number(amount || 0),
        currency: 'USD',
        userId,
        userName,
        userEmail
      },
      file?.buffer,
      file?.originalname
    );

    res.status(200).json({ success: true, tran_id: tranId });
  } catch (error: any) {
    console.error('Manual Payment Error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * POST /payments/:tran_id/approve
 * Admin only: Approve a manual payment
 */
router.post('/:tran_id/approve', isAdmin, async (req: Request, res: Response) => {
  try {
    const { tran_id } = req.params;

    const dbRes = await pool.query(
      'UPDATE transactions SET status = $1, updated_at = NOW() WHERE tran_id = $2 RETURNING *',
      ['PAID', tran_id]
    );

    const transaction = dbRes.rows[0];
    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    if (transaction.user_id) {
      let months = 1;
      if (Number(transaction.amount) === 7.99) months = 3;
      else if (Number(transaction.amount) > 10) months = 6;
      
      const userRes = await pool.query(
        `UPDATE users SET premium_until = NOW() + INTERVAL '${months} months' WHERE id = $1 RETURNING name`,
        [transaction.user_id]
      );
      
      const userName = userRes.rows[0]?.name || 'Unknown';
      const userEmailRes = await pool.query('SELECT email FROM users WHERE id = $1', [transaction.user_id]);
      const userEmail = userEmailRes.rows[0]?.email;
      
      if (userEmail) {
        sendPremiumWelcomeEmail(userEmail, userName).catch(() => {});
      }
      
      if (transaction.promo_code) {
         const pc = await PromoCode.findByCode(transaction.promo_code);
         if (pc) await PromoCode.incrementUsage(pc.id);
      }
      
      notifyPaymentSuccess({
        tranId: String(tran_id),
        amount: transaction.amount,
        currency: 'USD',
        userId: transaction.user_id,
        userName,
        userEmail,
        status: 'PAID (Manual Approval)'
      }).catch(() => {});
      
      // Also notify team of manual premium upgrade
      notifyPremiumUpgrade(transaction.user_id, userName, userEmail, (req as any).user?.name || 'Admin').catch(() => {});
    }

    res.status(200).json({ success: true, transaction });
  } catch (error: any) {
    console.error('Approve Payment Error:', error);
    res.status(500).json({ error: 'Failed to approve payment.' });
  }
});

/**
 * POST /payments/:tran_id/reject
 * Admin only: Reject a manual payment
 */
router.post('/:tran_id/reject', isAdmin, async (req: Request, res: Response) => {
  try {
    const { tran_id } = req.params;

    const dbRes = await pool.query(
      'UPDATE transactions SET status = $1, updated_at = NOW() WHERE tran_id = $2 RETURNING *',
      ['REJECTED', tran_id]
    );

    if (dbRes.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    const transaction = dbRes.rows[0];

    if (transaction.user_id) {
      const userRes = await pool.query('SELECT name, email FROM users WHERE id = $1', [transaction.user_id]);
      const userName = userRes.rows[0]?.name || 'Unknown';
      const userEmail = userRes.rows[0]?.email;
      
      if (userEmail) {
        sendPaymentRejectedEmail(userEmail, userName).catch(() => {});
      }
      
      notifyPaymentRejected({
        tranId: String(tran_id),
        amount: transaction.amount,
        currency: 'USD',
        userId: transaction.user_id,
        userName,
        userEmail,
        adminName: (req as any).user?.name || 'Admin'
      }).catch(() => {});
    }

    res.status(200).json({ success: true, transaction });
  } catch (error: any) {
    console.error('Reject Payment Error:', error);
    res.status(500).json({ error: 'Failed to reject payment.' });
  }
});

/**
 * GET /payments/manual
 * Admin only: List manual payments
 */
router.get('/manual', isAdmin, async (req: Request, res: Response) => {
  try {
    const dbRes = await pool.query(`
      SELECT t.*, u.name as user_name, u.email as user_email
      FROM transactions t
      LEFT JOIN users u ON t.user_id = u.id
      WHERE t.payment_method = 'MANUAL'
      ORDER BY t.created_at DESC
    `);
    res.status(200).json(dbRes.rows);
  } catch (error: any) {
    console.error('Fetch Manual Payments Error:', error);
    res.status(500).json({ error: 'Failed to fetch payments.' });
  }
});

/**
 * GET /payments/:tran_id/receipt
 * Admin only: View the receipt image
 */
router.get('/:tran_id/receipt', isAdmin, async (req: Request, res: Response) => {
  try {
    const { tran_id } = req.params;
    
    const dbRes = await pool.query('SELECT receipt_key FROM transactions WHERE tran_id = $1', [tran_id]);
    const receiptKey = dbRes.rows[0]?.receipt_key;

    if (!receiptKey) {
      return res.status(404).json({ error: 'Receipt not found.' });
    }

    const storage = getStorage();
    if (!storage) {
      return res.status(503).json({ error: 'Storage unavailable.' });
    }

    const buffer = await storage.get(receiptKey);
    if (!buffer) {
      return res.status(404).json({ error: 'Receipt file missing.' });
    }

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.send(buffer);
  } catch (error: any) {
    console.error('Fetch Receipt Error:', error);
    res.status(500).json({ error: 'Failed to fetch receipt.' });
  }
});

/**
 * POST /payments/promo/validate
 * Validates a promo code and returns the discount percentage
 */
router.post('/promo/validate', isAuthenticated, promoRateLimiter, async (req: Request, res: Response) => {
  try {
    const { promoCode } = req.body;
    if (!promoCode) {
      return res.status(400).json({ error: 'Promo code is required.' });
    }

    const pc = await PromoCode.findByCode(promoCode);
    if (!pc) {
      return res.status(400).json({ error: 'Promo code is invalid or expired.' });
    }
    
    const userId = getAuthUserId(req);
    if (userId) {
      const userRes = await pool.query('SELECT premium_until FROM users WHERE id = $1', [userId]);
      const user = userRes.rows[0];
      if (user && user.premium_until && new Date(user.premium_until) > new Date()) {
        return res.status(400).json({ error: `You are already a Premium user. Cannot apply promo code ${promoCode}.` });
      }
    }
    
    if (pc.deadline && new Date(pc.deadline) < new Date()) {
      return res.status(400).json({ error: 'Promo code is invalid or expired.' });
    }
    if (pc.count_limit && pc.usage_count >= pc.count_limit) {
      return res.status(400).json({ error: 'Promo code is invalid or expired.' });
    }

    res.status(200).json({ valid: true, discount_percentage: pc.discount_percentage });
  } catch (error: any) {
    console.error('Promo Validate Error:', error);
    res.status(500).json({ error: 'Failed to validate promo code.' });
  }
});

/**
 * POST /payments/promo/apply
 * Applies a 100% discount promo code and instantly grants Premium
 */
router.post('/promo/apply', isAuthenticated, promoRateLimiter, async (req: Request, res: Response) => {
  try {
    const { promoCode } = req.body;
    if (!promoCode) {
      return res.status(400).json({ error: 'Promo code is required.' });
    }

    const pc = await PromoCode.findByCode(promoCode);
    if (!pc) return res.status(400).json({ error: 'Promo code is invalid or expired.' });
    
    if (pc.deadline && new Date(pc.deadline) < new Date()) {
      return res.status(400).json({ error: 'Promo code is invalid or expired.' });
    }
    if (pc.count_limit && pc.usage_count >= pc.count_limit) {
      return res.status(400).json({ error: 'Promo code is invalid or expired.' });
    }
    
    if (pc.discount_percentage !== 100) {
       return res.status(400).json({ error: 'This promo code does not grant full free access. Please apply it at checkout.' });
    }

    const userId = getAuthUserId(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const userCheck = await pool.query('SELECT premium_until FROM users WHERE id = $1', [userId]);
    const user = userCheck.rows[0];
    if (user && user.premium_until && new Date(user.premium_until) > new Date()) {
      return res.status(400).json({ error: `You are already a Premium user. Cannot apply promo code ${promoCode}.` });
    }

    // Grant 1 month of premium free from the day the user applies the code
    const userRes = await pool.query(
      `UPDATE users SET premium_until = NOW() + INTERVAL '1 month' WHERE id = $1 RETURNING name, email`,
      [userId]
    );
    const userName = userRes.rows[0]?.name || 'Unknown';
    const userEmail = userRes.rows[0]?.email;
    
    // Save transaction for record
    const tran_id = `PROMO-${Date.now()}-${userId}`;
    await pool.query(
      'INSERT INTO transactions (tran_id, user_id, amount, status, promo_code, payment_method) VALUES ($1, $2, $3, $4, $5, $6)',
      [tran_id, userId, 0, 'PAID', promoCode, 'PROMO_CODE']
    );

    await PromoCode.incrementUsage(pc.id);

    if (userEmail) {
      sendPremiumWelcomeEmail(userEmail, userName).catch(() => {});
    }
    
    notifyPaymentSuccess({
      tranId: tran_id,
      amount: 0,
      currency: 'USD',
      userId: userId,
      userName: userName,
      userEmail: userEmail,
      status: 'PAID (100% Promo Code)'
    }).catch(() => {});

    res.status(200).json({ success: true, message: 'Premium activated successfully.' });
  } catch (error: any) {
    console.error('Promo Apply Error:', error);
    res.status(500).json({ error: 'Failed to apply promo code.' });
  }
});

export default router;
