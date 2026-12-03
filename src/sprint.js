import { createMixedGame, shuffle } from './game.js';

export const SPRINT_DURATION = 90_000;

// Every target is used once per cycle; interleave topics for short runs too.
export function createSprint(countries, rivers, mountains, extraPools, random = Math.random, clock = Date.now) {
  const options = countries?.catalog ? countries : null;
  if (options) {
    random = options.random ?? random;
    clock = options.clock ?? clock;
  }
  const total = options ? options.catalog.pool('sprint', options.region ?? 'Welt').length
    : countries.length + rivers.length + mountains.length + Object.values(extraPools).flat().length;
  function batch() {
    const mixed = options ? createMixedGame({ ...options, count: total, random, mode: 'sprint' })
      : createMixedGame(countries, rivers, total, random, mountains, extraPools);
    const pools = new Map();
    for (const q of mixed.questions) {
      if (!pools.has(q.topic)) pools.set(q.topic, []);
      pools.get(q.topic).push(q);
    }
    const questions = [];
    while ([...pools.values()].some(p => p.length)) {
      for (const topic of shuffle([...pools.keys()], random)) {
        const q = pools.get(topic).pop();
        if (q) questions.push(q);
      }
    }
    return questions;
  }
  const game = { mode: 'sprint', questions: batch(), index: 0, answers: [], practice: false,
    finished: false, phase: 'countdown', countdownEnds: clock() + 3000, deadline: null,
    points: 0, streak: 0, longestStreak: 0, feedbackEnds: null };
  game.tick = () => {
    const now = clock();
    if (game.finished) return;
    if (game.phase === 'countdown' && now >= game.countdownEnds) {
      game.deadline = game.countdownEnds + SPRINT_DURATION;
      game.phase = 'playing';
    }
    if (game.deadline !== null && now >= game.deadline) {
      game.finished = true;
      game.phase = 'finished';
    } else if (game.phase === 'feedback' && now >= game.feedbackEnds) {
      game.index++;
      if (game.index === game.questions.length) game.questions.push(...batch());
      game.phase = 'playing';
    }
  };
  game.remaining = () => Math.max(0, Math.ceil(((game.phase === 'countdown' ? game.countdownEnds : game.deadline) - clock()) / 1000));
  game.canAnswer = () => {
    // Input must never advance to a question that has not been rendered yet.
    if (game.deadline !== null && clock() >= game.deadline) {
      game.finished = true;
      game.phase = 'finished';
    }
    return game.phase === 'playing';
  };
  game.onAnswer = response => {
    if (response.correct) {
      game.points += 100 + Math.min(game.streak, 4) * 25;
      game.streak++;
      game.longestStreak = Math.max(game.longestStreak, game.streak);
    } else {
      game.points = Math.max(0, game.points - 50);
      game.streak = 0;
    }
    game.phase = 'feedback';
    game.feedbackEnds = clock() + (response.correct ? 600 : 1200);
  };
  return game;
}

export function createSprintRecords(storageProvider = () => globalThis.localStorage) {
  const key = 'worldQuizSprintRecords';
  const regions = ['Welt', 'Afrika', 'Asien', 'Europa', 'Nordamerika', 'Südamerika', 'Ozeanien'];
  let storage, persistent = true, records = {};
  const completed = new WeakMap();
  try {
    storage = storageProvider();
    let saved;
    try { saved = JSON.parse(storage.getItem(key)); } catch { /* Ignore invalid JSON. */ }
    if ([1, 2].includes(saved?.version) && saved.ruleset === '90s-v1') {
      for (const region of regions) {
        const value = saved.records?.[region];
        if (saved.version === 1 && Number.isSafeInteger(value) && value >= 0) {
          records[region] = { points: value, correct: null, wrong: null };
        } else if (saved.version === 2 && value && Number.isSafeInteger(value.points) && value.points >= 0
          && ((value.correct === null && value.wrong === null)
            || [value.correct, value.wrong].every(n => Number.isSafeInteger(n) && n >= 0))) {
          records[region] = { points: value.points, correct: value.correct, wrong: value.wrong };
        }
      }
    }
  } catch { persistent = false; }
  function save(next, resetting = false) {
    if (persistent) {
      try { storage.setItem(key, JSON.stringify({ version: 2, ruleset: '90s-v1', records: next })); }
      catch { if (resetting) return false; persistent = false; }
    }
    records = next;
    return true;
  }
  return {
    get persistent() { return persistent; },
    get hasRecords() { return Object.keys(records).length > 0; },
    getBest(region) { return records[region]?.points ?? null; },
    getRecord(region) { return records[region] ? { ...records[region] } : null; },
    reset(region) { const next = { ...records }; delete next[region]; return save(next, true); },
    resetAll(resetOtherRecords = () => true) {
      const previous = records;
      if (!save({}, true)) return false;
      if (resetOtherRecords()) return true;
      save(previous, true);
      records = previous;
      return false;
    },
    record(game) {
      if (!game?.finished || game.mode !== 'sprint' || game.practice || !regions.includes(game.region)
        || !Number.isSafeInteger(game.points) || game.points < 0
        || !Array.isArray(game.answers) || game.answers.some(a => typeof a?.correct !== 'boolean')) return null;
      if (completed.has(game)) return completed.get(game);
      const previous = records[game.region];
      const improved = previous === undefined || game.points > previous.points;
      const correct = game.answers.filter(a => a.correct).length;
      const record = improved || (game.points === previous?.points && previous.correct === null)
        ? { points: game.points, correct, wrong: game.answers.length - correct } : previous;
      const result = { best: record.points, record: { ...record }, improved };
      save({ ...records, [game.region]: record });
      completed.set(game, result);
      return result;
    },
  };
}

export function sprintRecordLabel(record) {
  return `${record.points} Punkte${record.correct === null ? ' · Antwortzahlen nicht gespeichert' : ` · ${record.correct} richtig · ${record.wrong} falsch`}`;
}
