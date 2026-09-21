import { NextFunction, Request, Response, Router } from 'express';
import Major from '../models/Major';
import Career from '../models/Career';
import University from '../models/University';
import Scholarship from '../models/Scholarship';
import QuizResult from '../models/QuizResult';
import QuizQuestion, { QuizConflictError, type StoredQuestion } from '../models/QuizQuestion';
import ContentAudit from '../models/ContentAudit';
import { isAuthenticated, getAuthUserId } from '../middleware/auth';
import { isAdmin } from '../middleware/admin';
import { InvalidAnswersError, sanitizeAnswers, validateAnswers } from '../quiz/scoring';
import { MIN_ANSWERS, TAGS, pick, toLocale } from '../quiz/questions';
import { recommend, type Catalogue } from '../quiz/recommend';
import { parseId } from '../utils/params';
import { actorOf, diff } from '../utils/adminWrite';
import {
  MAX_OPTIONS,
  MAX_POINTS,
  MIN_OPTIONS,
  PREFERENCE_CHOICES,
  SECTIONS,
  parseOrder,
  parseQuestionWrite
} from '../utils/quizInput';

const router = Router();

/** The live catalogue, minus anything an admin has archived. */
const loadCatalogue = async (): Promise<Catalogue> => {
  const [majors, careers, universities, scholarships] = await Promise.all([
    Major.getAll(),
    Career.getAll(),
    University.getAll(),
    Scholarship.getAll()
  ]);
  return { majors, careers, universities, scholarships };
};

/* ════════════════════════════════════════════════════════════════════════
 * Public: the questions, and scoring
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * The questions, wording and option ids only. The points each option earns stay
 * on the server, so the scoring is not readable from the browser's network tab.
 *
 * Members only: the quiz is a feature of having an account, so a signed-out
 * request is refused with 401 rather than served.
 *
 * `?locale=km` returns the Khmer wording; anything else is English. A question
 * an admin has only written in English is served in English to Khmer readers
 * rather than blank. The ids are the same in both, so answers never depend on
 * the language they were given in.
 */
router.get('/questions', isAuthenticated, async (req: Request, res: Response) => {
  const locale = toLocale(req.query.locale);
  const set = await QuizQuestion.loadSet();

  res.json({
    version: set.version,
    locale,
    minAnswers: set.minAnswers,
    questions: set.questions.map(q => ({
      id: q.id,
      section: q.section,
      text: pick(q.text, locale),
      options: q.options.map(o => ({ id: o.id, text: pick(o.text, locale) }))
    }))
  });
});

/**
 * Score a set of answers. Stateless — nothing is stored until the student
 * chooses to save (`PUT /results/me`) — but members only, like the rest of the
 * quiz. `?locale=km` writes the reasons in Khmer.
 */
router.post('/recommendations', isAuthenticated, async (req: Request, res: Response) => {
  const set = await QuizQuestion.loadSet();
  const answers = validateAnswers(req.body?.answers, set);
  if (answers instanceof InvalidAnswersError) return res.status(400).json({ error: answers.message });

  res.json(recommend(answers, await loadCatalogue(), new Date(), toLocale(req.query.locale), set));
});

/**
 * The signed-in student's saved result, recomputed against today's catalogue
 * *and today's questions*. Answers to a question or option an admin has since
 * removed are ignored; if too few remain, there is no result to show.
 */
router.get('/results/me', isAuthenticated, async (req: Request, res: Response) => {
  const saved = await QuizResult.get(getAuthUserId(req)!);
  const set = await QuizQuestion.loadSet();
  const answers = saved ? sanitizeAnswers(saved.answers, set) : {};

  if (!saved || Object.keys(answers).length < set.minAnswers) {
    return res.status(404).json({ error: 'No saved quiz result.' });
  }

  res.json({
    savedAt: saved.updated_at,
    result: recommend(answers, await loadCatalogue(), new Date(), toLocale(req.query.locale), set)
  });
});

/** Save (or replace) the signed-in student's answers, and return the result they produce. */
router.put('/results/me', isAuthenticated, async (req: Request, res: Response) => {
  const set = await QuizQuestion.loadSet();
  const answers = validateAnswers(req.body?.answers, set);
  if (answers instanceof InvalidAnswersError) return res.status(400).json({ error: answers.message });

  const saved = await QuizResult.save(getAuthUserId(req)!, set.version, answers);

  res.json({
    savedAt: saved.updated_at,
    result: recommend(answers, await loadCatalogue(), new Date(), toLocale(req.query.locale), set)
  });
});

/** Forget the saved answers. Answers 204 whether or not there was anything to delete. */
router.delete('/results/me', isAuthenticated, async (req: Request, res: Response) => {
  await QuizResult.remove(getAuthUserId(req)!);
  res.status(204).end();
});

/* ════════════════════════════════════════════════════════════════════════
 * Admin: the questions themselves
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * The built-in sixteen must be in the database before anything is read or
 * changed, or a first edit would create a lone custom question next to an empty
 * default set. Idempotent, and never overwrites an edit.
 */
