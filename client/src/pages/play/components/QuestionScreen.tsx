import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Copy,
  GripVertical,
  Presentation,
  SkipForward,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { type LatLng, MapPicker } from '@/components/GeoMap';
import { QuadOptionGrid } from '@/components/game/QuadOptionGrid';
import { QuestionReadingCard } from '@/components/game/QuestionReadingCard';
import { TimerBar } from '@/components/game/TimerBar';
import { IntegerInput } from '@/components/Input';
import { PageVCenter } from '@/components/layout';
import { OptionText } from '@/components/OptionText';
import { QuestionImage } from '@/components/QuestionImage';
import { QuestionMedia } from '@/components/QuestionMedia';
import { QuestionText } from '@/components/QuestionText';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { countBlanks, hasQuestionImage, quadColor } from '@/helpers';
import { arrayMove, usePointerReorder } from '@/hooks/usePointerReorder';
import { cn } from '@/lib/utils';
import type { ConfidentBoost, QuestionPayload } from '@/types';

interface Props {
  question: QuestionPayload;
  /** Current player's id (used to exclude self from Confident? Copy/Swap pickers). */
  playerId?: number;
  /** Presentation mode: media lives on the big screen, this phone only answers. */
  controller?: boolean;
  showQuestionText?: boolean;
  timeLeft: number;
  /** Reading phase: show the question alone; choices + timer come after. */
  reading?: boolean;
  readLeft?: number;
  selectedIndex: number | null;
  selectedIndices: number[];
  multiSelectSubmitted: boolean;
  openTextInput: string;
  openTextSubmitted: boolean;
  closestValue: number;
  closestSubmitted: boolean;
  eliminatedIndices: number[];
  answeredCount: number;
  totalPlayers: number;
  jokersEnabled: { pass: boolean; fiftyFifty: boolean };
  jokersUsed: { pass: boolean; fiftyFifty: boolean };
  onAnswer: (index: number) => void;
  onToggleMultiSelect: (index: number) => void;
  onMultiSelectSubmit: () => void;
  onOpenTextChange: (value: string) => void;
  onOpenTextSubmit: () => void;
  onClosestChange: (value: number) => void;
  onClosestSubmit: () => void;
  onPassJoker: () => void;
  onFiftyFiftyJoker: () => void;
  onFillSubmit: (answers: string[]) => void;
  onOrderSubmit: (order: number[]) => void;
  onGeoSubmit: (lat: number, lng: number) => void;
  onMatchingSubmit: (links: Array<number | null>) => void;
  onConfidentSubmit?: (payload: {
    low: number | null;
    high: number | null;
    boost?: ConfidentBoost;
  }) => void;
  onPointlessSubmit?: (answer: string) => void;
}

