import { randomInt } from 'node:crypto';
import type { ConfidentBoost } from './confidentScoring';
import { db } from './db';
import { parsePointlessAnswers } from './pointlessScoring';
import { parseLatLng } from './questionScoring';
import { invertPerm, seededPerm } from './shuffle';
import { type ActiveSession, getOrCreateActiveSession } from './socket/gameState';
import { loadQuizTranslations } from './socket/localization';
import type { DbQuestion, DbQuiz, DbSession } from './types';

export type BotPersonality = 'bold' | 'tactical' | 'wildcard';

export interface BotProfile {
  username: string;
  avatar: string;
  personality: BotPersonality;
}

export const BOT_ROSTER: BotProfile[] = [
  { username: 'Ada (Bot)', avatar: '🧠', personality: 'bold' },
  { username: 'Turing (Bot)', avatar: '⚡', personality: 'tactical' },
  { username: 'Nova (Bot)', avatar: '🦊', personality: 'wildcard' },
];

export interface GeneratedBotAnswer {
  chosenIndex: number;
  chosenIndices?: Array<number | null>;
  chosenText?: string;
}

function randBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function personalityForBot(username: string): BotPersonality {
  if (username.startsWith('Ada')) return 'bold';
  if (username.startsWith('Turing')) return 'tactical';
  return 'wildcard';
}

