import assert from 'node:assert/strict';
import { parseConfidentSubmission, scoreConfidentRound } from '../src/confidentScoring';
import { scorePointlessAnswer } from '../src/pointlessScoring';

// ─── Confident? Scoring Tests ────────────────────────────────────────────────
{
  // Narrowest accurate wins full baseScore (600); wider accurate gets 1/3 (200); miss gets 0
  const res = scoreConfidentRound(
    [
      { playerId: 1, username: 'Alice', submission: { low: 2005, high: 2010 }, answerOrder: 1 },
      { playerId: 2, username: 'Bob', submission: { low: 2000, high: 2015 }, answerOrder: 2 },
      { playerId: 3, username: 'Charlie', submission: { low: 2010, high: 2020 }, answerOrder: 3 },
    ],
    2007,
    600,
  );
  assert.equal(res.get(1)?.score, 600);
  assert.equal(res.get(1)?.isNarrowest, true);
  assert.equal(res.get(2)?.score, 200);
  assert.equal(res.get(3)?.score, 0);
  assert.equal(res.get(3)?.isCorrect, false);
}

{
  // Anti-cheese rule: when EVERY player is right, widest range scores 0!
  const res = scoreConfidentRound(
    [
      { playerId: 1, username: 'Alice', submission: { low: 200, high: 210 }, answerOrder: 1 },
      { playerId: 2, username: 'Bob', submission: { low: 180, high: 250 }, answerOrder: 2 },
      { playerId: 3, username: 'Cheese', submission: { low: 0, high: 999999 }, answerOrder: 3 },
    ],
    206,
    600,
  );
  assert.equal(res.get(1)?.score, 600);
  assert.equal(res.get(2)?.score, 200);
  assert.equal(res.get(3)?.score, 0);
  assert.equal(res.get(3)?.antiCheeseZero, true);
}

{
  // Bullseye + Double + Copy + Swap resolution order
  // Alice nails exact 330 (bullseye) with Double -> swapped with Charlie's miss (0)!
  // Charlie had 100-200 -> gets Alice's 330-330 bullseye (900 pts)!
  // Bob copies Alice BEFORE swap -> gets 330-330 bullseye (900 pts)!
  // Dave swaps Alice & Charlie and submits 300-350 -> gets 200 pts!
  const res = scoreConfidentRound(
    [
      {
        playerId: 1,
        username: 'Alice',
        submission: { low: 330, high: 330, boost: { kind: 'double' } },
        answerOrder: 1,
      },
      {
        playerId: 2,
        username: 'Bob',
        submission: { low: null, high: null, boost: { kind: 'copy', targetPlayerId: 1 } },
        answerOrder: 2,
      },
      {
        playerId: 3,
        username: 'Charlie',
        submission: { low: 100, high: 200 },
        answerOrder: 3,
      },
      {
        playerId: 4,
        username: 'Dave',
        submission: { low: 300, high: 350, boost: { kind: 'swap', targetA: 1, targetB: 3 } },
        answerOrder: 4,
      },
    ],
    330,
    600,
  );
  assert.equal(res.get(1)?.score, 0, 'Alice got swapped onto Charlie miss');
  assert.equal(res.get(2)?.score, 900, 'Bob copied Alice bullseye before swap');
  assert.equal(res.get(3)?.score, 900, 'Charlie received Alice bullseye via swap');
  assert.equal(res.get(4)?.score, 200, 'Dave in range (not narrowest)');
}

{
  // Mutual copy loop -> neither scores
  const res = scoreConfidentRound(
    [
      {
        playerId: 1,
        username: 'Alice',
        submission: { low: null, high: null, boost: { kind: 'copy', targetPlayerId: 2 } },
        answerOrder: 1,
      },
      {
        playerId: 2,
        username: 'Bob',
        submission: { low: null, high: null, boost: { kind: 'copy', targetPlayerId: 1 } },
        answerOrder: 2,
      },
    ],
    100,
    600,
  );
  assert.equal(res.get(1)?.score, 0);
  assert.equal(res.get(2)?.score, 0);
}

{
  // Parser handles reversed bounds cleanly
  const parsed = parseConfidentSubmission(JSON.stringify({ low: 500, high: 100 }));
  assert.deepEqual(parsed, { low: 100, high: 500, boost: undefined });
}

// ─── Pointless Scoring Tests ─────────────────────────────────────────────────
const brazilNeighbours = [
  { answer: 'Argentina', score: 82 },
  { answer: 'Suriname', score: 3, aliases: ['Surinam'] },
  { answer: 'French Guiana', score: 0, aliases: ['France', 'Guyane'] },
];

{
  // Pointless (0) via alias -> 1.5× baseScore (900)
  const r = scorePointlessAnswer('  France! ', brazilNeighbours, 600);
  assert.equal(r.isCorrect, true);
  assert.equal(r.isPointless, true);
  assert.equal(r.matchedAnswer, 'French Guiana');
  assert.equal(r.pointlessScore, 0);
  assert.equal(r.points, 900);
}

{
  // Obscure answer with slight typo -> Suriname (score 3 -> 582 pts)
  const r = scorePointlessAnswer('Surinme', brazilNeighbours, 600);
  assert.equal(r.isCorrect, true);
  assert.equal(r.matchedAnswer, 'Suriname');
  assert.equal(r.pointlessScore, 3);
  assert.equal(r.points, 582);
}

{
  // Obvious answer -> Argentina (score 82 -> 108 pts)
  const r = scorePointlessAnswer('the Argentina', brazilNeighbours, 600);
  assert.equal(r.isCorrect, true);
  assert.equal(r.pointlessScore, 82);
  assert.equal(r.points, 108);
}

{
  // Wrong answer -> Chile (score 100, 0 pts)
  const r = scorePointlessAnswer('Chile', brazilNeighbours, 600);
  assert.equal(r.isCorrect, false);
  assert.equal(r.pointlessScore, 100);
  assert.equal(r.points, 0);
}

console.log('✅ All Confident? and Pointless engine unit tests passed!');