export function QuestionScreen({
  question,
  playerId,
  controller = false,
  showQuestionText = true,
  timeLeft,
  reading = false,
  readLeft = 0,
  selectedIndex,
  selectedIndices,
  multiSelectSubmitted,
  openTextInput,
  openTextSubmitted,
  closestValue,
  closestSubmitted,
  eliminatedIndices,
  answeredCount,
  totalPlayers,
  jokersEnabled,
  jokersUsed,
  onAnswer,
  onToggleMultiSelect,
  onMultiSelectSubmit,
  onOpenTextChange,
  onOpenTextSubmit,
  onClosestChange,
  onClosestSubmit,
  onPassJoker,
  onFiftyFiftyJoker,
  onFillSubmit,
  onOrderSubmit,
  onGeoSubmit,
  onMatchingSubmit,
  onConfidentSubmit,
  onPointlessSubmit,
}: Props) {
  const isTrueFalse = question.questionType === 'true_false';
  const isOpenText = question.questionType === 'open_text';
  const isClosestTo = question.questionType === 'closest_to';
  const isConfidentRange = question.questionType === 'confident_range';
  const isPointless = question.questionType === 'pointless';
  const isMultiSelect = question.questionType === 'multi_select';
  const isMultipleChoice = question.questionType === 'multiple_choice';
  const isFillBlank = question.questionType === 'fill_blank';
  const isOrdering = question.questionType === 'ordering';
  const isGeo = question.questionType === 'geo';
  const isMatching = question.questionType === 'matching';
  const isPoll = question.questionType === 'poll';
  const rangeMin = question.rangeMin ?? 0;
  const rangeMax = question.rangeMax ?? 100;

  // Ephemeral answer state for the newer types. Lazy-initialised from the
  // question (this component remounts per question), then reset below if the
  // same instance ever receives a new questionId.
  const blankCount = question.blankCount ?? countBlanks(question.text);
  const [fillValues, setFillValues] = useState<string[]>(() =>
    Array.from({ length: blankCount }, () => ''),
  );
  const [order, setOrder] = useState<number[]>(() => question.options.map((_, i) => i));
  const [localSubmitted, setLocalSubmitted] = useState(false);
  const [pinPoint, setPinPoint] = useState<LatLng | null>(null);
  const [closestInputIsInteger, setClosestInputIsInteger] = useState(() =>
    Number.isInteger(closestValue),
  );
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [links, setLinks] = useState<Array<number | null>>(() => question.options.map(() => null));

  // Confident? ephemeral state
  const [confLow, setConfLow] = useState('');
  const [confHigh, setConfHigh] = useState('');
  const [confBoostKind, setConfBoostKind] = useState<'none' | 'double' | 'copy' | 'swap'>('none');
  const [copyTargetId, setCopyTargetId] = useState<number | null>(null);
  const [swapTargets, setSwapTargets] = useState<number[]>([]);

  // Pointless ephemeral state
  const [pointlessInput, setPointlessInput] = useState('');

  const reorder = usePointerReorder(
    (from, to) => setOrder((prev) => arrayMove(prev, from, to)),
    localSubmitted,
  );

  // Reset ephemeral answer state when a new question arrives — the React
  // "reset state on prop change" pattern (runs during render, no effect needed).
  const [renderedFor, setRenderedFor] = useState(question.questionId);
  if (renderedFor !== question.questionId) {
    setRenderedFor(question.questionId);
    setFillValues(Array.from({ length: blankCount }, () => ''));
    setOrder(question.options.map((_, i) => i));
    setLocalSubmitted(false);
    setPinPoint(null);
    setClosestInputIsInteger(Number.isInteger(closestValue));
    setSelectedLeft(null);
    setLinks(question.options.map(() => null));
    setConfLow('');
    setConfHigh('');
    setConfBoostKind('none');
    setCopyTargetId(null);
    setSwapTargets([]);
    setPointlessInput('');
  }

  const hasAnswered =
    selectedIndex !== null ||
    openTextSubmitted ||
    multiSelectSubmitted ||
    closestSubmitted ||
    localSubmitted;
  // Presentation mode: the big screen plays audio/video, but the phone still shows
  // the question and its image so players can read along.
  const showImage = hasQuestionImage(question.imageUrl);
  const controllerMedia = controller && !!question.mediaType;

  function submitFill() {
    if (localSubmitted) return;
    setLocalSubmitted(true);
    onFillSubmit(fillValues);
  }

  function submitOrder() {
    if (localSubmitted) return;
    setLocalSubmitted(true);
    onOrderSubmit(order);
  }

  function submitGeo() {
    if (localSubmitted || !pinPoint) return;
    setLocalSubmitted(true);
    onGeoSubmit(pinPoint.lat, pinPoint.lng);
  }

  function tapLeft(i: number) {
    if (localSubmitted) return;
    setSelectedLeft((cur) => (cur === i ? null : i));
  }

  function tapRight(slot: number) {
    if (localSubmitted || selectedLeft === null) return;
    const left = selectedLeft;
    setLinks((prev) => {
      const next = [...prev];
      // Each right slot can serve at most one left item — clear it elsewhere first.
      for (let i = 0; i < next.length; i++) if (next[i] === slot) next[i] = null;
      next[left] = slot;
      return next;
    });
    setSelectedLeft(null);
  }

  function submitMatching() {
    if (localSubmitted) return;
    setLocalSubmitted(true);
    onMatchingSubmit(links);
  }

  function submitConfident() {
    if (localSubmitted || !onConfidentSubmit) return;
    let boost: ConfidentBoost | undefined;
    if (confBoostKind === 'double') {
      boost = { kind: 'double' };
    } else if (confBoostKind === 'copy') {
      if (copyTargetId === null) return;
      boost = { kind: 'copy', targetPlayerId: copyTargetId };
      setLocalSubmitted(true);
      onConfidentSubmit({ low: null, high: null, boost });
      return;
    } else if (confBoostKind === 'swap') {
      if (swapTargets.length !== 2) return;
      boost = { kind: 'swap', targetA: swapTargets[0], targetB: swapTargets[1] };
    }
    const low = Number(confLow);
    const high = Number(confHigh);
    if (!confLow.trim() || !confHigh.trim() || !Number.isFinite(low) || !Number.isFinite(high)) {
      return;
    }
    setLocalSubmitted(true);
    onConfidentSubmit({ low: Math.min(low, high), high: Math.max(low, high), boost });
  }

  function submitPointless() {
    if (localSubmitted || !onPointlessSubmit || !pointlessInput.trim()) return;
    setLocalSubmitted(true);
    onPointlessSubmit(pointlessInput.trim());
  }

  if (reading) {
    return (
      <QuestionReadingCard question={question} readLeft={readLeft} hideText={!showQuestionText} />
    );
  }

  // Choice questions get a no-scroll layout: question, then image (shrinks to fit), then
  // the choices pinned at the bottom. Videos keep the regular layout (fixed 16:9 player).
  const isChoice = isTrueFalse || isMultipleChoice || isMultiSelect || isPoll;
  if (isChoice && question.mediaType !== 'video') {
    // No image/media: the question takes the free space instead of a blank gap.
    const hasVisual = question.mediaType ? !controller : showImage;
    const hint = isMultiSelect
      ? 'Select all correct answers'
      : isPoll
        ? 'Poll: no right answer, just vote'
        : null;
    return (
      <div className="q-compact mx-auto max-w-[900px]">
        <div className="flex shrink-0 items-center gap-3">
          <span className="question-counter shrink-0" style={{ marginBottom: 0 }}>
            Q{question.questionIndex + 1}/{question.totalQuestions}
          </span>
          <TimerBar timeLeft={timeLeft} totalSec={question.timeSec} className="flex-1 gap-3" />
        </div>

        {controllerMedia && (
          <p className="inline-flex shrink-0 items-center justify-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Presentation className="size-4" /> Listen / watch on the big screen
          </p>
        )}
        {showQuestionText && (
          <div className={cn('q-compact-text', !hasVisual && 'q-compact-text--solo')}>
            <QuestionText text={question.text} />
          </div>
        )}
        {hint && <p className="shrink-0 text-center text-xs text-[var(--text2)]">{hint}</p>}

        {hasVisual && (
          <div className="q-compact-media">
            {question.mediaType ? (
              <QuestionMedia url={question.mediaUrl} kind={question.mediaType} />
            ) : (
              <QuestionImage src={question.imageUrl} className="q-compact-img" />
            )}
          </div>
        )}

        {(jokersEnabled.pass || jokersEnabled.fiftyFifty) && !hasAnswered && !isPoll && (
          <div className="flex shrink-0 justify-end gap-2">
            {jokersEnabled.pass && (
              <Button
                type="button"
                variant="warning"
                size="sm"
                disabled={jokersUsed.pass}
                title={
                  jokersUsed.pass
                    ? 'Pass already used'
                    : 'Skip this question and receive the base score'
                }
                onClick={onPassJoker}
              >
                <span className="inline-flex items-center gap-1.5">
                  {jokersUsed.pass ? (
                    <Check className="size-4" />
                  ) : (
                    <SkipForward className="size-4" />
                  )}{' '}
                  Pass
                </span>
              </Button>
            )}
            {jokersEnabled.fiftyFifty && isMultipleChoice && (
              <Button
                type="button"
                variant="warning"
                size="sm"
                disabled={jokersUsed.fiftyFifty}
                title={jokersUsed.fiftyFifty ? '50/50 already used' : 'Eliminate 2 wrong answers'}
                onClick={onFiftyFiftyJoker}
              >
                <span className="inline-flex items-center gap-1.5">
                  {jokersUsed.fiftyFifty && <Check className="size-4" />} 50/50
                </span>
              </Button>
            )}
          </div>
        )}

        {isTrueFalse ? (
          <QuadOptionGrid
            options={['True', 'False']}
            selectedIndex={selectedIndex}
            colorFor={(i) => (i === 0 ? '#1f9d57' : '#e2455a')}
            badgeFor={(i) => (i === 0 ? <Check className="size-5" /> : <X className="size-5" />)}
            optionClassName="justify-center"
            labelClassName="flex-none"
            onSelect={onAnswer}
          />
        ) : isMultiSelect ? (
          <>
            <QuadOptionGrid
              options={question.options}
              selectedIndices={selectedIndices}
              selectedBadge={<Check className="size-5" />}
              disabled={multiSelectSubmitted}
              onSelect={onToggleMultiSelect}
            />
            <Button
              type="button"
              variant="default"
              size="lg"
              className="w-full shrink-0"
              onClick={onMultiSelectSubmit}
              disabled={multiSelectSubmitted || selectedIndices.length === 0}
            >
              {multiSelectSubmitted ? (
                'Submitted!'
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  Submit {selectedIndices.length > 0 ? `(${selectedIndices.length} selected)` : ''}
                  <ArrowRight className="size-4" />
                </span>
              )}
            </Button>
          </>
        ) : (
          <QuadOptionGrid
            options={question.options}
            selectedIndex={selectedIndex}
            eliminatedIndices={eliminatedIndices}
            onSelect={onAnswer}
          />
        )}
      </div>
    );
  }

  return (
    <PageVCenter>
      <div
        className={
          showImage ? 'mx-auto w-full max-w-[min(900px,95vw)]' : 'mx-auto w-full max-w-[700px]'
        }
      >
        <div className="question-header">
          <div className="question-counter">
            Question {question.questionIndex + 1} of {question.totalQuestions}
          </div>
          {controllerMedia ? (
            <p className="my-2 inline-flex w-full items-center justify-center gap-1.5 text-sm font-semibold text-muted-foreground">
              <Presentation className="size-4" /> Listen / watch on the big screen
            </p>
          ) : question.mediaType ? (
            <QuestionMedia url={question.mediaUrl} kind={question.mediaType} className="my-3" />
          ) : (
            <QuestionImage src={question.imageUrl} className="question-image" />
          )}
          {showQuestionText && (
            <div
              className="question-text"
              style={{ marginTop: !controllerMedia && (question.mediaType || showImage) ? 12 : 0 }}
            >
              <QuestionText text={question.text} />
            </div>
          )}
          {isClosestTo && (
            <p
              style={{
                fontSize: '0.8rem',
                color: 'var(--text2)',
                margin: '4px 0 0',
                textAlign: 'center',
              }}
            >
              Pick the closest number ({rangeMin}–{rangeMax})
            </p>
          )}
          {isPoll && (
            <p
              style={{
                fontSize: '0.8rem',
                color: 'var(--text2)',
                margin: '4px 0 0',
                textAlign: 'center',
              }}
            >
              Poll: no right answer, just vote
            </p>
          )}
          {isMultiSelect && (
            <p
              style={{
                fontSize: '0.8rem',
                color: 'var(--text2)',
                margin: '4px 0 0',
                textAlign: 'center',
              }}
            >
              Select all correct answers
            </p>
          )}
          <TimerBar timeLeft={timeLeft} totalSec={question.timeSec} className="mt-4 gap-3" />
          {/* Answer counter */}
          {totalPlayers > 0 && (
            <div className="answer-counter">
              {answeredCount} / {totalPlayers} answered
            </div>
          )}
        </div>

        {/* Joker buttons */}
        {(jokersEnabled.pass || jokersEnabled.fiftyFifty) && !hasAnswered && !isPoll && (
          <div
            style={{
              display: 'flex',
              gap: 10,
              padding: '0 20px 4px',
              justifyContent: 'flex-end',
            }}
          >
            {jokersEnabled.pass && (
              <Button
                type="button"
                variant="warning"
                size="sm"
                disabled={jokersUsed.pass}
                title={
                  jokersUsed.pass
                    ? 'Pass already used'
                    : 'Skip this question and receive the base score'
                }
                onClick={onPassJoker}
              >
                <span className="inline-flex items-center gap-1.5">
                  {jokersUsed.pass ? (
                    <Check className="size-4" />
                  ) : (
                    <SkipForward className="size-4" />
                  )}{' '}
                  Pass
                </span>
              </Button>
            )}
            {jokersEnabled.fiftyFifty && isMultipleChoice && (
              <Button
                type="button"
                variant="warning"
                size="sm"
                disabled={jokersUsed.fiftyFifty}
                title={jokersUsed.fiftyFifty ? '50/50 already used' : 'Eliminate 2 wrong answers'}
                onClick={onFiftyFiftyJoker}
              >
                <span className="inline-flex items-center gap-1.5">
                  {jokersUsed.fiftyFifty && <Check className="size-4" />} 50/50
                </span>
              </Button>
            )}
          </div>
        )}

        {isTrueFalse ? (
          <QuadOptionGrid
            className="p-5"
            options={['True', 'False']}
            selectedIndex={selectedIndex}
            colorFor={(i) => (i === 0 ? '#1f9d57' : '#e2455a')}
            badgeFor={(i) => (i === 0 ? <Check className="size-5" /> : <X className="size-5" />)}
            optionClassName="justify-center"
            labelClassName="flex-none"
            onSelect={onAnswer}
          />
        ) : isConfidentRange ? (
          <div className="p-5">
            <div
              className="option-stagger space-y-4 rounded-2xl border border-border p-5"
              style={{ background: 'var(--surface2)' }}
            >
              {(() => {
                const otherPlayers = (question.roster ?? []).filter((p) => p.playerId !== playerId);
                const boostsUsed = question.confidentBoostsUsed ?? {
                  copy: false,
                  swap: false,
                  double: false,
                };
                const isCopy = confBoostKind === 'copy';
                const parsedLow = confLow.trim() ? Number(confLow) : Number.NaN;
                const parsedHigh = confHigh.trim() ? Number(confHigh) : Number.NaN;
                const validRange = Number.isFinite(parsedLow) && Number.isFinite(parsedHigh);
                const span = validRange ? Math.abs(parsedHigh - parsedLow) : null;
                const isExact = span === 0;
                const canSubmit =
                  !localSubmitted &&
                  (isCopy
                    ? copyTargetId !== null
                    : validRange && (confBoostKind !== 'swap' || swapTargets.length === 2));

                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        Smaller accurate range scores more!
                        {question.unit ? ` Unit: ${question.unit}` : ''}
                      </span>
                      {question.rangeMin != null && question.rangeMax != null && (
                        <span>
                          Hint: ~{question.rangeMin.toLocaleString()}–
                          {question.rangeMax.toLocaleString()}
                        </span>
                      )}
                    </div>

                    {!isCopy ? (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="confident-low"
                              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                            >
                              From {question.unit ? `(${question.unit})` : ''}
                            </label>
                            <Input
                              id="confident-low"
                              type="number"
                              step="any"
                              inputMode="decimal"
                              value={confLow}
                              disabled={localSubmitted}
                              onChange={(e) => setConfLow(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && canSubmit && submitConfident()}
                              placeholder="Min"
                              className="text-center text-lg font-bold"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="confident-high"
                              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                            >
                              To {question.unit ? `(${question.unit})` : ''}
                            </label>
                            <Input
                              id="confident-high"
                              type="number"
                              step="any"
                              inputMode="decimal"
                              value={confHigh}
                              disabled={localSubmitted}
                              onChange={(e) => setConfHigh(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && canSubmit && submitConfident()}
                              placeholder="Max"
                              className="text-center text-lg font-bold"
                            />
                          </div>
                        </div>

                        {span !== null && (
                          <div
                            className={cn(
                              'rounded-lg border px-3 py-2 text-center text-xs font-semibold',
                              isExact
                                ? 'border-amber-400/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                            )}
                          >
                            {isExact ? (
                              <span className="inline-flex items-center gap-1">
                                <Sparkles className="size-3.5" /> Exact Bullseye! (1.5× bonus if
                                spot on)
                              </span>
                            ) : (
                              <>
                                Range width: <strong>{span.toLocaleString()}</strong>
                                {question.unit ? ` ${question.unit}` : ''}
                              </>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="rounded-xl border border-primary/40 bg-primary/10 px-3.5 py-2.5 text-center text-xs font-semibold text-primary">
                        Copying another player&apos;s range — pick who you trust below!
                      </div>
                    )}

                    {/* Confidence Boosts (1 use each per game) */}
                    <div className="space-y-2 border-t border-border/70 pt-3">
                      <p className="text-[0.72rem] font-bold uppercase tracking-wider text-muted-foreground">
                        Confidence Boosts (optional · 1 use each)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant={confBoostKind === 'double' ? 'default' : 'outline'}
                          disabled={localSubmitted || boostsUsed.double}
                          onClick={() =>
                            setConfBoostKind((cur) => (cur === 'double' ? 'none' : 'double'))
                          }
                        >
                          <Zap className="size-3.5" /> 2× Double
                          {boostsUsed.double ? ' (used)' : ''}
                        </Button>
                        {otherPlayers.length >= 1 && (
                          <Button
                            type="button"
                            size="sm"
                            variant={confBoostKind === 'copy' ? 'default' : 'outline'}
                            disabled={localSubmitted || boostsUsed.copy}
                            onClick={() => {
                              setConfBoostKind((cur) => (cur === 'copy' ? 'none' : 'copy'));
                              setCopyTargetId(null);
                            }}
                          >
                            <Copy className="size-3.5" /> Copy
                            {boostsUsed.copy ? ' (used)' : ''}
                          </Button>
                        )}
                        {otherPlayers.length >= 2 && (
                          <Button
                            type="button"
                            size="sm"
                            variant={confBoostKind === 'swap' ? 'default' : 'outline'}
                            disabled={localSubmitted || boostsUsed.swap}
                            onClick={() => {
                              setConfBoostKind((cur) => (cur === 'swap' ? 'none' : 'swap'));
                              setSwapTargets([]);
                            }}
                          >
                            <ArrowLeftRight className="size-3.5" /> Swap 2 Rivals
                            {boostsUsed.swap ? ' (used)' : ''}
                          </Button>
                        )}
                      </div>

                      {confBoostKind === 'copy' && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {otherPlayers.map((p) => (
                            <Button
                              key={p.playerId}
                              type="button"
                              size="sm"
                              variant={copyTargetId === p.playerId ? 'default' : 'outline'}
                              disabled={localSubmitted}
                              onClick={() => setCopyTargetId(p.playerId)}
                            >
                              {p.username}
                            </Button>
                          ))}
                        </div>
                      )}

                      {confBoostKind === 'swap' && (
                        <div className="space-y-1.5 pt-1">
                          <p className="text-xs text-muted-foreground">
                            Pick 2 other players to swap ranges after reveal ({swapTargets.length}
                            /2):
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {otherPlayers.map((p) => {
                              const picked = swapTargets.includes(p.playerId);
                              return (
                                <Button
                                  key={p.playerId}
                                  type="button"
                                  size="sm"
                                  variant={picked ? 'default' : 'outline'}
                                  disabled={localSubmitted || (!picked && swapTargets.length >= 2)}
                                  onClick={() =>
                                    setSwapTargets((prev) =>
                                      prev.includes(p.playerId)
                                        ? prev.filter((id) => id !== p.playerId)
                                        : [...prev, p.playerId],
                                    )
                                  }
                                >
                                  {p.username}
                                </Button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="default"
                      size="lg"
                      className="w-full"
                      onClick={submitConfident}
                      disabled={!canSubmit}
                    >
                      {localSubmitted ? (
                        'Locked in!'
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          Lock In Range <ArrowRight className="size-4" />
                        </span>
                      )}
                    </Button>
                  </>
                );
              })()}
            </div>
          </div>
        ) : isPointless ? (
          <div className="p-5">
            <div
              className="option-stagger space-y-3 rounded-2xl border border-border p-5"
              style={{ background: 'var(--surface2)' }}
            >
              <label
                htmlFor="pointless-answer"
                className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Name the most obscure valid answer (0 = Pointless jackpot!)
              </label>
              <Input
                id="pointless-answer"
                type="text"
                value={pointlessInput}
                onChange={(e) => setPointlessInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submitPointless()}
                disabled={localSubmitted}
                placeholder="Type an obscure valid answer…"
                className="text-lg"
              />
              {question.pointlessAnswerCount ? (
                <p className="text-xs text-muted-foreground">
                  {question.pointlessAnswerCount} valid answers
                  {question.pointlessZeroCount
                    ? ` · ${question.pointlessZeroCount} Pointless (0-pt) answer${question.pointlessZeroCount === 1 ? '' : 's'} to find`
                    : ''}
                </p>
              ) : null}
              <Button
                type="button"
                variant="default"
                size="lg"
                className="w-full"
                onClick={submitPointless}
                disabled={localSubmitted || !pointlessInput.trim()}
              >
                {localSubmitted ? (
                  'Locked in!'
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    Lock In Answer <ArrowRight className="size-4" />
                  </span>
                )}
              </Button>
            </div>
          </div>
        ) : isClosestTo ? (
          <div style={{ padding: '20px' }}>
            <div
              className="option-stagger"
              style={{
                background: 'var(--surface2)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                padding: '20px',
              }}
            >
              {(() => {
                const outOfRange =
                  !closestInputIsInteger ||
                  !Number.isInteger(closestValue) ||
                  closestValue < rangeMin ||
                  closestValue > rangeMax;
                return (
                  <>
                    <label
                      htmlFor="closest-answer"
                      className="mb-2 block text-sm font-medium text-muted-foreground"
                    >
                      Your answer — whole number between {rangeMin} and {rangeMax}
                    </label>
                    <IntegerInput
                      id="closest-answer"
                      min={rangeMin}
                      max={rangeMax}
                      value={closestValue}
                      randomOnInvalid
                      disabled={closestSubmitted}
                      aria-invalid={outOfRange}
                      onValueChange={onClosestChange}
                      onValidityChange={setClosestInputIsInteger}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !closestSubmitted && !outOfRange) {
                          onClosestSubmit();
                        }
                      }}
                      className="mb-2 text-center text-lg"
                    />
                    <p
                      className={`mb-3 text-sm ${outOfRange ? 'text-destructive' : 'text-muted-foreground'}`}
                    >
                      {outOfRange
                        ? `Enter a whole number from ${rangeMin} to ${rangeMax}.`
                        : `Range: ${rangeMin} – ${rangeMax}`}
                    </p>
                    <Button
                      type="button"
                      variant="default"
                      size="lg"
                      className="w-full"
                      onClick={onClosestSubmit}
                      disabled={closestSubmitted || outOfRange}
                    >
                      {closestSubmitted ? (
                        'Submitted!'
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          Submit Answer <ArrowRight className="size-4" />
                        </span>
                      )}
                    </Button>
                  </>
                );
              })()}
            </div>
          </div>
        ) : isOpenText ? (
          <div style={{ padding: '20px' }}>
            <div
              className="option-stagger"
              style={{
                background: 'var(--surface2)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                padding: '20px',
              }}
            >
              <label
                htmlFor="open-text-answer"
                style={{
                  display: 'block',
                  color: 'var(--text2)',
                  fontSize: '0.85rem',
                  marginBottom: 10,
                  fontWeight: 500,
                }}
              >
                Your answer
              </label>
              <Input
                id="open-text-answer"
                type="text"
                value={openTextInput}
                onChange={(e) => onOpenTextChange(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !openTextSubmitted && onOpenTextSubmit()}
                disabled={openTextSubmitted}
                placeholder="Type your answer…"
                className="mb-3 text-lg"
              />
              <Button
                type="button"
                variant="default"
                size="lg"
                className="w-full"
                onClick={onOpenTextSubmit}
                disabled={openTextSubmitted || !openTextInput.trim()}
              >
                {openTextSubmitted ? (
                  'Submitted!'
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    Submit Answer <ArrowRight className="size-4" />
                  </span>
                )}
              </Button>
            </div>
          </div>
        ) : isMultiSelect ? (
          <div className="p-5">
            <QuadOptionGrid
              options={question.options}
              selectedIndices={selectedIndices}
              selectedBadge={<Check className="size-5" />}
              disabled={multiSelectSubmitted}
              onSelect={onToggleMultiSelect}
            />
            <Button
              type="button"
              variant="default"
              size="lg"
              className="mt-4 w-full"
              onClick={onMultiSelectSubmit}
              disabled={multiSelectSubmitted || selectedIndices.length === 0}
            >
              {multiSelectSubmitted ? (
                'Submitted!'
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  Submit {selectedIndices.length > 0 ? `(${selectedIndices.length} selected)` : ''}
                  <ArrowRight className="size-4" />
                </span>
              )}
            </Button>
          </div>
        ) : isFillBlank ? (
          <div className="p-5">
            <div
              className="option-stagger"
              style={{
                background: 'var(--surface2)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                padding: '20px',
              }}
            >
              <p className="text-[1.05rem] leading-loose">
                {question.text.split(/_{3,}/).map((frag, fi) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: fragments are positional
                  <span key={fi}>
                    {frag}
                    {fi < blankCount && (
                      <input
                        type="text"
                        value={fillValues[fi] ?? ''}
                        disabled={localSubmitted}
                        onChange={(e) =>
                          setFillValues((v) => {
                            const n = [...v];
                            n[fi] = e.target.value;
                            return n;
                          })
                        }
                        onKeyDown={(e) => e.key === 'Enter' && submitFill()}
                        placeholder={`#${fi + 1}`}
                        className="mx-1 inline-block w-[120px] rounded-md border border-border bg-background px-2 py-1 text-center align-middle text-base"
                      />
                    )}
                  </span>
                ))}
              </p>
              <Button
                type="button"
                variant="default"
                size="lg"
                className="mt-4 w-full"
                onClick={submitFill}
                disabled={localSubmitted || fillValues.slice(0, blankCount).some((v) => !v.trim())}
              >
                {localSubmitted ? (
                  'Submitted!'
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    Submit Answer <ArrowRight className="size-4" />
                  </span>
                )}
              </Button>
            </div>
          </div>
        ) : isOrdering ? (
          <div className="p-5">
            <p className="mb-2 text-center text-sm" style={{ color: 'var(--text2)' }}>
              Drag (or focus a handle and use the arrow keys) to arrange the items into the correct
              order
            </p>
            <div
              className={cn(
                'flex flex-col gap-2',
                reorder.dragPos !== null && 'touch-none select-none',
              )}
              {...reorder.listProps}
            >
              {order.map((optIdx, pos) => (
                <div
                  key={optIdx}
                  style={reorder.dragStyle(pos)}
                  className={cn(
                    'flex items-center gap-2 rounded-lg border bg-[var(--surface2)] p-3',
                    reorder.dragPos === pos
                      ? 'scale-[1.02] cursor-grabbing border-primary shadow-2xl ring-2 ring-primary'
                      : 'border-border transition-transform',
                    reorder.dragPos !== null && reorder.dragPos !== pos && 'opacity-60',
                  )}
                >
                  <button
                    type="button"
                    aria-label="Reorder — drag or use arrow keys"
                    disabled={localSubmitted}
                    {...reorder.handleProps(pos)}
                    className="flex shrink-0 cursor-grab touch-none items-center text-muted-foreground active:cursor-grabbing disabled:cursor-default disabled:opacity-40"
                  >
                    <GripVertical className="size-5" />
                  </button>
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[0.8rem] font-extrabold text-white"
                    style={{ background: quadColor(pos) }}
                  >
                    {pos + 1}
                  </span>
                  <span className="flex-1">
                    <OptionText value={question.options[optIdx]} imgClassName="option-img-sm" />
                  </span>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="default"
              size="lg"
              className="mt-4 w-full"
              onClick={submitOrder}
              disabled={localSubmitted}
            >
              {localSubmitted ? (
                'Submitted!'
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  Submit Order <ArrowRight className="size-4" />
                </span>
              )}
            </Button>
          </div>
        ) : isGeo ? (
          <div className="p-5">
            <p className="mb-2 text-center text-sm" style={{ color: 'var(--text2)' }}>
              Drop your pin on the map — closest to the real spot wins
            </p>
            <MapPicker
              value={pinPoint}
              onChange={localSubmitted ? () => {} : setPinPoint}
              height="52vh"
            />
            <Button
              type="button"
              variant="default"
              size="lg"
              className="mt-4 w-full"
              onClick={submitGeo}
              disabled={localSubmitted || !pinPoint}
            >
              {localSubmitted ? (
                'Submitted!'
              ) : pinPoint ? (
                <span className="inline-flex items-center gap-1.5">
                  Submit pin <ArrowRight className="size-4" />
                </span>
              ) : (
                'Tap the map to place your pin'
              )}
            </Button>
          </div>
        ) : isMatching ? (
          <div className="p-5">
            <p className="mb-3 text-center text-sm" style={{ color: 'var(--text2)' }}>
              Tap a left item, then tap its match on the right
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                {question.options.map((left, i) => {
                  const linkedSlot = links[i];
                  const isSelected = selectedLeft === i;
                  return (
                    <button
                      // biome-ignore lint/suspicious/noArrayIndexKey: left items may repeat text
                      key={`left-${i}`}
                      type="button"
                      disabled={localSubmitted}
                      onClick={() => tapLeft(i)}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border p-3 text-left transition-all disabled:cursor-default',
                        isSelected
                          ? 'border-primary ring-2 ring-primary'
                          : linkedSlot !== null
                            ? 'border-transparent text-white'
                            : 'border-border bg-[var(--surface2)]',
                      )}
                      style={
                        linkedSlot !== null && !isSelected
                          ? { background: quadColor(i) }
                          : undefined
                      }
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[0.8rem] font-extrabold text-white"
                        style={{ background: quadColor(i) }}
                      >
                        {i + 1}
                      </span>
                      <span className="flex-1">
                        <OptionText value={left} imgClassName="option-img-sm" />
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col gap-2">
                {(question.rightOptions ?? []).map((right, slot) => {
                  const linkedLeft = links.indexOf(slot);
                  return (
                    <button
                      // biome-ignore lint/suspicious/noArrayIndexKey: right column is a shuffled, possibly-duplicate list
                      key={`right-${slot}`}
                      type="button"
                      disabled={localSubmitted}
                      onClick={() => tapRight(slot)}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border p-3 text-left transition-all disabled:cursor-default',
                        linkedLeft !== -1
                          ? 'border-transparent text-white'
                          : 'border-border bg-[var(--surface2)]',
                      )}
                      style={linkedLeft !== -1 ? { background: quadColor(linkedLeft) } : undefined}
                    >
                      <span className="flex-1">
                        <OptionText value={right} imgClassName="option-img-sm" />
                      </span>
                      {linkedLeft !== -1 && (
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/20 text-[0.8rem] font-extrabold text-white">
                          {linkedLeft + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            <Button
              type="button"
              variant="default"
              size="lg"
              className="mt-4 w-full"
              onClick={submitMatching}
              disabled={localSubmitted}
            >
              {localSubmitted ? (
                'Submitted!'
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  Submit Matches <ArrowRight className="size-4" />
                </span>
              )}
            </Button>
          </div>
        ) : (
          <QuadOptionGrid
            className="p-5"
            options={question.options}
            selectedIndex={selectedIndex}
            eliminatedIndices={eliminatedIndices}
            onSelect={onAnswer}
          />
        )}
      </div>
    </PageVCenter>
  );
}
