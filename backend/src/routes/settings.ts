import { Router, Request, Response, NextFunction } from 'express';
import Setting from '../models/Setting';
import { isAdmin } from '../middleware/admin';

const router = Router();

// Wrap async handlers
const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

/**
 * GET /api/settings
 * Retrieves all global settings
 * Admin only
 */
router.get(
  '/',
  isAdmin,
  asyncHandler(async (req: Request, res: Response) => {
    const settings = await Setting.getAllSettings();
    res.json(settings);
  })
);

/**
 * PUT /api/settings/:key
 * Updates a specific setting
 * Admin only
 */
router.put(
  '/:key',
  isAdmin,
  asyncHandler(async (req: Request, res: Response) => {
    const key = req.params.key as string;
    const { is_active } = req.body;

    if (typeof is_active !== 'boolean') {
      return res.status(400).json({ error: 'is_active must be a boolean' });
    }

    await Setting.setActive(key, is_active);
    res.json({ message: 'Setting updated successfully' });
  })
);

export default router;
