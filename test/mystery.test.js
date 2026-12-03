import test from 'node:test';
import assert from 'node:assert/strict';
import { createMystery, mysteryState, revealMysteryClue, guessMystery, createMysteryRecords } from '../src/mystery.js';
import { currentQuestion, createCorrectionGame, nextQuestion, answer, eligibleCountries } from '../src/game.js';
import { createProgress } from '../src/progress.js';
import { createMistakes, REVIEW_INTERVALS } from '../src/mistakes.js';

const countries = Array.from({ length: 6 }, (_, index) => ({ code: `c${index}`, continent: index < 3 ? 'Europa' : 'Asien' }));
const valid = new Set(countries.map(c => c.code));
const wrong = game => countries.filter(c => c.code !== currentQuestion(game).code).map(c => c.code);
const fresh = () => Object.assign(createMystery(countries, () => .5), { region: 'Welt' });
function storage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), data };
}
function fail(game) {
  guessMystery(game, null, valid, true);
  game.finished = true;
  return game;
}

test('all clue stages award 5–1 points, and resolved input is ignored', () => {
  for (let clue = 1; clue <= 5; clue++) {
    const game = fresh();
    assert.equal(game.nextCountry(), false);
    for (let i = 1; i < clue; i++) assert.equal(revealMysteryClue(game), true);
    assert.equal(mysteryState(game).clues, clue);
    assert.equal(answer(game, currentQuestion(game).code, valid), false, 'ordinary handler must not finalize mystery questions');
    assert.equal(guessMystery(game, currentQuestion(game).code, valid), 'resolved');
    assert.equal(game.streak, 1);
    assert.equal(game.points, 6 - clue);
    assert.equal(game.answers[0].clues, clue);
    assert.equal(game.phase, 'feedback');
    assert.equal(guessMystery(game, wrong(game)[0], valid), false);
    assert.equal(revealMysteryClue(game), false);
    assert.equal(game.answers.length, 1);
  }
});

test('early mistakes reveal clues without ending a streak; duplicates and invalid inputs do nothing', () => {
  const game = fresh(), misses = wrong(game);
  assert.equal(guessMystery(game, 'unknown', valid), false);
  assert.equal(guessMystery(game, misses[0], valid), 'clue');
  assert.equal(mysteryState(game).clues, 2);
  assert.equal(guessMystery(game, misses[0], valid), false);
  assert.equal(mysteryState(game).clues, 2);
  assert.equal(game.answers.length, 0);
  assert.equal(game.phase, 'playing');
  assert.equal(guessMystery(game, currentQuestion(game).code, valid), 'resolved');
  assert.equal(game.answers[0].correct, true);
  assert.equal(game.answers[0].guesses.length, 2);
  assert.equal(game.points, 4);
  assert.equal(game.streak, 1);
});

test('failure only resolves at the last clue, and giving up resolves at any stage', () => {
  const game = fresh();
  const misses = wrong(game);
  for (let i = 0; i < 4; i++) assert.equal(guessMystery(game, misses[i], valid), 'clue');
  assert.equal(revealMysteryClue(game), false);
  assert.equal(game.answers.length, 0);
  assert.equal(guessMystery(game, misses[4], valid), 'resolved');
  assert.equal(game.phase, 'failed');
  assert.equal(game.points, 0);
  assert.equal(game.nextCountry(), false);
  assert.equal(game.answers[0].correct, false);
  for (let stage = 1; stage <= 5; stage++) {
    const abandoned = fresh();
    for (let i = 1; i < stage; i++) revealMysteryClue(abandoned);
    fail(abandoned);
    assert.equal(abandoned.answers[0].gaveUp, true);
    assert.equal(abandoned.answers[0].clues, stage);
    assert.equal(guessMystery(abandoned, 'c0', valid), false);
    assert.equal(mysteryState(abandoned), null);
  }
});

test('regional cycles have no repeats, avoid immediate repeats at boundaries, and reset question state', () => {
  const pool = eligibleCountries(countries, 'Europa');
  const game = createMystery(pool, () => .99), codes = [];
  for (let i = 0; i < 12; i++) {
    const code = currentQuestion(game).code;
    if (i) assert.notEqual(code, codes.at(-1));
    codes.push(code);
    assert.equal(mysteryState(game).clues, 1);
    assert.deepEqual(mysteryState(game).guesses, []);
    guessMystery(game, code, valid);
    assert.equal(game.nextCountry(), true);
  }
  for (let i = 0; i < codes.length; i += pool.length) assert.equal(new Set(codes.slice(i, i + pool.length)).size, pool.length);
  assert.equal(game.streak, 12);
  const single = createMystery([countries[0]]);
  guessMystery(single, 'c0', valid);
  assert.equal(single.nextCountry(), true);
  assert.equal(currentQuestion(single).code, 'c0');
  assert.throws(() => createMystery([]), RangeError);
  assert.throws(() => createMystery([countries[0], countries[0]]), RangeError);
});

