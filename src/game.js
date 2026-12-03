import { TOPICS } from './topics.js';

export const CONTINENTS = ['Afrika', 'Asien', 'Europa', 'Nordamerika', 'Südamerika', 'Ozeanien'];

export function eligibleCountries(countries, continent = 'Welt') {
  return continent === 'Welt' ? [...countries] : countries.filter(c => c.continent === continent);
}

export function allowedCounts(total) {
  return [...new Set([5, 10, 15, 20].filter(n => n < total).concat(total))];
}

export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function roundedPopulation(population) {
  if (!Number.isFinite(population) || population <= 0) throw new RangeError('Ungültige Einwohnerzahl');
  return Math.max(1, Number(population.toPrecision(2)));
}

export function populationOptions(population, random = Math.random) {
  const rank = Math.floor(random() * 4);
  const options = Array.from({ length: 4 }, (_, index) =>
    roundedPopulation(population * 2 ** (index - rank)));
  return shuffle(options, random);
}

function populationQuestion(country, random) {
  return { ...country, populationOptions: populationOptions(country.population, random) };
}

export function createGame(countries, count, random = Math.random, practice = false, mode) {
  if (!Number.isInteger(count) || count < 1 || count > countries.length) throw new RangeError('Ungültige Fragenanzahl');
  if (new Set(countries.map(c => c.code)).size !== countries.length) throw new Error('Doppelte Länder');
  const questions = shuffle(countries, random).slice(0, count)
    .map(c => mode === 'population' || (mode === 'mixed' && c.topic === 'population') ? populationQuestion(c, random) : c);
  return { questions, index: 0, answers: [], practice, finished: false, ...(mode ? { mode } : {}) };
}

export function createMixedGame(countries, rivers, count, random = Math.random, mountains = [], extraPools = {}) {
  let featurePools, countryTopics;
  if (countries?.catalog) {
    const { catalog, region = 'Welt', mode = 'mixed', count: requestedCount, random: rng = Math.random } = countries;
    countryTopics = catalog.topics.filter(t => t.kind === 'country' && t[mode]).map(t => t.id);
    countries = countryTopics.length ? catalog.pool(countryTopics[0], region) : [];
    featurePools = catalog.featurePools(region, mode);
    count = requestedCount; random = rng;
  } else {
    featurePools = { river: rivers, mountain: mountains, ...extraPools };
    countryTopics = Object.values(TOPICS).filter(t => t.kind === 'country' && t.mixed).map(t => t.id);
  }
  const features = Object.values(featurePools).flat();
  const total = countries.length + features.length;
  if (!Number.isInteger(count) || count < 1 || count > total) throw new RangeError('Ungültige Fragenanzahl');
  if (new Set([...countries, ...features].map(q => q.code)).size !== total) throw new Error('Doppelte Ziele');
  const topics = [...countryTopics, ...Object.keys(featurePools)];
  const quotas = Object.fromEntries(topics.map(topic => [topic, 0]));
  let countryCount = 0;
  // Country topics share one pool: allocating a slot consumes a distinct country.
  // Shuffled passes balance topics and randomize any remainder.
  for (let remaining = count; remaining > 0;) {
    for (const topic of shuffle(topics, random)) {
      if (!remaining) break;
      if (featurePools[topic] ? quotas[topic] >= featurePools[topic].length : countryCount >= countries.length) continue;
      quotas[topic]++;
      if (!featurePools[topic]) countryCount++;
      remaining--;
    }
  }
  const available = shuffle(countries, random);
  let index = 0;
  const questions = countryTopics.flatMap(topic =>
    Array.from({ length: quotas[topic] }, () => ({ ...available[index++], topic })));
  for (const [topic, pool] of Object.entries(featurePools)) {
    questions.push(...shuffle(pool, random).slice(0, quotas[topic]).map(target => ({ ...target, topic })));
  }
  return createGame(questions, count, random, false, 'mixed');
}

export function currentQuestion(game) {
  return game && !game.finished ? game.questions[game.index] : null;
}

export function questionTopic(game, question = currentQuestion(game)) {
  return ['correction', 'mixed', 'sprint'].includes(game?.mode) ? question?.topic : game?.mode;
}

export function createCorrectionGame(countries, references, random = Math.random, rivers = [], mountains = [], extraPools = {}) {
  let catalog;
  if (countries?.catalog) {
    ({ catalog, references, random = Math.random } = countries);
  }
  const pools = { ...Object.fromEntries(Object.values(TOPICS).filter(t => t.kind === 'country').map(t => [t.id, countries])),
    river: rivers, mountain: mountains, ...extraPools };
  const lookup = (topic, code) => catalog ? catalog.get(topic, code) : pools[topic]?.find(q => q.code === code);
  if (!references.length || references.length > 10
    || new Set(references.map(q => `${q.topic}:${q.code}`)).size !== references.length
    || references.some(q => !lookup(q.topic, q.code))) throw new RangeError('Ungültige Fehlerauswahl');
  return {
    questions: shuffle(references.map(q => {
      const country = { ...lookup(q.topic, q.code), topic: q.topic };
      return q.topic === 'population' ? populationQuestion(country, random) : country;
    }), random),
    index: 0, answers: [], practice: true, finished: false, mode: 'correction', region: 'Welt', clearedCount: 0, reviewedCount: 0, graduatedCount: 0,
  };
}

export function answer(game, code, validCodes) {
  if (!game || game.finished || (game.canAnswer && !game.canAnswer()) || ['population', 'mystery'].includes(questionTopic(game))
    || game.answers.length > game.index) return false;
  const topic = questionTopic(game);
  if (typeof validCodes.valid === 'function') {
    if (!validCodes.valid(topic, code)) return false;
  } else {
    // Compatibility for callers supplying the original selection Set.
    if (!validCodes.has(code)) return false;
    const kind = Object.values(TOPICS).find(t => t.kind !== 'country' && code.startsWith(`${t.kind}-`))?.kind ?? 'country';
    if (kind !== (TOPICS[topic]?.kind ?? 'country')) return false;
  }
  const target = currentQuestion(game);
  game.answers.push({ target: target.code, selected: code, correct: code === target.code,
    ...(['correction', 'mixed', 'sprint'].includes(game.mode) ? { topic: target.topic } : {}) });
  game.onAnswer?.(game.answers.at(-1));
  return true;
}

export function answerPopulation(game, selectedPopulation) {
  if (!game || game.finished || (game.canAnswer && !game.canAnswer()) || questionTopic(game) !== 'population'
    || game.answers.length > game.index) return false;
  const target = currentQuestion(game);
  if (!target.populationOptions.includes(selectedPopulation)) return false;
  game.answers.push({ target: target.code, selectedPopulation,
    correct: selectedPopulation === roundedPopulation(target.population),
    ...(['correction', 'mixed', 'sprint'].includes(game.mode) ? { topic: target.topic } : {}) });
  game.onAnswer?.(game.answers.at(-1));
  return true;
}

export function nextQuestion(game) {
  if (!game || game.finished || game.answers.length <= game.index) return false;
  if (game.index === game.questions.length - 1) game.finished = true;
  else game.index++;
  return true;
}

export function score(game) { return game.answers.filter(a => a.correct).length; }
export function mistakes(game) { return game.answers.filter(a => !a.correct); }
export function retryGame(game, random = Math.random) {
  if (game.mode === 'correction') return null;
  const codes = new Set(mistakes(game).map(a => a.target));
  if (!game.finished || !codes.size) return null;
  const questions = game.questions.filter(c => codes.has(c.code));
  return createGame(questions, questions.length, random, true, game.mode);
}
