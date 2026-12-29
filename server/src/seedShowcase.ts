import type { Database } from 'sqlite';
import type { QuizQuestion } from './types';

const ULTIMATE_SHOW_TITLE = 'Ultimate Quiz Night: Confident?, Pointless & More';
const ULTIMATE_SHOW_DESCRIPTION =
  'A 4-round live game show blending Confident? range betting (+ Copy/Swap/Double boosts), Pointless obscurity hunting, chronological ordering, and map pins.';

const ULTIMATE_SHOW_QUESTIONS: QuizQuestion[] = [
  {
    questionType: 'title_slide',
    text: 'Welcome to Ultimate Quiz Night!',
    explanation:
      'No dull A/B/C/D grind. Tonight tests nerve (Confident? Ranges), obscurity (Pointless), deduction (Timelines), and geography (Map Pins).',
    options: [],
    correctIndex: 0,
    baseScore: 0,
    timeSec: 0,
  },
  {
    questionType: 'confident_range',
    text: 'In what year was the very first Apple iPhone released?',
    options: [],
    correctIndex: 0,
    correctAnswer: '2007',
    unit: 'year',
    rangeMin: 1995,
    rangeMax: 2020,
    baseScore: 600,
    timeSec: 35,
    explanation:
      'Steve Jobs unveiled the original iPhone in January 2007 and it went on sale on 29 June 2007.',
    tags: ['Confident?', 'Tech'],
  },
  {
    questionType: 'confident_range',
    text: 'How many bones are in the adult human body?',
    options: [],
    correctIndex: 0,
    correctAnswer: '206',
    unit: 'bones',
    rangeMin: 100,
    rangeMax: 400,
    baseScore: 600,
    timeSec: 35,
    explanation:
      'Babies are born with around 270 soft bones that gradually fuse into 206 by adulthood.',
    tags: ['Confident?', 'Science'],
  },
  {
    questionType: 'confident_range',
    text: 'How tall is the Eiffel Tower in Paris, measured to the tip of its antenna?',
    options: [],
    correctIndex: 0,
    correctAnswer: '330',
    unit: 'metres',
    rangeMin: 150,
    rangeMax: 600,
    baseScore: 600,
    timeSec: 35,
    explanation:
      'A new radio antenna lifted by helicopter in March 2022 brought the Eiffel Tower from 324 m to 330 m.',
    tags: ['Confident?', 'Landmarks'],
  },
  {
    questionType: 'standings_slide',
    text: 'Standings after Confident? — Next Up: Pointless!',
    options: [],
    correctIndex: 0,
    baseScore: 0,
    timeSec: 0,
  },
  {
    questionType: 'pointless',
    text: 'Name a country or territory that shares a land border with Brazil',
    options: [],
    correctIndex: 0,
    baseScore: 600,
    timeSec: 35,
    pointlessAnswers: [
      { answer: 'Argentina', score: 82 },
      { answer: 'Colombia', score: 58 },
      { answer: 'Peru', score: 52 },
      { answer: 'Venezuela', score: 46 },
      { answer: 'Uruguay', score: 44 },
      { answer: 'Bolivia', score: 38 },
      { answer: 'Paraguay', score: 34 },
      { answer: 'Guyana', score: 9 },
      { answer: 'Suriname', score: 3, aliases: ['Surinam'] },
      { answer: 'French Guiana', score: 0, aliases: ['France', 'Guyane'] },
    ],
    explanation:
      'Brazil borders every South American country except Chile and Ecuador — and its border with French Guiana makes Brazil France’s longest land neighbour!',
    tags: ['Pointless', 'Geography'],
  },
  {
    questionType: 'pointless',
    text: 'Name a chemical element whose symbol does NOT start with its English first letter',
    options: [],
    correctIndex: 0,
    baseScore: 600,
    timeSec: 35,
    pointlessAnswers: [
      { answer: 'Gold', score: 74, aliases: ['Au'] },
      { answer: 'Silver', score: 66, aliases: ['Ag'] },
      { answer: 'Iron', score: 58, aliases: ['Fe'] },
      { answer: 'Sodium', score: 48, aliases: ['Na'] },
      { answer: 'Potassium', score: 42, aliases: ['K'] },
      { answer: 'Mercury', score: 35, aliases: ['Hg'] },
      { answer: 'Lead', score: 29, aliases: ['Pb'] },
      { answer: 'Tin', score: 14, aliases: ['Sn'] },
      { answer: 'Tungsten', score: 6, aliases: ['W', 'Wolfram'] },
      { answer: 'Antimony', score: 0, aliases: ['Sb', 'Stibium'] },
    ],
    explanation:
      'Ten elements keep symbols from Latin or German roots: Au, Ag, Fe, Na, K, Hg, Pb, Sn, W (Wolfram), and Sb (Stibium = Antimony).',
    tags: ['Pointless', 'Science'],
  },
  {
    questionType: 'pointless',
    text: 'Name a club that has won the English Premier League (1992–2025)',
    options: [],
    correctIndex: 0,
    baseScore: 600,
    timeSec: 30,
    pointlessAnswers: [
      { answer: 'Manchester United', score: 88, aliases: ['Man United', 'Man Utd', 'Man U'] },
      { answer: 'Manchester City', score: 80, aliases: ['Man City'] },
      { answer: 'Chelsea', score: 64 },
      { answer: 'Arsenal', score: 59 },
      { answer: 'Liverpool', score: 54 },
      { answer: 'Leicester City', score: 18, aliases: ['Leicester'] },
      { answer: 'Blackburn Rovers', score: 0, aliases: ['Blackburn'] },
    ],
    explanation:
      'Only seven clubs have lifted the Premier League trophy — Blackburn Rovers won it in 1994–95 with Alan Shearer and Chris Sutton.',
    tags: ['Pointless', 'Sport'],
  },
  {
    questionType: 'ordering',
    text: 'Put these landmark inventions in chronological order (oldest first)',
    options: ['Printing Press', 'Steam Engine', 'Telephone', 'Transistor'],
    correctIndex: 0,
    baseScore: 600,
    timeSec: 30,
    explanation:
      'Printing Press (~1440) → Newcomen Steam Engine (1712) → Telephone (1876) → Transistor (1947).',
    tags: ['Order', 'History'],
  },
  {
    questionType: 'geo',
    text: 'Drop a pin on Reykjavík — the world’s northernmost capital of a sovereign state',
    options: [],
    correctIndex: 0,
    geo: { lat: 64.1466, lng: -21.9426 },
    baseScore: 600,
    timeSec: 30,
    explanation: 'Reykjavík sits on the southwestern coast of Iceland at 64.15° N.',
    tags: ['Map', 'Geography'],
  },
  {
    questionType: 'confident_range',
    text: 'FINALE (Double Points!): Average distance from Earth to the Moon in kilometres?',
    options: [],
    correctIndex: 0,
    correctAnswer: '384400',
    unit: 'km',
    rangeMin: 100000,
    rangeMax: 1000000,
    baseScore: 1000,
    timeSec: 40,
    explanation:
      'The average centre-to-centre Earth–Moon distance is 384,400 km — roughly 30 Earths lined up!',
    tags: ['Confident?', 'Finale', 'Space'],
  },
];

