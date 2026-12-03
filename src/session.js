import { createGame, createMixedGame, createCorrectionGame, questionTopic, answer, answerPopulation, nextQuestion } from './game.js';
import { createSprint } from './sprint.js';
import { createMystery, mysteryState, guessMystery, revealMysteryClue, MYSTERY_REVEAL_MS } from './mystery.js';

/** Owns round transitions and effects. Views receive notifications and never run game rules. */
export function createSession({ catalog, progress, mistakes, highscores, sprintRecords, mysteryRecords,
  random = Math.random, clock = () => Date.now(), scheduler = globalThis, onChange = () => {} }) {
  let mode = 'learn', region = 'Welt', count = 10, game = null, roundRecord = null;
  let advanceTimer = null, sprintTimer = null, generation = 0, sprintGeneration = 0;
  const completed = new WeakSet();
  const state = () => ({ mode, region, count, game, roundRecord });
  const emit = (type, details = {}) => onChange({ type, state: state(), ...details });
  function cancelAdvance() {
    generation++;
    if (advanceTimer !== null) scheduler.clearTimeout(advanceTimer);
    advanceTimer = null;
  }
  function stopSprint() {
    sprintGeneration++;
    if (sprintTimer !== null) scheduler.clearInterval(sprintTimer);
    sprintTimer = null;
  }
  function abort() {
    cancelAdvance(); stopSprint(); game = null; roundRecord = null;
    emit('aborted');
  }
  function complete() {
    if (!game?.finished || completed.has(game)) return;
    completed.add(game);
    cancelAdvance(); stopSprint();
    roundRecord = game.mode === 'sprint' ? sprintRecords.record(game)
      : game.mode === 'mystery' && !game.practice ? mysteryRecords.record(game)
        : highscores.recordCompletedRound(game);
    progress.recordCompletedRound(game);
  }
  function advance() {
    if (!game || game.mode === 'sprint') return false;
    cancelAdvance();
    const advanced = game.mode === 'mystery' && !game.practice ? game.nextCountry() : nextQuestion(game);
    if (!advanced) return false;
    if (questionTopic(game) === 'mystery') mysteryState(game);
    complete(); emit('advanced'); return true;
  }
  function scheduleAdvance(delay) {
    cancelAdvance();
    const expectedGame = game, index = game.index, token = generation;
    advanceTimer = scheduler.setTimeout(() => {
      if (token !== generation || game !== expectedGame || game.index !== index) return;
      advance();
    }, delay);
  }
  function tick() {
    if (game?.mode !== 'sprint' || completed.has(game)) return;
    const phase = game.phase, index = game.index;
    game.tick(); complete();
    emit('tick', { changed: phase !== game.phase || index !== game.index });
  }
  function start({ practiceGame = null } = {}) {
    if (mode === 'learn') return false;
    const references = mode === 'correction' && !practiceGame ? mistakes.selectQuestions(random) : null;
    if (references && !references.length) return false;
    cancelAdvance(); stopSprint();
    const effectiveRegion = catalog.effectiveRegion(mode, region);
    game = practiceGame ?? (mode === 'mystery' ? createMystery(catalog.pool(mode, effectiveRegion), random)
      : mode === 'sprint' ? createSprint({ catalog, region: effectiveRegion, random, clock })
        : mode === 'correction' ? createCorrectionGame({ catalog, references, random })
          : mode === 'mixed' ? createMixedGame({ catalog, region: effectiveRegion, count, random })
            : createGame(catalog.pool(mode, effectiveRegion), count, random, false, mode));
    game.mode = mode; game.region = effectiveRegion; roundRecord = null;
    if (questionTopic(game) === 'mystery') mysteryState(game);
    emit('started');
    if (mode === 'sprint') {
      const expectedGame = game, token = sprintGeneration;
      sprintTimer = scheduler.setInterval(() => { if (game === expectedGame && token === sprintGeneration) tick(); }, 50);
      tick();
    }
    return true;
  }
  function submit(value, { autoNext = false, giveUp = false } = {}) {
    if (!game || game.finished) return false;
    const topic = questionTopic(game);
    const result = topic === 'mystery' ? guessMystery(game, value, catalog.codes(topic), giveUp)
      : topic === 'population' ? answerPopulation(game, value)
        : answer(game, value, catalog);
    if (!result) { if (game.mode === 'sprint') tick(); return false; }
    if (result === 'clue') { emit('clue'); return result; }
    progress.recordAnswer(game);
    const correction = mistakes.recordAnswer(game);
    game.correction = correction;
    if (game.mode === 'correction') {
      if (correction?.cleared) game.clearedCount++;
      if (['reviewed', 'graduated'].includes(correction?.transition)) game.reviewedCount++;
      if (correction?.transition === 'graduated') game.graduatedCount++;
    }
    if (game.mode === 'mystery' && !game.practice && game.phase === 'failed') game.finished = true;
    complete();
    if (!game.finished) {
      if (game.mode === 'mystery' && !game.practice) scheduleAdvance(MYSTERY_REVEAL_MS);
      else if (game.mode !== 'sprint' && topic !== 'mystery' && game.answers[game.index].correct && autoNext) scheduleAdvance(1600);
    }
    emit('answered');
    return result;
  }
  return {
    get state() { return state(); },
    configure(settings) {
      abort();
      mode = settings.mode ?? mode; region = settings.region ?? region; count = settings.count ?? count;
      emit('configured');
    },
    start, submit, advance, tick, abort, cancelAdvance,
    revealClue() {
      if (!revealMysteryClue(game)) return false;
      emit('clue'); return true;
    },
    clearRecord() { roundRecord = null; emit('record-cleared'); },
    dispose() { cancelAdvance(); stopSprint(); },
  };
}
