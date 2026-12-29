import { Sparkles, Trophy, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { LeaderboardEntry, PointlessAnswerOption } from '@/types';

interface Props {
  pointlessAnswers?: PointlessAnswerOption[];
  ranking?: LeaderboardEntry[];
  highlightPlayerId?: number;
}

function barColor(score: number, isCorrect: boolean): string {
  if (!isCorrect) return 'bg-rose-500';
  if (score === 0) return 'bg-amber-400';
  if (score <= 15) return 'bg-emerald-500';
  if (score <= 45) return 'bg-lime-500';
  return 'bg-amber-500';
}

export function PointlessReveal({ pointlessAnswers = [], ranking = [], highlightPlayerId }: Props) {
  const zeroAnswers = pointlessAnswers.filter((a) => a.score === 0);
  const topObscure = pointlessAnswers.slice(0, 8);

  return (
    <div className="space-y-4">
      {ranking.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Player answers (lowest score wins)</span>
            <span>Out of 100</span>
          </div>
          {ranking.map((entry) => {
            const o = entry.pointlessOutcome;
            if (!o) return null;
            const isMine = highlightPlayerId !== undefined && entry.playerId === highlightPlayerId;
            const score = o.pointlessScore;
            const width = entry.isCorrect ? Math.max(4, score) : 100;

            return (
              <div
                key={entry.playerId}
                className={cn(
                  'rounded-xl border px-3.5 py-2.5',
                  o.isPointless
                    ? 'border-amber-400/70 bg-amber-500/10'
                    : isMine
                      ? 'border-primary/60 bg-primary/5'
                      : 'border-border bg-card',
                )}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{entry.username}</span>
                    {isMine && <span className="text-xs text-muted-foreground">(you)</span>}
                    <span className="text-muted-foreground">·</span>
                    <span
                      className={cn(
                        'font-semibold',
                        entry.isCorrect ? 'text-foreground' : 'text-bad line-through',
                      )}
                    >
                      {o.matchedAnswer ?? (entry.chosenText || 'No answer')}
                    </span>
                    {o.isPointless && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/25 px-2 py-0.5 text-[0.72rem] font-black text-amber-700 dark:text-amber-300">
                        <Sparkles className="size-3" /> POINTLESS!
                      </span>
                    )}
                    {!entry.isCorrect && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/15 px-2 py-0.5 text-[0.72rem] font-bold text-bad">
                        <X className="size-3" /> Wrong
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 font-mono text-sm">
                    <span
                      className={cn(
                        'min-w-[2.5rem] rounded-md px-2 py-0.5 text-center font-black',
                        o.isPointless
                          ? 'bg-amber-400 text-amber-950'
                          : entry.isCorrect
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-bad',
                      )}
                    >
                      {score}
                    </span>
                    <span
                      className={cn(
                        'font-bold',
                        entry.questionScore > 0 ? 'text-ok' : 'text-muted-foreground',
                      )}
                    >
                      +{entry.questionScore}
                    </span>
                  </div>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-700',
                      barColor(score, entry.isCorrect),
                    )}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {zeroAnswers.length > 0 && (
        <div className="result-reveal-correct rounded-xl border border-amber-400/45 bg-amber-500/10 px-4 py-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <Trophy className="size-3.5" /> Pointless Answers (0 pts)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {zeroAnswers.map((a) => (
              <span
                key={a.answer}
                className="rounded-full border border-amber-400/50 bg-amber-400/20 px-2.5 py-0.5 text-xs font-bold text-amber-900 dark:text-amber-200"
              >
                {a.answer}
              </span>
            ))}
          </div>
        </div>
      )}

      {topObscure.length > 0 && (
        <div className="rounded-xl border border-border bg-muted/30 px-4 py-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Lowest-scoring valid answers
          </p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {topObscure.map((a) => (
              <div
                key={a.answer}
                className="flex items-center justify-between rounded-lg border border-border/60 bg-card px-2.5 py-1.5 text-xs"
              >
                <span className="font-semibold">{a.answer}</span>
                <span
                  className={cn(
                    'rounded px-1.5 py-0.5 font-mono font-bold',
                    a.score === 0
                      ? 'bg-amber-400/25 text-amber-700 dark:text-amber-300'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {a.score}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