/**
 * Seed the Ultimate Quiz Night starter show once on an empty database so a new
 * host can launch a full Confident? + Pointless + Map + Ordering show right away.
 */
export async function seedUltimateShowIfEmpty(db: Database): Promise<void> {
  const row = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM quizzes');
  if ((row?.count ?? 0) > 0) return;

  const res = await db.run(
    "INSERT INTO quizzes (title, description, language, owner_id, owner_kind) VALUES (?, ?, 'en', NULL, 'admin')",
    ULTIMATE_SHOW_TITLE,
    ULTIMATE_SHOW_DESCRIPTION,
  );
  const quizId = res.lastID;
  for (let i = 0; i < ULTIMATE_SHOW_QUESTIONS.length; i++) {
    const q = ULTIMATE_SHOW_QUESTIONS[i];
    await db.run(
      'INSERT INTO questions (quiz_id, text, options, correct_index, base_score, time_sec, order_index, question_type, correct_answer, explanation, range_min, range_max, geo, tags, unit, pointless_answers) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      quizId,
      q.text,
      JSON.stringify(q.options ?? []),
      q.correctIndex ?? 0,
      q.baseScore,
      q.timeSec ?? 25,
      i,
      q.questionType ?? 'multiple_choice',
      q.correctAnswer ?? null,
      q.explanation ?? null,
      q.rangeMin ?? null,
      q.rangeMax ?? null,
      q.geo ? JSON.stringify(q.geo) : null,
      q.tags ? JSON.stringify(q.tags) : null,
      q.unit ?? null,
      q.pointlessAnswers ? JSON.stringify(q.pointlessAnswers) : null,
    );
  }
}
