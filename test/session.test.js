import test from 'node:test';
import assert from 'node:assert/strict';
import { createTopicCatalog } from '../src/topic-catalog.js';
import { createSession } from '../src/session.js';
import { createProgress } from '../src/progress.js';
import { createMistakes } from '../src/mistakes.js';
import { createHighscores } from '../src/highscores.js';
import { createSprintRecords } from '../src/sprint.js';
import { createMysteryRecords } from '../src/mystery.js';
import { createCorrectionGame, currentQuestion, roundedPopulation, questionTopic } from '../src/game.js';

function fixture() {
  let now = 1000, serial = 0;
  const timeouts = new Map(), intervals = new Map(), values = new Map(), events = [];
  const scheduler = {
    setTimeout(fn) { const id = ++serial; timeouts.set(id, fn); return id; },
    clearTimeout(id) { timeouts.delete(id); },
    setInterval(fn) { const id = ++serial; intervals.set(id, fn); return id; },
    clearInterval(id) { intervals.delete(id); },
  };
  const countries = Array.from({ length: 10 }, (_, i) => ({ code: `c${i}`, name: `Country ${i}`, continent: i < 5 ? 'Europa' : 'Asien', population: 100000 * (i + 1) }));
  const catalog = createTopicCatalog({ countries });
  const storageProvider = () => ({ getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) });
  const clock = () => now;
  const progress = createProgress({ catalog, storageProvider, clock });
  const mistakes = createMistakes({ catalog, storageProvider, clock });
  const highscores = createHighscores({ catalog, storageProvider });
  const sprintRecords = createSprintRecords(storageProvider), mysteryRecords = createMysteryRecords(storageProvider);
  const session = createSession({ catalog, progress, mistakes, highscores, sprintRecords, mysteryRecords,
    clock, scheduler, random: () => 0.4, onChange: event => events.push(event) });
  return { session, catalog, progress, mistakes, highscores, sprintRecords, mysteryRecords, values, events, timeouts, intervals,
    setTime: value => { now = value; }, respond() {
      const g = session.state.game, q = currentQuestion(g);
      return session.submit(questionTopic(g) === 'population' ? roundedPopulation(q.population) : q.code);
    } };
}

test('session records each answer once and completes a standard round only on advance', () => {
  const f = fixture(), { session, progress, highscores } = f;
  session.configure({ mode: 'quiz', region: 'Europa', count: 5 }); session.start();
  assert.equal(session.submit('river-invalid'), false);
  for (let i = 0; i < 5; i++) {
    assert.equal(session.advance(), false);
    assert.equal(f.respond(), true);
    assert.equal(f.respond(), false);
    assert.equal(progress.getSummary().attempts, i + 1);
    if (i === 4) assert.equal(highscores.hasRecords, false);
    assert.equal(session.advance(), true);
  }
  assert.equal(session.state.game.finished, true);
  assert.equal(highscores.getBest('quiz', 'Europa', 5), 5);
  assert.equal(progress.getRecentRounds().length, 1);
  assert.equal(session.advance(), false);
  assert.equal(progress.getRecentRounds().length, 1);
});

test('cancelled or stale advance callbacks cannot change a restarted or abandoned game', () => {
  const f = fixture(), { session, timeouts } = f;
  session.configure({ mode: 'quiz', count: 5 }); session.start();
  session.submit(currentQuestion(session.state.game).code, { autoNext: true });
  const stale = [...timeouts.values()][0];
  session.start(); stale();
  assert.equal(session.state.game.index, 0);
  assert.equal(session.state.game.answers.length, 0);
  assert.equal(timeouts.size, 0);
  session.submit(currentQuestion(session.state.game).code, { autoNext: true });
  const cancelled = [...timeouts.values()][0];
  session.cancelAdvance(); cancelled();
  assert.equal(session.state.game.index, 0);
  assert.equal(session.advance(), true);
  session.submit(currentQuestion(session.state.game).code, { autoNext: true });
  const abandoned = [...timeouts.values()][0];
  session.configure({ region: 'Asien' }); abandoned();
  assert.equal(session.state.game, null);
  assert.equal(f.highscores.hasRecords, false);
  assert.equal(f.progress.getRecentRounds().length, 0);
});

