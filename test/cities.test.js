import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CONTINENTS, createGame, createMixedGame, createCorrectionGame, currentQuestion,
  questionTopic, answer, answerPopulation, nextQuestion, retryGame } from '../src/game.js';
import { createMistakes } from '../src/mistakes.js';
import { createProgress } from '../src/progress.js';
import { createHighscores } from '../src/highscores.js';
import { nearestCity } from '../src/cities.js';

const read = async path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const cities = JSON.parse(await read('assets/data/cities.json'));
const countries = JSON.parse(await read('assets/data/countries.json'));
const rivers = JSON.parse(await read('assets/data/rivers.json'));
const mountains = JSON.parse(await read('assets/data/mountains.json'));
const marine = JSON.parse(await read('assets/data/marine.json'));
const lake = JSON.parse(await read('assets/data/lake.json'));
const extra = { marine, lake, city: cities };
const codes = new Set([...countries, ...rivers, ...mountains, ...marine, ...lake, ...cities].map(q => q.code));
const storage = () => {
  const values = new Map();
  return { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
};

test('all cities have small JPEG photos with Commons authors, licenses and source credits', async () => {
  const metadata = JSON.parse(await read('assets/cities/metadata.json'));
  const credits = await read('assets/cities/ATTRIBUTION.md');
  assert.deepEqual(metadata.map(p => p.code).sort(), cities.map(c => c.code).sort());
  for (const city of cities) {
    const photo = metadata.find(p => p.code === city.code);
    assert.equal(photo.name, city.name);
    assert.equal(photo.path, `assets/cities/${city.code}.jpg`);
    const bytes = await readFile(new URL(`../${photo.path}`, import.meta.url));
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
    assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9);
    assert.ok(bytes.length < 250000, 'Only thumbnail-sized images are bundled');
    assert.ok(photo.artist && photo.file && photo.license);
    assert.match(photo.page_url, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.match(photo.image_url, /^https:\/\/(?:thumb|upload)\.wikimedia\.org\//);
    if (photo.license !== 'Public domain') assert.match(photo.license_url, /^https?:\/\//);
    for (const text of [city.name, photo.artist, photo.license, photo.page_url]) assert.ok(credits.includes(text), text);
  }
});
function finish(game, stores = [], correct = true) {
  while (!game.finished) {
    const q = currentQuestion(game);
    const selected = correct ? q.code : cities.find(c => c.code !== q.code).code;
    assert.equal(questionTopic(game) === 'population' ? answerPopulation(game, Number(q.population.toPrecision(2)))
      : answer(game, selected, codes), true);
    for (const store of stores) store.recordAnswer(game);
    nextQuestion(game);
  }
  return game;
}

test('48 cities match sourced coordinates, country profiles and accessible projected markers', async () => {
  const catalog = JSON.parse(await read('assets/data/cities-catalog.json'));
  const source = JSON.parse(await read('assets/data/cities-source.geojson'));
  const svg = await read('src/world.svg');
  assert.equal(cities.length, 48);
  assert.equal(new Set(cities.map(c => c.code)).size, 48);
  assert.deepEqual(CONTINENTS.map(region => cities.filter(c => c.continent === region).length), [8, 8, 8, 8, 8, 8]);
  assert.deepEqual([...svg.matchAll(/data-city="([^"]+)"/g)].map(m => m[1]), cities.map(c => c.code));
  assert.ok(svg.includes('id="citiesLayer" hidden="hidden"'));
  for (const [i, city] of cities.entries()) {
    const { anchor, ...original } = city;
    assert.deepEqual(original, catalog[i]);
    assert.match(city.code, /^city-[a-z0-9-]+$/);
    const feature = source.features.find(f => f.properties.NE_ID === city.sourceId);
    assert.deepEqual(city.coordinates, feature.geometry.coordinates);
    assert.equal(city.countryCode, feature.properties.ISO_A2.toLowerCase());
    assert.ok(countries.some(c => c.code === city.countryCode));
    assert.ok(anchor.every(Number.isFinite) && anchor[0] >= 0 && anchor[0] <= 1200 && anchor[1] >= 0 && anchor[1] <= 590);
    const marker = svg.match(new RegExp(`data-city="${city.code}"[^>]*data-anchor-x="([^"]+)" data-anchor-y="([^"]+)"`));
    assert.deepEqual(marker.slice(1).map(Number), anchor);
    assert.match(city.wikipediaUrl, /^https:\/\/de\.wikipedia\.org\/wiki\//);
  }
});

test('city scoring rejects other layers, counts only the first answer and retries a single mistake', () => {
  const game = createGame(cities, 1, () => .5, false, 'city');
  for (const pool of [countries, rivers, mountains, marine, lake]) assert.equal(answer(game, pool[0].code, codes), false);
  assert.equal(answer(game, 'city-unknown', codes), false);
  assert.equal(nextQuestion(game), false);
  finish(game, [], false);
  const retry = retryGame(game);
  assert.equal(retry.practice, true);
  assert.equal(retry.questions[0].code, game.questions[0].code);
  finish(retry);
  assert.equal(answer(retry, cities[0].code, codes), false);
  assert.equal(retryGame(retry), null);
  assert.equal(answer(createGame(countries, 1, () => .5, false, 'quiz'), cities[0].code, codes), false);
});

test('city mistakes persist through correction and scheduled review, with regional progress', () => {
  const db = storage();
  let now = 1000;
  const errors = () => createMistakes(countries, () => db, rivers, mountains, () => now, extra);
  let mistakes = errors();
  const progress = createProgress(countries, () => db, rivers, mountains, () => now, extra);
  const game = finish(createGame([cities[0]], 1, () => .5, false, 'city'), [mistakes, progress], false);
  assert.equal(progress.recordCompletedRound(Object.assign(game, { region: 'Afrika' })), true);
  mistakes = errors();
  assert.equal(mistakes.count, 1);
  for (let i = 0; i < 2; i++) {
    const practice = createCorrectionGame(countries, mistakes.selectQuestions(), () => .5, rivers, mountains, extra);
    assert.equal(questionTopic(practice), 'city');
    finish(practice, [mistakes, progress]);
  }
  assert.equal(mistakes.count, 0);
  assert.equal(mistakes.reviewCount, 1);
  now += 86400000;
  mistakes = errors();
  assert.equal(mistakes.dueCount, 1);
  finish(createCorrectionGame(countries, mistakes.selectQuestions(), () => .5, rivers, mountains, extra), [mistakes, progress]);
  assert.equal(mistakes.entries[0].stage, 1);
  const summary = progress.getSummary({ topic: 'city', region: 'Afrika' });
  assert.equal(summary.attempts, 4);
  assert.equal(summary.correct, 3);
  assert.equal(summary.covered, 1);
  assert.equal(summary.available, 8);
  assert.equal(progress.getRecentRounds({ topic: 'city' }).length, 1);
  assert.throws(() => createCorrectionGame(countries, [{ topic: 'city', code: countries[0].code }], Math.random, rivers, mountains, extra), RangeError);
});

test('mixed rounds balance nine topics and include every city once in an all-target round', () => {
  const balanced = createMixedGame(countries, rivers, 18, () => .4, mountains, extra);
  const topics = ['quiz', 'capitals', 'flags', 'population', 'river', 'mountain', 'marine', 'lake', 'city'];
  for (const topic of topics) assert.equal(balanced.questions.filter(q => q.topic === topic).length, 2);
  assert.equal(new Set(balanced.questions.map(q => q.code)).size, 18);
  finish(balanced);
  const all = createMixedGame(countries, rivers, codes.size, () => .4, mountains, extra);
  assert.equal(all.questions.filter(q => q.topic === 'city').length, 48);
  assert.equal(new Set(all.questions.map(q => q.code)).size, codes.size);
  const only = createMixedGame([], [], cities.length, () => .5, [], { city: cities });
  assert.ok(only.questions.every(q => q.topic === 'city'));
});

test('city records persist by region, exclude practice and preserve previous mixed all-target records', () => {
  const db = storage();
  const oldTotal = codes.size - cities.length;
  db.setItem('worldQuizHighscores', JSON.stringify({ version: 1, records: { [`mixed:Welt:${oldTotal}`]: 100, 'quiz:Welt:10': 8 } }));
  const records = createHighscores(countries, () => db, rivers, mountains, extra);
  const game = Object.assign(finish(createGame(cities.filter(c => c.continent === 'Europa'), 5, () => .5, false, 'city')), { region: 'Europa' });
  assert.equal(records.recordCompletedRound(game).best, 5);
  assert.equal(records.recordCompletedRound({ ...game, practice: true }), null);
  const reloaded = createHighscores(countries, () => db, rivers, mountains, extra);
  assert.equal(reloaded.getBest('city', 'Europa', 5), 5);
  assert.equal(reloaded.getBest('city', 'Afrika', 5), null);
  assert.equal(reloaded.getBest('mixed', 'Welt', oldTotal), 100);
  assert.equal(reloaded.getBest('quiz', 'Welt', 10), 8);
  assert.equal(reloaded.resetRecord('city', 'Europa', 5), true);
});

test('nearest city respects screen transforms, deterministic ties and missing matrices', t => {
  const previous = globalThis.DOMPoint;
  globalThis.DOMPoint = class {
    constructor(x, y) { this.x = x; this.y = y; }
    matrixTransform(m) { return { x: this.x * m.scale + m.x, y: this.y * m.scale + m.y }; }
  };
  t.after(() => { if (previous === undefined) delete globalThis.DOMPoint; else globalThis.DOMPoint = previous; });
  const nodes = [0, 10].map(x => ({ dataset: { anchorX: String(x), anchorY: '0' } }));
  const map = { getScreenCTM: () => ({ scale: 3, x: 100, y: 50 }), querySelectorAll: () => nodes };
  assert.equal(nearestCity(map, 128, 51, nodes[0]), nodes[1]);
  assert.equal(nearestCity(map, 115, 50, nodes[1]), nodes[1]);
  assert.equal(nearestCity({ ...map, getScreenCTM: () => null }, 128, 51, nodes[0]), nodes[0]);
});