test('progress records only resolved countries, eventually solved countries are correct, reviews stay finite', () => {
  const db = storage(), progress = createProgress(countries, () => db), mistakes = createMistakes(countries, () => db);
  const game = fresh();
  guessMystery(game, wrong(game)[0], valid);
  assert.equal(progress.recordAnswer(game), false);
  assert.equal(mistakes.recordAnswer(game), null);
  guessMystery(game, currentQuestion(game).code, valid);
  assert.equal(progress.recordAnswer(game), true);
  assert.equal(progress.recordAnswer(game), false);
  assert.equal(mistakes.recordAnswer(game), null);
  game.nextCountry();
  const failedCode = currentQuestion(game).code;
  guessMystery(game, null, valid, true);
  progress.recordAnswer(game);
  assert.equal(mistakes.recordAnswer(game).transition, 'added');
  game.finished = true;
  assert.equal(progress.recordCompletedRound(game), true);
  assert.deepEqual(progress.getRecentRounds({ topic: 'mystery' }).map(r => [r.total, r.correct]), [[2, 1]]);
  assert.equal(progress.getSummary({ topic: 'mystery' }).attempts, 2);
  assert.equal(createProgress(countries, () => db).getSummary({ topic: 'mystery' }).correct, 1);
  assert.equal(createMistakes(countries, () => db).entries[0].code, failedCode);
  for (let i = 0; i < 2; i++) {
    const practice = createCorrectionGame(countries, [{ topic: 'mystery', code: failedCode }]);
    guessMystery(practice, wrong(practice)[0], valid);
    guessMystery(practice, failedCode, valid);
    progress.recordAnswer(practice); mistakes.recordAnswer(practice);
    assert.equal(nextQuestion(practice), true);
    assert.equal(practice.finished, true);
    assert.equal(progress.recordCompletedRound(practice), true);
  }
  assert.equal(mistakes.entries[0].status, 'review');
  assert.equal(progress.getSummary({ topic: 'mystery' }).practice, 2);
});

test('mixed correction questions preserve clue state per country and use the normal review schedule', () => {
  const db = storage(); let now = 1000;
  const saved = createMistakes(countries, () => db, [], [], () => now);
  const practice = createCorrectionGame(countries, [{ topic: 'mystery', code: 'c0' }, { topic: 'quiz', code: 'c1' }], () => .99);
  guessMystery(practice, null, valid, true); saved.recordAnswer(practice);
  assert.equal(nextQuestion(practice), true);
  assert.equal(mysteryState(practice), null);
  assert.equal(answer(practice, 'c1', valid), true);
  assert.equal(nextQuestion(practice), true);
  for (let i = 0; i < 2 + REVIEW_INTERVALS.length; i++) {
    if (saved.nextDueAt !== null) now = saved.nextDueAt;
    const review = createCorrectionGame(countries, saved.selectQuestions());
    guessMystery(review, 'c0', valid); saved.recordAnswer(review);
  }
  assert.equal(saved.entries.length, 0);
});

test('records compare completed streaks by region, preserve ties, and exclude abandonment and practice', () => {
  const db = storage(), records = createMysteryRecords(() => db), game = fresh();
  assert.equal(records.record(game), null);
  guessMystery(game, currentQuestion(game).code, valid); game.nextCountry(); fail(game);
  assert.deepEqual(records.record(game), { kind: 'first', best: 1 });
  assert.deepEqual(records.record(game), { kind: 'first', best: 1 });
  assert.equal(createMysteryRecords(() => db).getBest('Welt'), 1);
  assert.equal(records.getBest('Europa'), null);
  const tied = fresh(); guessMystery(tied, currentQuestion(tied).code, valid); tied.nextCountry(); fail(tied);
  assert.equal(records.record(tied).kind, 'tied');
  assert.equal(records.record(fail(fresh())).kind, 'lower');
  const better = fresh();
  for (let i = 0; i < 2; i++) { guessMystery(better, currentQuestion(better).code, valid); better.nextCountry(); }
  fail(better); assert.equal(records.record(better).kind, 'improved');
  assert.equal(records.record({ ...better, practice: true }), null);
  assert.equal(records.resetAll(() => false), false);
  assert.equal(createMysteryRecords(() => db).getBest('Welt'), 2);
  assert.equal(records.reset('Welt'), true); assert.equal(records.getBest('Welt'), null);
  records.record(fail(fresh()));
  assert.equal(records.resetAll(), true); assert.equal(records.hasRecords, false);
});

test('invalid storage is ignored and storage failures retain session records; failed reset keeps existing records', () => {
  const db = storage();
  db.setItem('worldQuizMysteryRecords', '{broken');
  assert.equal(createMysteryRecords(() => db).hasRecords, false);
  db.setItem('worldQuizMysteryRecords', JSON.stringify({ version: 1, ruleset: 'mystery-streak-v1', records: { Welt: -1, Europa: 3, Asien: 1.5, unknown: 9 } }));
  const records = createMysteryRecords(() => db);
  assert.equal(records.getBest('Welt'), null); assert.equal(records.getBest('Europa'), 3);
  db.setItem = () => { throw new Error('full'); };
  assert.equal(records.reset('Europa'), false); assert.equal(records.getBest('Europa'), 3);
  records.record(fail(fresh()));
  assert.equal(records.persistent, false); assert.equal(records.getBest('Welt'), 0);
  const unavailable = createMysteryRecords(() => { throw new Error('blocked'); });
  unavailable.record(fail(fresh()));
  assert.equal(unavailable.persistent, false); assert.equal(unavailable.getBest('Welt'), 0);
});
