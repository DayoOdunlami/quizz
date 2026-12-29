import { ArrowRight, Check, Heart, MapPin, Target, Trophy, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppAlert } from '@/components/AppAlert';
import { ClosestGuessesList, LeaderboardList } from '@/components/game/LeaderboardList';
import { QuestionDistribution } from '@/components/game/QuestionDistribution';
import { Page } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { sound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import type { LeaderboardEntry, QuestionResults } from '../../../types';

interface Props {
  results: QuestionResults;
  playerId: number;
  autoAdvanceLeft: number;
  onReveal?: () => void;
  onBotNext?: () => void;
}

function AdvanceHint({
  autoAdvanceSec,
  autoAdvanceLeft,
  isLastQuestion,
  onBotNext,
}: {
  autoAdvanceSec: number;
  autoAdvanceLeft: number;
  isLastQuestion?: boolean;
  onBotNext?: () => void;
}) {
  return (
    <div className="mt-4 flex flex-col items-center gap-2">
      {onBotNext && (
        <Button type="button" variant="default" size="sm" onClick={onBotNext}>
          <span className="inline-flex items-center gap-1.5">
            {isLastQuestion ? 'See Final Podium' : 'Next Question'}{' '}
            <ArrowRight className="size-4" />
          </span>
        </Button>
      )}
      <p className="text-center text-sm text-muted-foreground">
        {autoAdvanceSec > 0 ? (
          <>
            {isLastQuestion ? 'Final podium' : 'Next question'} in{' '}
            <strong className="text-brand">{autoAdvanceLeft}s</strong>…
          </>
        ) : (
          'Waiting for admin to continue…'
        )}
      </p>
    </div>
  );
}

function YourAnswer({ entry, results }: { entry: LeaderboardEntry; results: QuestionResults }) {
  const opts = results.options;
  let body: React.ReactNode;
  switch (results.questionType) {
    case 'open_text':
      body = entry.chosenText ? entry.chosenText : <em>No answer</em>;
      break;
    case 'fill_blank': {
      const b = entry.chosenBlanks ?? [];
      body = b.length ? b.map((x) => x || '—').join('   ·   ') : <em>No answer</em>;
      break;
    }
    case 'ordering': {
      const o = entry.chosenOrder ?? [];
      body = o.length ? (
        <ol className="list-decimal space-y-0.5 pl-5">
          {o.map((it, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: positional order
            <li key={i}>{it}</li>
          ))}
        </ol>
      ) : (
        <em>No answer</em>
      );
      break;
    }
    case 'geo':
      body =
        entry.chosenPoint != null ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" /> your pin
            </span>
            {entry.distance != null && (
              <span className="text-muted-foreground">
                {' '}
                · {Math.round(entry.distance).toLocaleString()} km away
              </span>
            )}
          </>
        ) : (
          <em>No pin</em>
        );
      break;
    case 'multi_select': {
      const idxs = entry.chosenIndices ?? [];
      body = idxs.length ? idxs.map((i) => opts[i]).join(', ') : <em>No answer</em>;
      break;
    }
    case 'matching': {
      const pairs = entry.chosenPairs ?? [];
      const correct = results.correctPairs ?? [];
      body = pairs.length ? (
        <ul className="space-y-0.5">
          {pairs.map((p, i) => {
            const isRowCorrect = p.right !== null && p.right === correct[i]?.right;
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: pairs are positional
              <li key={i} className={isRowCorrect ? 'text-ok' : 'text-bad'}>
                {p.left} → {p.right ?? <em>unlinked</em>}
              </li>
            );
          })}
        </ul>
      ) : (
        <em>No answer</em>
      );
      break;
    }
    default:
      body =
        entry.chosenIndex != null && entry.chosenIndex >= 0 ? (
          opts[entry.chosenIndex]
        ) : (
          <em>No answer</em>
        );
  }

  return (
    <div className="mb-4 rounded-lg border border-border bg-card px-4 py-3 text-sm">
      <span className="mb-1 block text-[0.72rem] font-semibold uppercase tracking-wider text-muted-foreground">
        Your answer
      </span>
      <div className={entry.isCorrect ? 'font-semibold text-ok' : 'font-semibold'}>{body}</div>
    </div>
  );
}