/** Generate a lively, realistic answer for a bot player on any question type. */
export function generateBotAnswer(
  q: DbQuestion,
  botPlayerId: number,
  botUsername: string,
  state: ActiveSession,
): GeneratedBotAnswer {
  const personality = personalityForBot(botUsername);
  const otherPlayerIds = [...state.playerNames.keys()].filter((id) => id !== botPlayerId);

  if (q.question_type === 'confident_range') {
    const target = Number(q.correct_answer);
    const baseTarget = Number.isFinite(target) ? target : 100;
    const rangeMin = q.range_min;
    const rangeMax = q.range_max;
    const scale =
      rangeMin != null && rangeMax != null && rangeMax > rangeMin
        ? Math.max(2, (rangeMax - rangeMin) * 0.16)
        : Math.max(4, Math.abs(baseTarget) * 0.12);
    const boosts = state.playerConfidentBoosts.get(botPlayerId) ?? {
      copy: false,
      swap: false,
      double: false,
    };

    let boost: ConfidentBoost | undefined;
    // Tactical bot sometimes uses Copy or Swap on Confident? rounds!
    if (
      personality === 'tactical' &&
      !boosts.copy &&
      otherPlayerIds.length >= 1 &&
      Math.random() < 0.35
    ) {
      const targetId = otherPlayerIds[Math.floor(Math.random() * otherPlayerIds.length)];
      return {
        chosenIndex: -9,
        chosenText: JSON.stringify({
          low: null,
          high: null,
          boost: { kind: 'copy', targetPlayerId: targetId },
        }),
      };
    }

    if (personality === 'bold' && !boosts.double && Math.random() < 0.4) {
      boost = { kind: 'double' };
    } else if (
      personality === 'tactical' &&
      !boosts.swap &&
      otherPlayerIds.length >= 2 &&
      Math.random() < 0.35
    ) {
      const shuffled = [...otherPlayerIds].sort(() => Math.random() - 0.5);
      boost = { kind: 'swap', targetA: shuffled[0], targetB: shuffled[1] };
    }

    let low: number;
    let high: number;
    if (personality === 'bold') {
      // Narrow accurate range (or occasional daring miss!)
      const miss = Math.random() < 0.25;
      const halfSpan = Math.max(1, Math.round(scale * randBetween(0.08, 0.28)));
      const center = miss
        ? Math.round(
            baseTarget + (Math.random() < 0.5 ? -1 : 1) * (halfSpan + Math.max(2, scale * 0.25)),
          )
        : Math.round(baseTarget + randBetween(-halfSpan * 0.5, halfSpan * 0.5));
      low = center - halfSpan;
      high = center + halfSpan;
    } else if (personality === 'tactical') {
      const miss = Math.random() < 0.2;
      const halfSpan = Math.max(2, Math.round(scale * randBetween(0.25, 0.55)));
      const center = miss
        ? Math.round(
            baseTarget + (Math.random() < 0.5 ? -1 : 1) * (halfSpan + Math.max(3, scale * 0.3)),
          )
        : Math.round(baseTarget + randBetween(-halfSpan * 0.6, halfSpan * 0.6));
      low = center - halfSpan;
      high = center + halfSpan;
    } else {
      // Wildcard: very wide safe range (can trigger anti-cheese!) or wild miss
      const wildMiss = Math.random() < 0.3;
      const halfSpan = Math.max(5, Math.round(scale * randBetween(0.8, 1.8)));
      const center = wildMiss
        ? Math.round(baseTarget + (Math.random() < 0.5 ? -1 : 1) * (halfSpan + scale))
        : Math.round(baseTarget + randBetween(-halfSpan * 0.5, halfSpan * 0.5));
      low = center - halfSpan;
      high = center + halfSpan;
    }

    // Clamp sensible positive numbers for non-negative facts
    if (baseTarget >= 0 && low < 0) low = 0;
    return {
      chosenIndex: -9,
      chosenText: JSON.stringify({
        low: Math.min(low, high),
        high: Math.max(low, high),
        ...(boost ? { boost } : {}),
      }),
    };
  }

  if (q.question_type === 'pointless') {
    const entries = parsePointlessAnswers(q.pointless_answers).sort((a, b) => a.score - b.score);
    if (entries.length === 0) return { chosenIndex: -10, chosenText: 'Unknown' };
    if (personality === 'bold') {
      // Hunts obscure answers in the bottom third (occasionally misses!)
      if (Math.random() < 0.2) return { chosenIndex: -10, chosenText: 'Atlantis' };
      const pool = entries.slice(0, Math.max(2, Math.ceil(entries.length * 0.4)));
      const pick = pool[Math.floor(Math.random() * pool.length)];
      return { chosenIndex: -10, chosenText: pick.answer };
    }
    if (personality === 'tactical') {
      const start = Math.floor(entries.length * 0.2);
      const end = Math.max(start + 1, Math.ceil(entries.length * 0.75));
      const pool = entries.slice(start, end);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      return { chosenIndex: -10, chosenText: pick.answer };
    }
    // Wildcard: obvious answer or occasional wrong guess
    if (Math.random() < 0.28) return { chosenIndex: -10, chosenText: 'Narnia' };
    const pool = entries.slice(Math.floor(entries.length * 0.5));
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? entries[entries.length - 1];
    return { chosenIndex: -10, chosenText: pick.answer };
  }

  if (q.question_type === 'ordering') {
    const items = JSON.parse(q.options) as string[];
    const perm = seededPerm(items.length, q.id);
    // Display slot for original index k is inv[k]
    const correctSlots = invertPerm(perm);
    if (personality === 'bold' && Math.random() < 0.65) {
      return { chosenIndex: -6, chosenIndices: correctSlots };
    }
    // Swap one adjacent pair for realistic partial credit
    const tweaked = [...correctSlots];
    if (tweaked.length >= 2) {
      const i = Math.floor(Math.random() * (tweaked.length - 1));
      [tweaked[i], tweaked[i + 1]] = [tweaked[i + 1], tweaked[i]];
    }
    return { chosenIndex: -6, chosenIndices: tweaked };
  }

  if (q.question_type === 'geo') {
    const target = parseLatLng(q.geo) ?? { lat: 48.8566, lng: 2.3522 };
    const jitter = personality === 'bold' ? 3 : personality === 'tactical' ? 7 : 18;
    const lat = Math.max(-80, Math.min(80, target.lat + randBetween(-jitter, jitter)));
    const lng = Math.max(
      -175,
      Math.min(175, target.lng + randBetween(-jitter * 1.4, jitter * 1.4)),
    );
    return { chosenIndex: -7, chosenText: JSON.stringify({ lat, lng }) };
  }

  if (q.question_type === 'closest_to') {
    const min = q.range_min ?? 0;
    const max = q.range_max ?? 100;
    const target = Number.parseInt(q.correct_answer ?? '', 10);
    const span = Math.max(2, max - min);
    const spread = personality === 'bold' ? 0.08 : personality === 'tactical' ? 0.16 : 0.3;
    const guess = Math.max(
      min,
      Math.min(
        max,
        Math.round(
          (Number.isNaN(target) ? (min + max) / 2 : target) +
            randBetween(-span * spread, span * spread),
        ),
      ),
    );
    return { chosenIndex: -4, chosenText: String(guess) };
  }

  if (q.question_type === 'open_text') {
    const ans = q.correct_answer ?? '';
    return {
      chosenIndex: -1,
      chosenText: Math.random() < 0.65 ? ans : 'No idea',
    };
  }

  if (q.question_type === 'fill_blank') {
    const blanks = (JSON.parse(q.blanks ?? '[]') as string[][]) ?? [];
    const answers = blanks.map((b) => (Math.random() < 0.7 ? (b[0] ?? '') : '???'));
    return { chosenIndex: -5, chosenText: JSON.stringify(answers) };
  }

  if (q.question_type === 'matching') {
    const matches = JSON.parse(q.matches ?? '[]') as string[];
    const perm = seededPerm(matches.length, q.id);
    const inv = invertPerm(perm);
    if (Math.random() < 0.65) return { chosenIndex: -8, chosenIndices: inv };
    const tweaked = [...inv];
    if (tweaked.length >= 2) [tweaked[0], tweaked[1]] = [tweaked[1], tweaked[0]];
    return { chosenIndex: -8, chosenIndices: tweaked };
  }

  // Multiple choice / True-False / Multi-select / Poll fallback
  const opts = JSON.parse(q.options) as string[];
  const count = Math.max(2, opts.length);
  if (q.question_type === 'multi_select') {
    const chosen = [Math.floor(Math.random() * count)];
    return { chosenIndex: -3, chosenIndices: chosen };
  }
  return { chosenIndex: Math.floor(Math.random() * count) };
}

