export type ConfidentBoost =
  | { kind: 'double' }
  | { kind: 'copy'; targetPlayerId: number }
  | { kind: 'swap'; targetA: number; targetB: number };

export interface ConfidentSubmission {
  low: number | null;
  high: number | null;
  boost?: ConfidentBoost;
}

export interface ConfidentRoundInput {
  playerId: number;
  username: string;
  submission: ConfidentSubmission;
  /** Order in which answers were received (used for deterministic swap resolution). */
  answerOrder: number;
}

export interface ConfidentPlayerOutcome {
  playerId: number;
  username: string;
  /** Original range submitted by this player (null if they copied instead of guessing). */
  originalLow: number | null;
  originalHigh: number | null;
  /** Final effective range after Copy and Swap resolution. */
  effectiveLow: number | null;
  effectiveHigh: number | null;
  /** Width of effective range (null if no valid range). */
  span: number | null;
  boost?: ConfidentBoost;
  /** Human-readable boost note, e.g. "Copied Alex", "Swapped with Sam", "2× Double". */
  boostNote?: string;
  isCorrect: boolean;
  isBullseye: boolean;
  isNarrowest: boolean;
  antiCheeseZero: boolean;
  score: number;
  outcomeLabel: string;
}

/**
 * Safely parse a player's submitted JSON payload for a `confident_range` question.
 * Returns null if the payload is malformed or invalid.
 */
export function parseConfidentSubmission(
  raw: string | null | undefined,
): ConfidentSubmission | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    let boost: ConfidentBoost | undefined;
    const rawBoost = parsed.boost as Record<string, unknown> | undefined;
    if (rawBoost && typeof rawBoost === 'object') {
      if (rawBoost.kind === 'double') {
        boost = { kind: 'double' };
      } else if (
        rawBoost.kind === 'copy' &&
        typeof rawBoost.targetPlayerId === 'number' &&
        Number.isInteger(rawBoost.targetPlayerId)
      ) {
        boost = { kind: 'copy', targetPlayerId: rawBoost.targetPlayerId };
      } else if (
        rawBoost.kind === 'swap' &&
        typeof rawBoost.targetA === 'number' &&
        Number.isInteger(rawBoost.targetA) &&
        typeof rawBoost.targetB === 'number' &&
        Number.isInteger(rawBoost.targetB) &&
        rawBoost.targetA !== rawBoost.targetB
      ) {
        boost = { kind: 'swap', targetA: rawBoost.targetA, targetB: rawBoost.targetB };
      }
    }

    // Copy players don't need their own low/high range.
    if (boost?.kind === 'copy') {
      return { low: null, high: null, boost };
    }

    const low = Number(parsed.low);
    const high = Number(parsed.high);
    if (!Number.isFinite(low) || !Number.isFinite(high)) return null;
    const orderedLow = Math.min(low, high);
    const orderedHigh = Math.max(low, high);
    return { low: orderedLow, high: orderedHigh, boost };
  } catch {
    return null;
  }
}

/**
 * Official Confident? comparative scoring engine:
 * 1. Resolve Copy boosts (following chains; cycles yield no range).
 * 2. Resolve Swap boosts in submission order (swapping the two targets' effective ranges;
 *    Double boosts stay attached to their original player).
 * 3. Score effective ranges against `target`:
 *    - Correct iff `low <= target <= high`.
 *    - Anti-cheese: if ALL players with a valid range are correct, ≥ 2 players have ranges,
 *      and spans differ, the widest range(s) score 0.
 *    - Exact bullseye (span === 0): 1.5× baseScore.
 *    - Narrowest correct range(s): 1.0× baseScore.
 *    - Other correct ranges: ~1/3 baseScore.
 * 4. Apply Double boost (2×) to the final points.
 */
