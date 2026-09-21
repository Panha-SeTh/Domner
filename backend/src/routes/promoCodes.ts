import { Request, Response } from 'express';
import PromoCode from '../models/PromoCode';
import { isAdmin } from '../middleware/admin';

const router = require('express').Router();

/**
 * GET /admin/promo-codes
 * List all promo codes
 */
router.get('/', isAdmin, async (req: Request, res: Response) => {
  try {
    const codes = await PromoCode.findAll();
    res.status(200).json(codes);
  } catch (error: any) {
    console.error('List Promo Codes Error:', error);
    res.status(500).json({ error: 'Failed to fetch promo codes.' });
  }
});

/**
 * POST /admin/promo-codes
 * Create a new promo code
 */
router.post('/', isAdmin, async (req: Request, res: Response) => {
  try {
    const { code, discount_percentage, count_limit, deadline } = req.body;
    
    if (!code || typeof discount_percentage !== 'number') {
      return res.status(400).json({ error: 'Code and discount percentage are required.' });
    }
    if (discount_percentage < 0 || discount_percentage > 100) {
      return res.status(400).json({ error: 'Discount percentage must be between 0 and 100.' });
    }

    const existing = await PromoCode.findByCode(code);
    if (existing) {
      return res.status(400).json({ error: 'Promo code already exists.' });
    }

    const newCode = await PromoCode.create({
      code,
      discount_percentage,
      count_limit,
      deadline
    });

    res.status(201).json(newCode);
  } catch (error: any) {
    console.error('Create Promo Code Error:', error);
    res.status(500).json({ error: 'Failed to create promo code.' });
  }
});

/**
 * PUT /admin/promo-codes/:id
 * Update an existing promo code
 */
router.put('/:id', isAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { code, discount_percentage, count_limit, deadline } = req.body;
    
    if (discount_percentage !== undefined && (discount_percentage < 0 || discount_percentage > 100)) {
      return res.status(400).json({ error: 'Discount percentage must be between 0 and 100.' });
    }

    if (code) {
      const existing = await PromoCode.findByCode(code);
      if (existing && existing.id !== parseInt(id as string, 10)) {
        return res.status(400).json({ error: 'Promo code name already exists.' });
      }
    }

    const updated = await PromoCode.update(parseInt(id as string, 10), {
      code,
      discount_percentage,
      count_limit,
      deadline
    });

    if (!updated) {
      return res.status(404).json({ error: 'Promo code not found.' });
    }

    res.status(200).json(updated);
  } catch (error: any) {
    console.error('Update Promo Code Error:', error);
    res.status(500).json({ error: 'Failed to update promo code.' });
  }
});

/**
 * DELETE /admin/promo-codes/:id
 * Delete a promo code
 */
router.delete('/:id', isAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const deleted = await PromoCode.delete(parseInt(id as string, 10));
    
    if (!deleted) {
      return res.status(404).json({ error: 'Promo code not found.' });
    }

    res.status(200).json({ success: true, message: 'Promo code deleted.' });
  } catch (error: any) {
    console.error('Delete Promo Code Error:', error);
    res.status(500).json({ error: 'Failed to delete promo code.' });
  }
});

export default router;
