import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSprint, createSprintRecords, sprintRecordLabel } from '../src/sprint.js';
import { answer, answerPopulation, currentQuestion, roundedPopulation, questionTopic, eligibleCountries } from '../src/game.js';
import { createProgress } from '../src/progress.js';
import { createMistakes } from '../src/mistakes.js';
const read = async name => JSON.parse(await readFile(new URL(`../assets/data/${name}.json`, import.meta.url)));
const [countries, rivers, mountains, marine, lake, city] = await Promise.all(['countries', 'rivers', 'mountains', 'marine', 'lake', 'cities'].map(read));
const extras = { marine, lake, city };
const storage = () => { const data = new Map(); return { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) }; };
function fixture(region = 'Welt') {
  let now = 0;
  const pool = p => eligibleCountries(p, region);
  const game = createSprint(pool(countries), pool(rivers), pool(mountains), { marine: region === 'Welt' ? marine : [], lake: pool(lake), city: pool(city) }, () => .5, () => now);
  game.region = region;
  return { game, time: value => { now = value; }, advance: value => { now += value; game.tick(); } };
}
function submit(game, correct = true) {
  const q = currentQuestion(game), topic = questionTopic(game);
  if (topic === 'population') return answerPopulation(game, correct ? roundedPopulation(q.population) : q.populationOptions.find(p => p !== roundedPopulation(q.population)));
  const pool = topic === 'river' ? rivers : topic === 'mountain' ? mountains : extras[topic] ?? countries;
  return answer(game, correct ? q.code : pool.find(p => p.code !== q.code).code, new Set(pool.map(p => p.code)));
}
test('countdown, feedback and deadline enforce valid input at boundaries', () => {
  const f = fixture(), g = f.game;
  assert.equal(submit(g), false);
  f.advance(2999); assert.equal(g.phase, 'countdown');
  f.advance(1); assert.equal(submit(g), true);
  assert.equal(g.points, 100); assert.equal(submit(g), false);
  f.advance(599); assert.equal(g.index, 0);
  f.advance(1); assert.equal(g.index, 1);
  assert.equal(submit(g, false), true);
  assert.equal(g.points, 50); assert.equal(g.streak, 0);
  f.advance(1199); assert.equal(g.index, 1);
  f.advance(1); assert.equal(g.index, 2);
  f.time(92999); assert.equal(submit(g), true);
  f.time(93000); assert.equal(submit(g), false);
  assert.equal(g.finished, true); assert.equal(g.remaining(), 0);
});
test('streak bonus caps, penalties floor at zero, and sleeping past deadline ends immediately', () => {
  const f = fixture(), g = f.game; f.advance(3000);
  for (let i = 0; i < 6; i++) { assert.equal(submit(g), true); f.advance(600); }
  assert.equal(g.points, 950); assert.equal(g.longestStreak, 6);
  submit(g, false); f.advance(1200); assert.equal(g.streak, 0);
  submit(g); assert.equal(g.points, 1000);
  const empty = fixture(); empty.advance(100000); assert.equal(empty.game.finished, true);
  const wrong = fixture(); wrong.advance(3000); submit(wrong.game, false); assert.equal(wrong.game.points, 0);
});
test('regional batches balance topics and consume every target before recycling', () => {
  const f = fixture('Ozeanien'), g = f.game;
  assert.ok(g.questions.every(q => q.topic !== 'marine' && q.continent === 'Ozeanien'));
  assert.equal(new Set(g.questions.slice(0, 8).map(q => q.topic)).size, 8);
  const count = g.questions.length;
  assert.equal(new Set(g.questions.map(q => q.code)).size, count);
  f.advance(3000);
  for (let i = 0; i < count; i++) { assert.equal(submit(g), true); f.advance(600); }
  assert.equal(g.index, count); assert.equal(g.questions.length, count * 2);
});
test('sprint answers integrate with progress and mistakes; unanswered targets are excluded', () => {
  const f = fixture(), g = f.game, store = storage();
  const progress = createProgress(countries, () => store, rivers, mountains, () => 1, extras);
  const mistakes = createMistakes(countries, () => store, rivers, mountains, () => 1, extras);
  f.advance(3000); submit(g, false);
  assert.equal(progress.recordAnswer(g), true); mistakes.recordAnswer(g);
  assert.equal(progress.recordAnswer(g), false); assert.equal(mistakes.count, 1);
  f.advance(90000);
  assert.equal(progress.recordCompletedRound(g), true);
  assert.equal(progress.getRecentRounds()[0].total, 1);
  assert.equal(createProgress(countries, () => store, rivers, mountains, () => 1, extras).getRecentRounds()[0].mode, 'sprint');
});
test('records persist per region, reject invalid values, reset, and degrade to session storage', () => {
  const store = storage(), records = createSprintRecords(() => store), f = fixture();
  f.advance(3000); submit(f.game); f.advance(90000);
  assert.equal(records.record(f.game).best, 100);
  assert.equal(records.record(f.game).best, 100);
  assert.equal(createSprintRecords(() => store).getBest('Welt'), 100);
  assert.equal(records.getBest('Europa'), null);
  assert.equal(records.reset('Welt'), true); assert.equal(records.hasRecords, false);
  records.record({ ...f.game, points: 200 }); assert.equal(records.resetAll(), true);
  store.setItem('worldQuizSprintRecords', JSON.stringify({ version: 1, ruleset: '90s-v1', records: { Welt: -1, Europa: '10' } }));
  assert.equal(createSprintRecords(() => store).hasRecords, false);
  store.setItem('worldQuizSprintRecords', '{'); assert.equal(createSprintRecords(() => store).hasRecords, false);
  const broken = createSprintRecords(() => { throw Error('blocked'); });
  broken.record(f.game); assert.equal(broken.persistent, false); assert.equal(broken.getBest('Welt'), 100);
  const failing = createSprintRecords(() => ({ getItem: () => null, setItem: () => { throw Error('full'); } }));
  failing.record(f.game); assert.equal(failing.persistent, false); assert.equal(failing.getBest('Welt'), 100);
});