export function ResultsScreen({ results, playerId, autoAdvanceLeft, onReveal, onBotNext }: Props) {
  const myEntry = results.leaderboard.find((e) => e.playerId === playerId);
  const isClosestTo = results.questionType === 'closest_to';
  const isConfidentRange = results.questionType === 'confident_range';
  const isPointless = results.questionType === 'pointless';
  const isPoll = results.questionType === 'poll';
  const closestList = results.closestRanking ?? [];

  // Reveal drama: a short heartbeat pause before the answer distribution, then
  // the correct/wrong sting lands exactly when the result appears.
  const [revealed, setRevealed] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per question (keyed on questionId); myEntry is stable within a round
  useEffect(() => {
    sound.play('heartbeat');
    const t = setTimeout(() => {
      setRevealed(true);
      onReveal?.();
      if (myEntry && !isPoll) sound.play(myEntry.isCorrect ? 'correct' : 'wrong');
    }, 1200);
    return () => clearTimeout(t);
  }, [results.questionId]);

  if (!revealed) {
    return (
      <Page className="mx-auto w-full max-w-[600px] px-4 py-6">
        <div className="pre-reveal">
          <Heart className="pre-reveal-heart" fill="currentColor" />
          <span>Revealing…</span>
        </div>
      </Page>
    );
  }

  return (
    <Page className="mx-auto w-full max-w-[600px] px-4 py-6">
      <Card className="mb-4 min-w-0 max-w-full">
        <CardContent className="p-6">
          <p className="mb-3 text-sm text-muted-foreground">{results.questionText}</p>
          <QuestionDistribution
            results={results}
            myChosenIndex={myEntry?.chosenIndex}
            myChosenIndices={myEntry?.chosenIndices}
            myChosenPoint={myEntry?.chosenPoint}
            highlightPlayerId={playerId}
          />
        </CardContent>
      </Card>

      {myEntry && !isClosestTo && !isConfidentRange && !isPointless && !isPoll && (
        <YourAnswer entry={myEntry} results={results} />
      )}

      {myEntry && isConfidentRange && (
        <AppAlert
          variant={myEntry.isCorrect ? 'success' : 'error'}
          className={cn(
            'text-center text-[1.05rem] font-semibold',
            myEntry.isCorrect ? 'result-flash-correct' : 'result-flash-wrong',
          )}
        >
          {myEntry.confidentOutcome?.outcomeLabel ?? (myEntry.isCorrect ? 'In range!' : 'Missed')}{' '}
          {myEntry.questionScore > 0 ? (
            <>
              <span className="score-pop">+{myEntry.questionScore}</span> pts · Total:{' '}
              {myEntry.totalScore.toLocaleString()}
            </>
          ) : (
            <>— {myEntry.totalScore.toLocaleString()} pts total</>
          )}
        </AppAlert>
      )}

      {myEntry && isPointless && (
        <AppAlert
          variant={myEntry.isCorrect ? 'success' : 'error'}
          className={cn(
            'text-center text-[1.05rem] font-semibold',
            myEntry.isCorrect ? 'result-flash-correct' : 'result-flash-wrong',
          )}
        >
          {myEntry.pointlessOutcome?.isPointless ? (
            <>
              POINTLESS! (0) <span className="score-pop">+{myEntry.questionScore}</span> pts ·
              Total: {myEntry.totalScore.toLocaleString()}
            </>
          ) : myEntry.isCorrect ? (
            <>
              Scored {myEntry.pointlessOutcome?.pointlessScore} ·{' '}
              <span className="score-pop">+{myEntry.questionScore}</span> pts · Total:{' '}
              {myEntry.totalScore.toLocaleString()}
            </>
          ) : (
            <>Incorrect (100) — {myEntry.totalScore.toLocaleString()} pts total</>
          )}
        </AppAlert>
      )}

      {myEntry && isClosestTo && (
        <AppAlert
          variant={myEntry.isCorrect ? 'success' : 'info'}
          className="text-center text-[1.05rem] font-semibold"
        >
          {myEntry.isCorrect ? (
            <span className="inline-flex items-center gap-1.5">
              <Check className="size-4" /> Exact match!
            </span>
          ) : (
            <>
              Your guess: <strong>{myEntry.chosenNumber}</strong>
              {myEntry.distance != null && <> (off by {myEntry.distance})</>}
            </>
          )}
          {myEntry.questionScore > 0 && (
            <>
              {' '}
              <span className="score-pop">+{myEntry.questionScore}</span> pts · Total:{' '}
              {myEntry.totalScore.toLocaleString()}
            </>
          )}
        </AppAlert>
      )}

      {myEntry && isPoll && (
        <AppAlert variant="info" className="text-center text-[1.05rem] font-semibold">
          {myEntry.chosenIndex != null && myEntry.chosenIndex >= 0
            ? 'Thanks for voting!'
            : "You didn't vote this time."}
        </AppAlert>
      )}

      {myEntry && !isClosestTo && !isConfidentRange && !isPointless && !isPoll && (
        <AppAlert
          variant={myEntry.isCorrect ? 'success' : 'error'}
          className={cn(
            'text-center text-[1.05rem] font-semibold',
            myEntry.isCorrect ? 'result-flash-correct' : 'result-flash-wrong',
          )}
        >
          {myEntry.isCorrect ? (
            <span className="inline-flex items-center gap-1.5">
              <Check className="size-4" /> Correct!{' '}
              <span className="score-pop">+{myEntry.questionScore}</span> pts · Total:{' '}
              {myEntry.totalScore.toLocaleString()}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <X className="size-4" /> Wrong — {myEntry.totalScore.toLocaleString()} pts total
            </span>
          )}
        </AppAlert>
      )}

      {isClosestTo && closestList.length > 0 && (
        <Card className="mb-4 min-w-0 max-w-full">
          <CardContent className="p-6">
            <h2 className="mb-4 flex items-center justify-center gap-1.5">
              <Target className="size-4" /> Closest Guesses
            </h2>
            <ClosestGuessesList entries={closestList} highlightPlayerId={playerId} animate />
          </CardContent>
        </Card>
      )}

      {results.showLeaderboard !== false && (
        <Card className="min-w-0 max-w-full">
          <CardContent className="p-6">
            <h2 className="mb-4 flex items-center justify-center gap-1.5">
              <Trophy className="size-4" /> Standings
            </h2>
            <LeaderboardList
              entries={results.leaderboard}
              limit={8}
              highlightPlayerId={playerId}
              showQuestionScore={!isPoll}
              animate
            />
            <AdvanceHint
              autoAdvanceSec={results.autoAdvanceSec}
              autoAdvanceLeft={autoAdvanceLeft}
              isLastQuestion={results.isLastQuestion}
              onBotNext={onBotNext}
            />
          </CardContent>
        </Card>
      )}

      {results.showLeaderboard === false && (
        <AdvanceHint
          autoAdvanceSec={results.autoAdvanceSec}
          autoAdvanceLeft={autoAdvanceLeft}
          isLastQuestion={results.isLastQuestion}
          onBotNext={onBotNext}
        />
      )}
    </Page>
  );
}
