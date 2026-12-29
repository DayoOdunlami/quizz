import { Crown, Sparkles, Target, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { LeaderboardEntry } from '@/types';

interface Props {
  correctAnswer: string | null;
  unit?: string;
  entries?: LeaderboardEntry[];
  highlightPlayerId?: number;
}

function fmtNum(n: number): string {
  return Number.isInteger(n)
    ? n.toLocaleString()
    : n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function ConfidentReveal({ correctAnswer, unit, entries = [], highlightPlayerId }: Props) {
  const target = Number(correctAnswer);
  const hasTarget = Number.isFinite(target);

  const rows = entries
    .flatMap((entry) => (entry.confidentOutcome ? [{ entry, o: entry.confidentOutcome }] : []))
    .sort((a, b) => {
      if (a.o.score !== b.o.score) return b.o.score - a.o.score;
      if (a.o.isCorrect !== b.o.isCorrect) return a.o.isCorrect ? -1 : 1;
      return (a.o.span ?? Number.MAX_SAFE_INTEGER) - (b.o.span ?? Number.MAX_SAFE_INTEGER);
    });

  // Compute shared number-line bounds across target + all effective ranges
  const values: number[] = [];
  if (hasTarget) values.push(target);
  for (const { o } of rows) {
    if (o.effectiveLow !== null) values.push(o.effectiveLow);
    if (o.effectiveHigh !== null) values.push(o.effectiveHigh);
  }

  let axisMin = values.length ? Math.min(...values) : 0;
  let axisMax = values.length ? Math.max(...values) : 100;
  if (axisMin === axisMax) {
    const pad = Math.max(1, Math.abs(axisMin) * 0.2);
    axisMin -= pad;
    axisMax += pad;
  } else {
    const pad = (axisMax - axisMin) * 0.08;
    axisMin -= pad;
    axisMax += pad;
  }
  const axisSpan = axisMax - axisMin || 1;
  const pct = (v: number) => Math.max(0, Math.min(100, ((v - axisMin) / axisSpan) * 100));
  const targetPct = hasTarget ? pct(target) : 50;

  return (
    <div className="space-y-4">
      <div className="result-reveal-correct rounded-xl border border-ok/35 bg-ok/10 px-4 py-3 text-center">
        <p className="mb-1 text-[0.75rem] font-semibold uppercase tracking-wider text-muted-foreground">
          Exact answer
        </p>
        <p className="text-[2rem] font-black leading-none text-ok">
          {hasTarget ? fmtNum(target) : correctAnswer}
          {unit ? <span className="ml-2 text-base font-bold text-ok/80">{unit}</span> : null}
        </p>
      </div>

      {rows.length > 0 && (
        <div className="space-y-2.5 rounded-xl border border-border bg-muted/30 p-3 sm:p-4">
          <div className="flex items-center justify-between text-[0.72rem] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>{fmtNum(Math.round(axisMin))}</span>
            <span className="inline-flex items-center gap-1 text-ok">
              <Target className="size-3.5" /> Target: {hasTarget ? fmtNum(target) : correctAnswer}
            </span>
            <span>{fmtNum(Math.round(axisMax))}</span>
          </div>

          <div className="space-y-2.5">
            {rows.map(({ entry, o }) => {
              const isMine =
                highlightPlayerId !== undefined && entry.playerId === highlightPlayerId;
              const low = o.effectiveLow;
              const high = o.effectiveHigh;
              const hasBar = low !== null && high !== null;
              const leftPct = hasBar ? pct(low) : 0;
              const rightPct = hasBar ? pct(high) : 0;
              const widthPct = Math.max(2, rightPct - leftPct);

              const barTone = o.isBullseye
                ? 'bg-amber-400 border-amber-500'
                : o.isNarrowest
                  ? 'bg-emerald-500 border-emerald-600'
                  : o.isCorrect
                    ? 'bg-emerald-400/75 border-emerald-500/80'
                    : o.antiCheeseZero
                      ? 'bg-amber-500/40 border-amber-500 border-dashed'
                      : 'bg-rose-400/55 border-rose-500/70';

              return (
                <div
                  key={entry.playerId}
                  className={cn(
                    'rounded-lg border px-3 py-2',
                    isMine ? 'border-primary/60 bg-primary/5' : 'border-border/70 bg-card',
                  )}
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5 font-bold">
                      <span>{entry.username}</span>
                      {isMine && <span className="text-muted-foreground">(you)</span>}
                      {o.isBullseye && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 px-2 py-0.5 text-[0.7rem] font-extrabold text-amber-700 dark:text-amber-300">
                          <Sparkles className="size-3" /> Bullseye!
                        </span>
                      )}
                      {!o.isBullseye && o.isNarrowest && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[0.7rem] font-extrabold text-emerald-700 dark:text-emerald-300">
                          <Crown className="size-3" /> Most confident
                        </span>
                      )}
                      {o.antiCheeseZero && (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[0.7rem] font-bold text-amber-700 dark:text-amber-300">
                          Widest range (0)
                        </span>
                      )}
                      {o.boostNote && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/15 px-2 py-0.5 text-[0.7rem] font-semibold text-primary">
                          <Zap className="size-3" /> {o.boostNote}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[0.75rem]">
                      <span className="text-muted-foreground">
                        {hasBar ? `${fmtNum(low)} – ${fmtNum(high)}` : 'No range'}
                        {o.span !== null ? ` (±${fmtNum(o.span)})` : ''}
                      </span>
                      <span
                        className={cn(
                          'font-extrabold',
                          entry.questionScore > 0 ? 'text-ok' : 'text-muted-foreground',
                        )}
                      >
                        +{entry.questionScore}
                      </span>
                    </div>
                  </div>

                  {/* Proportional range bar with vertical target marker */}
                  <div className="relative h-4 w-full overflow-hidden rounded-full bg-muted">
                    {hasBar && (
                      <div
                        className={cn(
                          'absolute top-0.5 bottom-0.5 rounded-full border transition-all',
                          barTone,
                        )}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      />
                    )}
                    {hasTarget && (
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-emerald-600 shadow-[0_0_6px_rgba(16,185,129,0.9)]"
                        style={{ left: `${targetPct}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
