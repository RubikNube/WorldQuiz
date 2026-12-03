import { shuffle, currentQuestion, questionTopic, CONTINENTS } from './game.js';

export const MYSTERY_REVEAL_MS = 1200;

export function mysteryState(game) {
  if (!game || game.finished || questionTopic(game) !== 'mystery') return null;
  if (game.mystery?.index !== game.index) game.mystery = { index: game.index, clues: 1, guesses: [] };
  return game.mystery;
}

export function createMystery(countries, random = Math.random) {
  if (!countries.length || new Set(countries.map(c => c.code)).size !== countries.length) throw new RangeError('Ungültiger Länderpool');
  let pool = shuffle(countries, random);
  const game = { mode: 'mystery', questions: [pool.shift()], index: 0, answers: [], practice: false,
    finished: false, phase: 'playing', streak: 0, points: 0 };
  game.nextCountry = () => {
    if (game.finished || game.phase !== 'feedback') return false;
    if (!pool.length) {
      pool = shuffle(countries, random);
      if (pool.length > 1 && pool[0].code === currentQuestion(game).code) [pool[0], pool[1]] = [pool[1], pool[0]];
    }
    game.questions.push(pool.shift());
    game.index++;
    game.phase = 'playing';
    return true;
  };
  return game;
}

export function revealMysteryClue(game) {
  const state = mysteryState(game);
  if (!state || game.answers[game.index] || state.clues === 5) return false;
  state.clues++;
  return true;
}

export function guessMystery(game, code, validCodes, giveUp = false) {
  const state = mysteryState(game);
  if (!state || game.answers[game.index] || (!giveUp && (!validCodes.has(code) || state.guesses.includes(code)))) return false;
  const target = currentQuestion(game);
  if (!giveUp) state.guesses.push(code);
  const correct = !giveUp && code === target.code;
  if (!correct && !giveUp && state.clues < 5) { state.clues++; return 'clue'; }
  const points = correct ? 6 - state.clues : 0;
  game.answers.push({ target: target.code, selected: giveUp ? null : code, correct, topic: 'mystery',
    guesses: [...state.guesses], clues: state.clues, points, gaveUp: giveUp });
  if (game.mode === 'mystery' && !game.practice) {
    game.points += points;
    if (correct) game.streak++;
    game.phase = correct ? 'feedback' : 'failed';
  }
  return 'resolved';
}

export function createMysteryRecords(storageProvider = () => globalThis.localStorage) {
  const key = 'worldQuizMysteryRecords', regions = ['Welt', ...CONTINENTS];
  let storage, records = {}, persistent = true;
  const completed = new WeakMap();
  try {
    storage = storageProvider();
    let saved;
    try { saved = JSON.parse(storage.getItem(key)); } catch { /* Ignore malformed data. */ }
    if (saved?.version === 1 && saved.ruleset === 'mystery-streak-v1') {
      for (const region of regions) if (Number.isSafeInteger(saved.records?.[region]) && saved.records[region] >= 0) records[region] = saved.records[region];
    }
  } catch { persistent = false; }
  function save(next, resetting = false) {
    if (persistent) {
      try { storage.setItem(key, JSON.stringify({ version: 1, ruleset: 'mystery-streak-v1', records: next })); }
      catch { if (resetting) return false; persistent = false; }
    }
    records = next;
    return true;
  }
  return {
    get persistent() { return persistent; },
    get hasRecords() { return Object.keys(records).length > 0; },
    getBest(region) { return records[region] ?? null; },
    reset(region) { const next = { ...records }; delete next[region]; return save(next, true); },
    resetAll(resetOthers = () => true) {
      const previous = records;
      if (!save({}, true)) return false;
      if (resetOthers()) return true;
      save(previous, true); records = previous; return false;
    },
    record(game) {
      if (!game?.finished || game.mode !== 'mystery' || game.practice || game.phase !== 'failed'
        || !regions.includes(game.region) || !Number.isSafeInteger(game.streak) || game.streak < 0
        || game.answers.length !== game.streak + 1 || game.answers.at(-1)?.correct !== false
        || game.answers.slice(0, -1).some(a => a.correct !== true)) return null;
      if (completed.has(game)) return completed.get(game);
      const previous = records[game.region];
      const kind = previous === undefined ? 'first' : game.streak > previous ? 'improved' : game.streak === previous ? 'tied' : 'lower';
      const best = Math.max(previous ?? 0, game.streak);
      const result = { kind, best };
      save({ ...records, [game.region]: best }); completed.set(game, result); return result;
    },
  };
}
