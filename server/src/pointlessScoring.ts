export interface PointlessEntry {
  /** Canonical display answer, e.g. "Suriname". */
  answer: string;
  /** Obscurity score out of 100 (0 = Pointless, 100 = everyone said it). */
  score: number;
  /** Optional accepted alternate spellings or names, e.g. ["Surinam"]. */
  aliases?: string[];
}

export interface PointlessMatchResult {
  isCorrect: boolean;
  isPointless: boolean;
  /** Canonical answer that matched (null if incorrect). */
  matchedAnswer: string | null;
  /** 0..100 Pointless score (100 when incorrect). */
  pointlessScore: number;
  /** Quiz points awarded for this submission. */
  points: number;
}

/**
 * Normalize player input and canonical answers for forgiving matching:
 * lowercase, strip accents/diacritics, remove punctuation, drop leading
 * articles ("the ", "a ", "an "), and collapse whitespace.
 */
export function normalizePointlessText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an)\s+/, '');
}

/** Standard Levenshtein edit distance for minor typo tolerance. */
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  let curr = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

export function parsePointlessAnswers(raw: string | null | undefined): PointlessEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is PointlessEntry =>
          x &&
          typeof x === 'object' &&
          typeof x.answer === 'string' &&
          x.answer.trim().length > 0 &&
          typeof x.score === 'number' &&
          Number.isFinite(x.score),
      )
      .map((x) => ({
        answer: x.answer.trim(),
        score: Math.max(0, Math.min(100, Math.round(x.score))),
        aliases: Array.isArray(x.aliases)
          ? x.aliases.map((a) => String(a).trim()).filter(Boolean)
          : undefined,
      }));
  } catch {
    return [];
  }
}

/**
 * Match a player's text against the Pointless answer bank and compute points:
 * - Exact normalized match (canonical or alias) wins immediately.
 * - Otherwise allows 1 typo for answers ≥ 5 chars (or 2 typos for ≥ 9 chars),
 *   picking the single closest candidate.
 * - Pointless (score === 0) awards 1.5× baseScore!
 * - Valid score r (1..100) awards max(10% baseScore, baseScore * (100 - r) / 100).
 * - Invalid answer scores 100 on the Pointless board and 0 quiz points.
 */
export function scorePointlessAnswer(
  submittedRaw: string | null | undefined,
  entries: PointlessEntry[],
  baseScore: number,
): PointlessMatchResult {
  const norm = normalizePointlessText(submittedRaw ?? '');
  if (!norm || entries.length === 0) {
    return {
      isCorrect: false,
      isPointless: false,
      matchedAnswer: null,
      pointlessScore: 100,
      points: 0,
    };
  }

  // Pass 1: exact normalized match against canonical answer or alias
  let matched: PointlessEntry | null = null;
  for (const entry of entries) {
    const forms = [entry.answer, ...(entry.aliases ?? [])].map(normalizePointlessText);
    if (forms.includes(norm)) {
      matched = entry;
      break;
    }
  }

  // Pass 2: gentle typo tolerance for longer words
  if (!matched && norm.length >= 5) {
    let bestEntry: PointlessEntry | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const entry of entries) {
      const forms = [entry.answer, ...(entry.aliases ?? [])].map(normalizePointlessText);
      for (const form of forms) {
        if (form.length < 5) continue;
        const maxAllowed = form.length >= 9 ? 2 : 1;
        if (Math.abs(form.length - norm.length) > maxAllowed) continue;
        const d = editDistance(norm, form);
        if (d <= maxAllowed && d < bestDist) {
          bestDist = d;
          bestEntry = entry;
        }
      }
    }
    matched = bestEntry;
  }

  if (!matched) {
    return {
      isCorrect: false,
      isPointless: false,
      matchedAnswer: null,
      pointlessScore: 100,
      points: 0,
    };
  }

  const r = Math.max(0, Math.min(100, Math.round(matched.score)));
  const isPointless = r === 0;
  const std = Math.max(0, Math.round(baseScore));
  const points = isPointless
    ? Math.round(std * 1.5)
    : Math.max(Math.round(std * 0.1), Math.round(std * ((100 - r) / 100)));

  return {
    isCorrect: true,
    isPointless,
    matchedAnswer: matched.answer,
    pointlessScore: r,
    points,
  };
}
