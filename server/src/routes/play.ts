import { type Request, type Response, Router } from 'express';
import { createBotMatchSession } from '../botRunner';
import { db } from '../db';
import type { DbSession } from '../types';

export const playRouter = Router();

/**
 * Public, unauthenticated: creates a live quiz session pre-populated with 3 AI
 * bot opponents (Ada, Turing, Nova) so anyone can test Confident?, Pointless,
 * and the full show immediately without an admin account or PIN.
 */
playRouter.post('/bot-match', async (req: Request, res: Response) => {
  try {
    const rawQuizId = (req.body as { quizId?: unknown } | undefined)?.quizId;
    const quizId =
      typeof rawQuizId === 'number' && Number.isInteger(rawQuizId) ? rawQuizId : undefined;
    const match = await createBotMatchSession(quizId);
    res.status(201).json(match);
  } catch (err) {
    res
      .status(500)
      .json({ error: err instanceof Error ? err.message : 'Failed to start bot match' });
  }
});

/**
 * Public, unauthenticated: lets the join screen populate a language selector
 * before the player has joined the socket session. Never distinguishes a bad
 * PIN from a quiz with no translations — both just return an empty list, and
 * `player:join` already owns PIN-validity error UX.
 */
playRouter.get('/sessions/:pin/locales', async (req: Request, res: Response) => {
  const session = await db.get<DbSession & { language: string }>(
    'SELECT s.quiz_id, q.language FROM sessions s JOIN quizzes q ON q.id = s.quiz_id WHERE s.pin = ?',
    [req.params.pin],
  );
  if (!session) return res.json({ baseLocale: null, locales: [] });
  const rows = await db.all<Array<{ locale: string }>>(
    'SELECT DISTINCT locale FROM question_translations WHERE quiz_id = ?',
    session.quiz_id,
  );
  res.json({ baseLocale: session.language, locales: rows.map((r) => r.locale) });
});
