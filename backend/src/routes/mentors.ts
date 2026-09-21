import { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import Mentor from '../models/Mentor';
import ContentAudit from '../models/ContentAudit';
import { isAdmin } from '../middleware/admin';
import { uploadMediaFile } from '../config/storage';
import { parseId } from '../utils/params';
import { actorOf, diff, reasonOf, wantsArchived } from '../utils/adminWrite';

const router = require('express').Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (_req, file, cb) => {
    const allowedExts = /jpeg|jpg|png|webp|gif|svg/;
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    const mime = file.mimetype;
    if (allowedExts.test(ext) && mime.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only images (JPEG, PNG, WebP, GIF, SVG) are allowed'));
    }
  },
});

/** Fields an admin can write on a mentor. */
const ALLOWED_FIELDS = new Set([
  'name', 'role', 'organization', 'specialty', 'bio',
  'available_sessions', 'avatar_url', 'sort_order',
]);

/** Parse and validate an incoming mentor write body (create or patch). */
function parseMentorWrite(body: Record<string, unknown>, partial: boolean) {
  const fields: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  for (const key of Object.keys(body)) {
    if (!ALLOWED_FIELDS.has(key)) continue;
    fields[key] = body[key] === '' ? null : body[key];
  }

  if (!partial) {
    if (!fields.name || typeof fields.name !== 'string' || !fields.name.trim()) {
      errors.name = 'Name is required.';
    }
    if (!fields.role || typeof fields.role !== 'string' || !fields.role.trim()) {
      errors.role = 'Role is required.';
    }
  }

  return { fields, errors };
}

router.get('/', async (req: Request, res: Response) => {
  const includeArchived = await wantsArchived(req);
  res.json(await Mentor.getAll({ includeArchived }));
});


router.post('/upload', isAdmin, (req: Request, res: Response, next: any) => {
  upload.single('file')(req, res, (err: any) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'File upload error' });
    }
    next();
  });
}, async (req: Request, res: Response) => {
  const file = (req as any).file as Express.Multer.File | undefined;
  if (!file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const ext = path.extname(file.originalname).toLowerCase();
  const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
  const filename = `mentor-${uniqueSuffix}${ext}`;

  const host = req.get('host') || 'localhost:5000';
  const protocol =
    req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const baseUrl = process.env.BACKEND_URL || `${protocol}://${host}`;

  try {
    const result = await uploadMediaFile(file.buffer, filename, file.mimetype, baseUrl);
    res.json({
      url: result.url,
      filename: result.filename,
    });
  } catch (err: any) {
    console.error('Failed to upload media file:', err);
    res.status(500).json({ error: 'Failed to upload media file' });
  }
});

router.post('/', isAdmin, async (req: Request, res: Response) => {
  const { fields, errors } = parseMentorWrite(req.body as Record<string, unknown>, false);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: Object.values(errors)[0], fields: errors });
  }

  const mentor = await Mentor.create(fields as never, actorOf(req));
  await ContentAudit.record({
    entity: 'mentor',
    row_id: mentor.id,
    action: 'create',
    actor_id: actorOf(req),
    changes: { name: mentor.name },
  });
  res.status(201).json({ mentor });
});

router.patch('/:id', isAdmin, async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Mentor id must be a positive integer.' });

  const before = await Mentor.getById(id);
  if (!before) return res.status(404).json({ error: 'Mentor not found' });

  const { fields, errors } = parseMentorWrite(req.body as Record<string, unknown>, true);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: Object.values(errors)[0], fields: errors });
  }
  if (Object.keys(fields).length === 0) {
    return res.status(400).json({ error: 'Send at least one field to change.' });
  }

  const changes = diff(before as unknown as Record<string, unknown>, fields);
  const updated = await Mentor.update(id, fields, actorOf(req));
  if (!updated) return res.status(404).json({ error: 'Mentor not found' });

  await ContentAudit.record({
    entity: 'mentor',
    row_id: id,
    action: 'update',
    actor_id: actorOf(req),
    changes,
  });

  res.json({ mentor: updated });
});

router.post('/:id/archive', isAdmin, async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Mentor id must be a positive integer.' });

  const mentor = await Mentor.archive(id, actorOf(req));
  if (!mentor) return res.status(404).json({ error: 'Mentor not found' });

  await ContentAudit.record({
    entity: 'mentor',
    row_id: id,
    action: 'archive',
    actor_id: actorOf(req),
    reason: reasonOf(req),
  });

  res.json({ mentor });
});

router.post('/:id/restore', isAdmin, async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Mentor id must be a positive integer.' });

  const mentor = await Mentor.restore(id);
  if (!mentor) return res.status(404).json({ error: 'Mentor not found' });

  await ContentAudit.record({
    entity: 'mentor',
    row_id: id,
    action: 'restore',
    actor_id: actorOf(req),
    reason: reasonOf(req),
  });

  res.json({ mentor });
});

router.get('/:id/history', isAdmin, async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Mentor id must be a positive integer.' });

  const mentor = await Mentor.getById(id);
  if (!mentor) return res.status(404).json({ error: 'Mentor not found' });

  res.json(await ContentAudit.listFor('mentor', id));
});

router.get('/:id', async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Mentor id must be a positive integer.' });

  const mentor = await Mentor.getById(id);
  if (!mentor || mentor.archived_at) return res.status(404).json({ error: 'Mentor not found' });

  res.json(mentor);
});

module.exports = router;