/** Generate a unique 6-digit game PIN. */
async function generatePin(): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const pin = String(randomInt(100000, 999999));
    const existing = await db.get('SELECT id FROM sessions WHERE pin = ?', pin);
    if (!existing) return pin;
  }
  return String(randomInt(100000, 999999));
}

/**
 * Create a live solo-vs-bots match pre-populated with 3 bots (Ada, Turing, Nova).
 * Uses the Ultimate Quiz Night starter show when available, or the newest playable quiz.
 */
export async function createBotMatchSession(requestedQuizId?: number): Promise<{
  sessionId: number;
  pin: string;
  quizTitle: string;
  bots: Array<{ playerId: number; username: string; avatar: string }>;
}> {
  let quiz: DbQuiz | undefined;
  if (requestedQuizId) {
    quiz = await db.get<DbQuiz>('SELECT * FROM quizzes WHERE id = ?', requestedQuizId);
  }
  if (!quiz) {
    quiz = await db.get<DbQuiz>(
      "SELECT * FROM quizzes WHERE title LIKE '%Ultimate Quiz Night%' ORDER BY id DESC LIMIT 1",
    );
  }
  if (!quiz) {
    quiz = await db.get<DbQuiz>('SELECT * FROM quizzes ORDER BY id DESC LIMIT 1');
  }
  if (!quiz) {
    throw new Error('No quizzes available to play');
  }

  const questions = await db.all<DbQuestion[]>(
    'SELECT * FROM questions WHERE quiz_id = ? ORDER BY order_index',
    quiz.id,
  );
  if (questions.length === 0) {
    throw new Error('Selected quiz has no questions');
  }

  const pin = await generatePin();
  const sessRes = await db.run(
    'INSERT INTO sessions (quiz_id, pin, status, presentation_mode, choose_quiz_maker) VALUES (?, ?, ?, 0, 0)',
    quiz.id,
    pin,
    'waiting',
  );
  const sessionId = Number(sessRes.lastID);
  const session = await db.get<DbSession>('SELECT * FROM sessions WHERE id = ?', sessionId);
  if (!session) throw new Error('Failed to create bot match session');

  const state = await getOrCreateActiveSession(
    session,
    async () => questions,
    () => loadQuizTranslations(quiz.id),
  );
  state.isBotMatch = true;
  state.gameSettings = {
    jokersEnabled: { pass: true, fiftyFifty: true },
    showLeaderboardAfterQuestion: true,
  };

  const bots: Array<{ playerId: number; username: string; avatar: string }> = [];
  for (const bot of BOT_ROSTER) {
    const res = await db.run(
      'INSERT INTO players (session_id, username, avatar, locale) VALUES (?, ?, ?, ?)',
      sessionId,
      bot.username,
      bot.avatar,
      'base',
    );
    const playerId = Number(res.lastID);
    state.botPlayerIds.add(playerId);
    state.playerNames.set(playerId, bot.username);
    state.playerAvatars.set(playerId, bot.avatar);
    state.playerSockets.set(playerId, `bot:${playerId}`);
    bots.push({ playerId, username: bot.username, avatar: bot.avatar });
  }

  return { sessionId, pin, quizTitle: quiz.title, bots };
}