export function scoreConfidentRound(
  inputs: ConfidentRoundInput[],
  target: number,
  baseScore: number,
): Map<number, ConfidentPlayerOutcome> {
  const byId = new Map<number, ConfidentRoundInput>();
  for (const inp of inputs) byId.set(inp.playerId, inp);

  const effective = new Map<number, { low: number; high: number } | null>();
  const notes = new Map<number, string[]>();
  const addNote = (playerId: number, note: string) => {
    const arr = notes.get(playerId) ?? [];
    arr.push(note);
    notes.set(playerId, arr);
  };

  // Seed direct ranges
  for (const inp of inputs) {
    if (
      inp.submission.boost?.kind !== 'copy' &&
      inp.submission.low !== null &&
      inp.submission.high !== null
    ) {
      effective.set(inp.playerId, { low: inp.submission.low, high: inp.submission.high });
    } else {
      effective.set(inp.playerId, null);
    }
  }

  // Step 1: Resolve Copy chains
  const resolveCopy = (
    playerId: number,
    visited: Set<number>,
  ): { low: number; high: number } | null => {
    if (visited.has(playerId)) return null; // copy cycle -> neither scores
    visited.add(playerId);
    const inp = byId.get(playerId);
    if (!inp) return null;
    if (inp.submission.boost?.kind === 'copy') {
      const targetId = inp.submission.boost.targetPlayerId;
      if (targetId === playerId) return null;
      return resolveCopy(targetId, visited);
    }
    return effective.get(playerId) ?? null;
  };

  for (const inp of inputs) {
    if (inp.submission.boost?.kind === 'copy') {
      const targetId = inp.submission.boost.targetPlayerId;
      const targetUser = byId.get(targetId)?.username;
      const resolved = resolveCopy(inp.playerId, new Set<number>());
      effective.set(inp.playerId, resolved ? { ...resolved } : null);
      addNote(
        inp.playerId,
        resolved
          ? `Copied ${targetUser ?? 'player'}`
          : `Copy failed (${targetUser ? `${targetUser} had no range` : 'loop'})`,
      );
    }
  }

  // Step 2: Resolve Swaps in deterministic submission order
  const sortedByOrder = [...inputs].sort((a, b) => a.answerOrder - b.answerOrder);
  for (const inp of sortedByOrder) {
    if (inp.submission.boost?.kind === 'swap') {
      const { targetA, targetB } = inp.submission.boost;
      // Swap must target two OTHER players who both submitted in this round
      if (
        targetA === inp.playerId ||
        targetB === inp.playerId ||
        !byId.has(targetA) ||
        !byId.has(targetB)
      ) {
        continue;
      }
      const rangeA = effective.get(targetA) ?? null;
      const rangeB = effective.get(targetB) ?? null;
      effective.set(targetA, rangeB ? { ...rangeB } : null);
      effective.set(targetB, rangeA ? { ...rangeA } : null);

      const nameA = byId.get(targetA)?.username ?? 'player';
      const nameB = byId.get(targetB)?.username ?? 'player';
      addNote(inp.playerId, `Swapped ${nameA} ↔ ${nameB}`);
      addNote(targetA, `Swapped with ${nameB} (by ${inp.username})`);
      addNote(targetB, `Swapped with ${nameA} (by ${inp.username})`);
    }
  }

  // Step 3: Evaluate accuracy & anti-cheese
  const withRange: Array<{ playerId: number; span: number; inRange: boolean }> = [];
  for (const inp of inputs) {
    const r = effective.get(inp.playerId) ?? null;
    if (!r) continue;
    const span = Math.abs(r.high - r.low);
    const inRange = target >= r.low && target <= r.high;
    withRange.push({ playerId: inp.playerId, span, inRange });
  }

  const allCorrect = withRange.length >= 2 && withRange.every((x) => x.inRange);
  const maxSpanAll = withRange.length > 0 ? Math.max(...withRange.map((x) => x.span)) : 0;
  const minSpanAll = withRange.length > 0 ? Math.min(...withRange.map((x) => x.span)) : 0;
  const triggerAntiCheese = allCorrect && maxSpanAll > minSpanAll;

  const eligibleCorrect = withRange.filter(
    (x) => x.inRange && !(triggerAntiCheese && x.span === maxSpanAll),
  );
  const minCorrectSpan =
    eligibleCorrect.length > 0 ? Math.min(...eligibleCorrect.map((x) => x.span)) : null;

  const standardPoints = Math.max(0, Math.round(baseScore));
  const otherCorrectPoints = Math.round(standardPoints / 3);
  const bullseyePoints = Math.round(standardPoints * 1.5);

  const results = new Map<number, ConfidentPlayerOutcome>();
  for (const inp of inputs) {
    const r = effective.get(inp.playerId) ?? null;
    const span = r ? Math.abs(r.high - r.low) : null;
    const inRange = r !== null && target >= r.low && target <= r.high;
    const antiCheeseZero = Boolean(
      triggerAntiCheese && inRange && span !== null && span === maxSpanAll,
    );
    const isBullseye = Boolean(inRange && !antiCheeseZero && span === 0);
    const isNarrowest = Boolean(
      inRange &&
        !antiCheeseZero &&
        span !== null &&
        minCorrectSpan !== null &&
        span === minCorrectSpan,
    );
    const isCorrect = inRange && !antiCheeseZero;

    let score = 0;
    let outcomeLabel = 'Missed';
    if (!r) {
      outcomeLabel = 'No range';
    } else if (antiCheeseZero) {
      outcomeLabel = 'Widest range (0 pts)';
    } else if (isBullseye) {
      score = bullseyePoints;
      outcomeLabel = 'Bullseye!';
    } else if (isNarrowest) {
      score = standardPoints;
      outcomeLabel = 'Most confident!';
    } else if (isCorrect) {
      score = otherCorrectPoints;
      outcomeLabel = 'In range';
    }

    if (inp.submission.boost?.kind === 'double') {
      score *= 2;
      addNote(inp.playerId, '2× Double');
    }

    const playerNotes = notes.get(inp.playerId);
    results.set(inp.playerId, {
      playerId: inp.playerId,
      username: inp.username,
      originalLow: inp.submission.low,
      originalHigh: inp.submission.high,
      effectiveLow: r?.low ?? null,
      effectiveHigh: r?.high ?? null,
      span,
      boost: inp.submission.boost,
      boostNote: playerNotes?.length ? playerNotes.join(' · ') : undefined,
      isCorrect,
      isBullseye,
      isNarrowest,
      antiCheeseZero,
      score,
      outcomeLabel,
    });
  }

  return results;
}