const ensureSeeded = async (_req: Request, _res: Response, next: NextFunction) => {
  await QuizQuestion.seedDefaults();
  next();
};

/** What the editor needs to know that is fixed by code rather than stored. */
const editorMeta = () => ({
  tags: TAGS,
  sections: SECTIONS,
  preferenceChoices: PREFERENCE_CHOICES,
  limits: { minActiveQuestions: MIN_ANSWERS, minOptions: MIN_OPTIONS, maxOptions: MAX_OPTIONS, maxPoints: MAX_POINTS }
});

const listResponse = async () => {
  const questions = await QuizQuestion.listAll();
  return {
    questions,
    activeCount: questions.filter(q => q.archived_at === null).length,
    meta: editorMeta()
  };
};

/** A one-line description of what each option scores, so an edit's history can show a re-scoring. */
const scoringSummary = (q: StoredQuestion): string =>
  q.options
    .map(o => `${o.id}=${Object.entries(o.points).map(([tag, n]) => `${tag}${n}`).join('+') || '-'}`)
    .join(' | ');

const asAuditFields = (q: StoredQuestion) => ({
  section: q.section,
  text_en: q.text_en,
  text_km: q.text_km,
  options: q.options.map(o => o.id).join(', '),
  scoring: scoringSummary(q)
});

const badRequest = (res: Response, errors: Record<string, string>) =>
  res.status(400).json({ error: Object.values(errors)[0], fields: errors });

/** Every question, archived ones last, with everything the editor needs. */
router.get('/admin/questions', isAdmin, ensureSeeded, async (_req: Request, res: Response) => {
  res.json(await listResponse());
});

router.post('/admin/questions', isAdmin, ensureSeeded, async (req: Request, res: Response) => {
  const { value, errors } = parseQuestionWrite(req.body);
  if (!value) return badRequest(res, errors);

  const question = await QuizQuestion.create(value, actorOf(req));
  await ContentAudit.record({
    entity: 'quiz_question',
    row_id: question.id,
    action: 'create',
    actor_id: actorOf(req),
    changes: { text_en: question.text_en }
  });
  res.status(201).json({ question });
});

/** Replaces one question and its options with what the editor sends. */
router.put('/admin/questions/:id', isAdmin, ensureSeeded, async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Question id must be a positive integer.' });

  const { value, errors } = parseQuestionWrite(req.body);
  if (!value) return badRequest(res, errors);

  const before = await QuizQuestion.getById(id);
  if (!before) return res.status(404).json({ error: 'Question not found' });

  const question = (await QuizQuestion.replace(id, value, actorOf(req)))!;

  const changes = diff(asAuditFields(before), asAuditFields(question));
  if (Object.keys(changes).length > 0) {
    await ContentAudit.record({ entity: 'quiz_question', row_id: id, action: 'update', actor_id: actorOf(req), changes });
  }
  res.json({ question });
});

/** "Delete": removes the question from the quiz (it can be restored). */
router.delete('/admin/questions/:id', isAdmin, ensureSeeded, async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Question id must be a positive integer.' });

  try {
    const question = await QuizQuestion.archive(id, actorOf(req));
    if (!question) return res.status(404).json({ error: 'Question not found' });
    await ContentAudit.record({ entity: 'quiz_question', row_id: id, action: 'archive', actor_id: actorOf(req) });
    res.json({ question });
  } catch (err) {
    if (err instanceof QuizConflictError) return res.status(409).json({ error: err.message });
    throw err;
  }
});

router.post('/admin/questions/:id/restore', isAdmin, ensureSeeded, async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Question id must be a positive integer.' });

  try {
    const question = await QuizQuestion.restore(id, actorOf(req));
    if (!question) return res.status(404).json({ error: 'Question not found' });
    await ContentAudit.record({ entity: 'quiz_question', row_id: id, action: 'restore', actor_id: actorOf(req) });
    res.json({ question });
  } catch (err) {
    if (err instanceof QuizConflictError) return res.status(409).json({ error: err.message });
    throw err;
  }
});

/** The new order of the active questions: `{ ids: [...] }`, naming each one once. */
router.put('/admin/order', isAdmin, ensureSeeded, async (req: Request, res: Response) => {
  const ids = parseOrder(req.body);
  if (!ids) return res.status(400).json({ error: 'Send { "ids": [...] } — a list of question ids.' });

  try {
    await QuizQuestion.reorder(ids);
  } catch (err) {
    if (err instanceof QuizConflictError) return res.status(409).json({ error: err.message });
    throw err;
  }
  res.json(await listResponse());
});

/**
 * Puts the built-in sixteen back as shipped, discarding edits to them. Questions
 * an admin added are kept. The admin screen asks for confirmation first.
 */
router.post('/admin/reset-defaults', isAdmin, ensureSeeded, async (req: Request, res: Response) => {
  await QuizQuestion.resetDefaults(actorOf(req));
  await ContentAudit.record({
    entity: 'quiz_question',
    row_id: 0,
    action: 'update',
    actor_id: actorOf(req),
    changes: { reset: { from: 'edited', to: 'built-in defaults' } }
  });
  res.json(await listResponse());
});

export default router;