test('automatic completion and disposal own their timer lifecycles', () => {
  const f = fixture(), { session } = f;
  session.configure({ mode: 'quiz', count: 5 }); session.start();
  for (let i = 0; i < 5; i++) {
    session.submit(currentQuestion(session.state.game).code, { autoNext: true });
    [...f.timeouts.values()][0]();
  }
  assert.equal(session.state.game.finished, true);
  assert.equal(f.timeouts.size, 0);
  assert.equal(f.progress.getRecentRounds().length, 1);
  session.configure({ mode: 'sprint' }); session.start();
  const stale = [...f.intervals.values()][0], count = f.events.length;
  session.dispose(); stale();
  assert.equal(f.intervals.size, 0);
  assert.equal(f.events.length, count);
});

test('sprint countdown, feedback, deadline and completion use the injected clock', () => {
  const f = fixture(), { session, progress } = f;
  session.configure({ mode: 'sprint' }); session.start();
  assert.equal(f.intervals.size, 1);
  assert.equal(f.respond(), false);
  f.setTime(4000); session.tick();
  assert.equal(f.respond(), true);
  assert.equal(f.respond(), false);
  f.setTime(4600); session.tick();
  assert.equal(session.state.game.index, 1);
  f.setTime(94000);
  assert.equal(f.respond(), false);
  assert.equal(session.state.game.finished, true);
  assert.equal(f.intervals.size, 0);
  assert.equal(progress.getSummary().attempts, 1);
  assert.equal(progress.getRecentRounds().length, 1);
  assert.equal(f.sprintRecords.getBest('Welt'), 100);
  const count = f.events.length; session.tick();
  assert.equal(f.events.length, count);
});

test('aborted sprint callbacks cannot finish a replacement round or create records', () => {
  const f = fixture(), { session } = f;
  session.configure({ mode: 'sprint' }); session.start();
  const stale = [...f.intervals.values()][0];
  session.configure({ mode: 'quiz', count: 5 }); session.start();
  f.setTime(100000); stale();
  assert.equal(session.state.game.mode, 'quiz');
  assert.equal(session.state.game.finished, false);
  assert.equal(f.sprintRecords.hasRecords, false);
});

test('mystery clues do not count as answers; resolved countries and failed series count once', () => {
  const f = fixture(), { session, catalog, progress } = f;
  session.configure({ mode: 'mystery', region: 'Europa' }); session.start();
  const target = currentQuestion(session.state.game);
  const wrong = catalog.pool('quiz', 'Europa').find(c => c.code !== target.code).code;
  assert.equal(session.submit(wrong), 'clue');
  assert.equal(progress.getSummary().attempts, 0);
  assert.equal(session.submit(wrong), false);
  assert.equal(f.respond(), 'resolved');
  assert.equal(progress.getSummary().attempts, 1);
  assert.equal(f.timeouts.size, 1);
  session.cancelAdvance();
  assert.equal(session.advance(), true);
  assert.equal(session.revealClue(), true);
  assert.equal(session.submit(null, { giveUp: true }), 'resolved');
  assert.equal(session.state.game.finished, true);
  assert.equal(progress.getSummary().attempts, 2);
  assert.equal(progress.getRecentRounds().length, 1);
  assert.equal(f.mysteryRecords.getBest('Europa'), 1);
  assert.equal(f.mistakes.entries[0].topic, 'mystery');
  assert.equal(session.submit(null, { giveUp: true }), false);
});

test('correction and practice answers share persistence but never earn records', () => {
  const f = fixture(), { session, catalog } = f;
  session.configure({ mode: 'quiz', count: 5 }); session.start();
  const target = currentQuestion(session.state.game);
  session.submit(catalog.pool('quiz').find(c => c.code !== target.code).code);
  session.configure({ mode: 'correction' });
  assert.equal(session.start(), true);
  assert.equal(f.respond(), true);
  assert.equal(session.state.game.correction.streak, 1);
  session.advance();
  session.start(); f.respond();
  assert.equal(session.state.game.clearedCount, 1);
  session.advance();
  assert.equal(f.highscores.hasRecords, false);
  assert.equal(f.mistakes.count, 0);
  assert.equal(f.mistakes.reviewCount, 1);
  const practiceGame = createCorrectionGame({ catalog, references: [{ topic: 'mystery', code: target.code }] });
  session.start({ practiceGame });
  assert.equal(f.respond(), 'resolved');
  assert.equal(f.timeouts.size, 0);
  session.advance();
  assert.equal(f.mysteryRecords.hasRecords, false);
});