test('late feedback input cannot answer an unseen question and failed combined reset preserves records', () => {
  const f = fixture(); f.advance(3000); submit(f.game);
  f.time(4000);
  assert.equal(submit(f.game), false);
  assert.equal(f.game.index, 0);
  f.game.tick(); assert.equal(f.game.index, 1);
  const store = storage(), records = createSprintRecords(() => store);
  f.advance(90000); records.record(f.game);
  assert.equal(records.resetAll(() => false), false);
  assert.equal(records.getBest('Welt'), 100);
  assert.equal(createSprintRecords(() => store).getBest('Welt'), 100);
  assert.equal(records.record({ ...f.game, points: NaN }), null);
  assert.equal(records.record({ ...f.game, practice: true }), null);
});


test('record answer counts persist and stay attached to the best run', () => {
  const store = storage(), records = createSprintRecords(() => store);
  const game = { mode: 'sprint', finished: true, region: 'Welt', points: 100,
    answers: [{ correct: true }, { correct: false }] };
  records.record(game);
  const best = { points: 100, correct: 1, wrong: 1 };
  assert.deepEqual(records.getRecord('Welt'), best);
  assert.deepEqual(createSprintRecords(() => store).getRecord('Welt'), best);
  assert.equal(sprintRecordLabel(best), '100 Punkte · 1 richtig · 1 falsch');
  for (const points of [50, 100]) {
    const result = records.record({ ...game, points, answers: [{ correct: true }] });
    assert.deepEqual(result.record, best);
  }
  records.record({ ...game, points: 200, answers: [{ correct: true }, { correct: true }] });
  assert.deepEqual(records.getRecord('Welt'), { points: 200, correct: 2, wrong: 0 });
  const copy = records.getRecord('Welt'); copy.correct = 99;
  assert.equal(records.getRecord('Welt').correct, 2);
});

test('legacy records retain scores without inventing answer counts', () => {
  const store = storage();
  store.setItem('worldQuizSprintRecords', JSON.stringify({ version: 1, ruleset: '90s-v1', records: { Welt: 100 } }));
  const records = createSprintRecords(() => store);
  assert.deepEqual(records.getRecord('Welt'), { points: 100, correct: null, wrong: null });
  assert.match(sprintRecordLabel(records.getRecord('Welt')), /Antwortzahlen nicht gespeichert/);
  records.record({ mode: 'sprint', finished: true, region: 'Europa', points: 0, answers: [] });
  assert.equal(createSprintRecords(() => store).getBest('Welt'), 100);
  records.record({ mode: 'sprint', finished: true, region: 'Welt', points: 100, answers: [{ correct: true }] });
  assert.deepEqual(records.getRecord('Welt'), { points: 100, correct: 1, wrong: 0 });
  store.setItem('worldQuizSprintRecords', JSON.stringify({ version: 2, ruleset: '90s-v1', records: {
    Welt: { points: 100, correct: -1, wrong: 2 }, Europa: { points: 100, correct: 1, wrong: null }
  } }));
  assert.equal(createSprintRecords(() => store).hasRecords, false);
});
