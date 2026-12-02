import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CONTINENTS, eligibleCountries, allowedCounts, createGame, createMixedGame, createCorrectionGame, answer, answerPopulation, roundedPopulation, questionTopic, currentQuestion, nextQuestion, retryGame } from '../src/game.js';
import { createMistakes } from '../src/mistakes.js';
import { createProgress } from '../src/progress.js';
import { createHighscores } from '../src/highscores.js';
import { nearestLake } from '../src/water.js';
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const countries = JSON.parse(await read('assets/data/countries.json'));
const rivers = JSON.parse(await read('assets/data/rivers.json'));
const mountains = JSON.parse(await read('assets/data/mountains.json'));
const cities = JSON.parse(await read('assets/data/cities.json'));
const marine = JSON.parse(await read('assets/data/marine.json'));
const lake = JSON.parse(await read('assets/data/lake.json'));
const waterPools = { marine, lake };
const svg = await read('src/world.svg');
const storage = () => { const values = new Map(); return { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) }; };
function submit(game, correct = true) {
  const q = currentQuestion(game), topic = questionTopic(game);
  if (topic === 'population') return answerPopulation(game, roundedPopulation(q.population));
  const pool = { river: rivers, mountain: mountains, city: cities, ...waterPools }[topic] ?? countries;
  return answer(game, correct ? q.code : pool.find(t => t.code !== q.code).code, new Set(pool.map(q => q.code)));
}
function finish(game) { while (!game.finished) { submit(game); nextQuestion(game); } return game; }

test('110 marine and 30 lake targets have sourced geometry, one focus stop and valid profiles', async () => {
  assert.equal(marine.length, 110); assert.equal(lake.length, 30);
  const codes = [...countries, ...rivers, ...mountains, ...marine, ...lake].map(q => q.code);
  assert.equal(new Set(codes).size, codes.length);
  assert.equal(marine.filter(q => q.kind === 'ocean').length, 5);
  assert.equal(marine.filter(q => q.kind === 'strait').length, 14);
  for (const [topic, pool] of Object.entries(waterPools)) {
    const snapshot = JSON.parse(await read(`assets/data/${topic}-source.geojson`));
    const sourceIds = new Set(snapshot.features.map(f => f.properties.ne_id));
    assert.equal([...svg.matchAll(new RegExp(`data-${topic}="`, 'g'))].length, pool.length);
    for (const q of pool) {
      assert.ok(q.sourceFeatureIds.length && [...q.sourceFeatureIds, ...(q.coverageFeatureIds ?? [])].every(id => sourceIds.has(id)), q.code);
      assert.ok(q.name && q.fact && q.sourceUrls.length && q.wikipediaUrl.startsWith('https://de.wikipedia.org/wiki/'));
      assert.ok(q.anchor.every(Number.isFinite) && q.coordinates.every(Number.isFinite));
      assert.ok(q.bounds.width > 0 && q.bounds.height > 0);
      assert.ok(q.anchor[0] >= q.bounds.x && q.anchor[0] <= q.bounds.x + q.bounds.width);
      assert.ok(q.anchor[1] >= q.bounds.y && q.anchor[1] <= q.bounds.y + q.bounds.height);
      assert.equal(topic === 'lake' ? CONTINENTS.includes(q.continent) : q.continent === undefined, true);
    }
  }
  for (const region of CONTINENTS) {
    const pool = eligibleCountries(lake, region);
    assert.ok(pool.length > 0);
    assert.equal(eligibleCountries(marine, region).length, 0);
    assert.equal(allowedCounts(pool.length).at(-1), pool.length);
  }
  for (const code of ['marine-pacific', 'marine-atlantic', 'lake-dead-sea', 'lake-te-anau', 'lake-eyre']) {
    assert.ok([...marine, ...lake].find(q => q.code === code).sourceFeatureIds.length >= 2);
  }
  assert.ok(svg.indexOf('id="marineLayer"') < svg.indexOf('class="country"'));
  assert.ok(svg.indexOf('id="lakeLayer"') > svg.lastIndexOf('data-country='));
});

test('water answers reject other layers, score once and preserve topic in retries', () => {
  for (const [topic, pool] of Object.entries(waterPools)) {
    const game = createGame(pool, 1, () => .5, false, topic);
    const allCodes = new Set([...countries, ...marine, ...lake].map(q => q.code));
    assert.equal(answer(game, countries[0].code, allCodes), false);
    assert.equal(answer(game, waterPools[topic === 'marine' ? 'lake' : 'marine'][0].code, allCodes), false);
    assert.equal(submit(game, false), true);
    assert.equal(submit(game), false);
    nextQuestion(game);
    const retry = retryGame(game);
    assert.equal(retry.mode, topic); assert.equal(retry.practice, true);
    assert.equal(submit(retry), true);
  }
});

test('mixed rounds balance eight topics worldwide and seven regionally without repeat targets', () => {
  const worldwide = createMixedGame(countries, rivers, 16, Math.random, mountains, waterPools);
  const counts = worldwide.questions.reduce((counts, q) => ({ ...counts, [q.topic]: (counts[q.topic] ?? 0) + 1 }), {});
  assert.equal(Object.keys(counts).length, 8);
  assert.deepEqual(Object.values(counts), Array(8).fill(2));
  const all = createMixedGame(countries, rivers, countries.length+rivers.length+mountains.length+marine.length+lake.length, Math.random, mountains, waterPools);
  assert.equal(new Set(all.questions.map(q => q.code)).size, all.questions.length);
  for (const region of CONTINENTS) {
    const filter = pool => eligibleCountries(pool, region);
    const g = createMixedGame(filter(countries), filter(rivers), 10, Math.random, filter(mountains), { marine: [], lake: filter(lake) });
    assert.ok(g.questions.every(q => q.topic !== 'marine' && q.continent === region));
    assert.equal(new Set(g.questions.map(q => q.topic)).size, 7);
    finish(g);
  }
});

test('water corrections and review schedules persist alongside existing entries', () => {
  const db = storage(), clock = () => 1000;
  const tracker = () => createMistakes(countries, () => db, rivers, mountains, clock, waterPools);
  db.setItem('worldQuizMistakes', JSON.stringify({ version: 2, entries: ['__proto__', 'toString'].map(topic => ({ topic, code: 'invalid', status: 'correction', streak: 0 })) }));
  assert.equal(tracker().persistent, true);
  let saved = tracker();
  for (const topic of ['quiz', 'marine', 'lake']) {
    const game = createGame(topic === 'quiz' ? countries : waterPools[topic], 1, () => .5, false, topic);
    submit(game, false); saved.recordAnswer(game);
  }
  assert.equal(tracker().count, 3);
  for (let pass = 0; pass < 2; pass++) {
    saved = tracker();
    const game = createCorrectionGame(countries, saved.selectQuestions(), Math.random, rivers, mountains, waterPools);
    while (!game.finished) { submit(game); saved.recordAnswer(game); nextQuestion(game); }
  }
  assert.equal(tracker().count, 0); assert.equal(tracker().reviewCount, 3);
  assert.throws(() => createCorrectionGame(countries, [{ topic: 'marine', code: lake[0].code }], Math.random, rivers, mountains, waterPools));
});

test('marine progress counts globally without adding continent coverage and reload preserves all topics', () => {
  const db = storage();
  const tracker = () => createProgress(countries, () => db, rivers, mountains, () => 1000, waterPools);
  const progress = tracker();
  for (const topic of ['quiz', 'marine', 'lake']) {
    const g = createGame(topic === 'quiz' ? countries : waterPools[topic], 1, () => .5, false, topic);
    g.region = 'Welt'; submit(g); assert.equal(progress.recordAnswer(g), true);
    nextQuestion(g); assert.equal(progress.recordCompletedRound(g), true);
  }
  assert.equal(tracker().getSummary().attempts, 3);
  assert.equal(tracker().getSummary({ topic: 'marine' }).attempts, 1);
  assert.equal(tracker().getSummary({ topic: 'marine' }).available, 110);
  assert.equal(CONTINENTS.reduce((n, region) => n + tracker().getSummary({ region }).attempts, 0), 2);
});

test('water records preserve historical mixed sizes and reject continental marine records', () => {
  const db = storage();
  const previous = createHighscores(countries, () => db, rivers, mountains);
  for (const count of [countries.length+rivers.length, countries.length+rivers.length+mountains.length]) {
    const g = finish(createMixedGame(countries, rivers, count, Math.random, mountains)); g.region = 'Welt';
    assert.ok(previous.recordCompletedRound(g));
  }
  const oldWaters = { marine: marine.slice(0,20), lake };
  const oldWaterRecords = createHighscores(countries, () => db, rivers, mountains, oldWaters);
  const oldAll = finish(createMixedGame(countries, rivers, 326, Math.random, mountains, oldWaters)); oldAll.region = 'Welt';
  assert.ok(oldWaterRecords.recordCompletedRound(oldAll));
  const previousWaters = { marine: marine.slice(0,99), lake };
  const previousWaterRecords = createHighscores(countries, () => db, rivers, mountains, previousWaters);
  const previousMarine = finish(createGame(previousWaters.marine, 99, Math.random, false, 'marine')); previousMarine.region = 'Welt';
  assert.ok(previousWaterRecords.recordCompletedRound(previousMarine));
  const previousMixed = finish(createMixedGame(countries, rivers, 405, Math.random, mountains, previousWaters)); previousMixed.region = 'Welt';
  assert.ok(previousWaterRecords.recordCompletedRound(previousMixed));
  const records = createHighscores(countries, () => db, rivers, mountains, waterPools);
  for (const [topic, pool] of Object.entries(waterPools)) {
    const g = finish(createGame(pool, pool.length, Math.random, false, topic)); g.region = 'Welt';
    assert.ok(records.recordCompletedRound(g));
    const invalid = { ...g, region: 'Europa' };
    if (topic === 'marine') assert.equal(records.recordCompletedRound(invalid), null);
  }
  const restored = createHighscores(countries, () => db, rivers, mountains, waterPools);
  assert.equal(restored.getBest('mixed', 'Welt', 236), 236);
  assert.equal(restored.getBest('mixed', 'Welt', 276), 276);
  assert.equal(restored.getBest('mixed', 'Welt', 326), 326);
  assert.equal(restored.getBest('mixed', 'Welt', 405), 405);
  assert.equal(restored.getBest('marine', 'Welt', 99), 99);
  assert.equal(restored.getBest('marine', 'Welt', 110), 110);
  assert.equal(restored.getBest('lake', 'Welt', 30), 30);
  assert.equal(restored.resetRecord('marine', 'Welt', 110), true);
  assert.equal(restored.getBest('lake', 'Welt', 30), 30);
});

test('lake marker resolution handles transforms, deterministic ties and missing matrices', () => {
  const previous = globalThis.DOMPoint;
  globalThis.DOMPoint = class { constructor(x,y) { this.x=x; this.y=y; } matrixTransform() { return { x: this.x*2, y: this.y*2 }; } };
  try {
    const nodes = [0,10].map(x => ({ dataset: { anchorX: x, anchorY: 0 } }));
    const svg = { getScreenCTM: () => ({}), querySelectorAll: () => nodes };
    assert.equal(nearestLake(svg, 19, 0, nodes[0]), nodes[1]);
    assert.equal(nearestLake(svg, 10, 0, nodes[1]), nodes[1]);
    svg.getScreenCTM = () => null;
    assert.equal(nearestLake(svg, 19, 0, nodes[0]), nodes[0]);
  } finally { globalThis.DOMPoint = previous; }
});

test('expanded marine records retain former full rounds with and without cities', async () => {
  const pools = { ...waterPools, city: cities };
  const db = storage();
  const saved = {
    'marine:Welt:100': 97,
    'mixed:Welt:406': 400,
    'mixed:Welt:454': 450,
    'quiz:Welt:10': 8,
    'marine:Europa:100': 99,
    'mixed:Welt:455': 450,
  };
  db.setItem('worldQuizHighscores', JSON.stringify({ version: 1, records: saved }));
  const tracker = () => createHighscores(countries, () => db, rivers, mountains, pools);
  const records = tracker();
  for (const [mode, count, points] of [['marine', 100, 97], ['mixed', 406, 400], ['mixed', 454, 450]]) {
    assert.equal(records.getBest(mode, 'Welt', count), points);
  }
  assert.equal(records.getBest('marine', 'Europa', 100), null);
  assert.equal(records.getBest('mixed', 'Welt', 455), null);
  const current = finish(createMixedGame(countries, rivers, 464, Math.random, mountains, pools));
  current.region = 'Welt';
  assert.equal(records.recordCompletedRound(current).best, 464);
  assert.equal(tracker().getBest('mixed', 'Welt', 454), 450);
  assert.equal(tracker().getBest('mixed', 'Welt', 464), 464);
  assert.equal(records.resetRecord('marine', 'Welt', 100), true);
  assert.equal(records.resetRecord('mixed', 'Welt', 406), true);
  const restored = tracker();
  assert.equal(restored.getBest('marine', 'Welt', 100), null);
  assert.equal(restored.getBest('mixed', 'Welt', 406), null);
  assert.equal(restored.getBest('mixed', 'Welt', 454), 450);
  assert.equal(restored.getBest('quiz', 'Welt', 10), 8);
  assert.equal(restored.resetRecord('mixed', 'Welt', 454), true);
  assert.equal(tracker().getBest('mixed', 'Welt', 454), null);
});

test('marine coverage includes missing named waters and assigns coastal source regions exactly once', async () => {
  const snapshot = JSON.parse(await read('assets/data/marine-source.geojson'));
  const owners = new Map();
  for (const q of marine) {
    for (const id of [...q.sourceFeatureIds, ...(q.coverageFeatureIds ?? [])]) {
      assert.equal(owners.has(id), false, `Duplicate ownership of ${id}`);
      owners.set(id, q.code);
    }
  }
  assert.ok(snapshot.features.length > 280);
  for (const feature of snapshot.features) assert.ok(owners.has(feature.properties.ne_id), feature.properties.name);
  for (const [id, code] of [
    [1159115197, 'marine-philippine-sea'], [1159115399, 'marine-gulf-of-mexico'],
    [1159115253, 'marine-bay-of-bengal'], [1159120667, 'marine-sargasso-sea'],
    [1159115615, 'marine-ross-sea'], [1159117337, 'marine-east-siberian-sea'],
    [1159115811, 'marine-southern'], [1159116269, 'marine-southern'], [1159115729, 'marine-pacific'],
    [1159116517, 'marine-gulf-of-finland'], [1159119103, 'marine-red-sea'],
    [1159117723, 'marine-skagerrak'], [1159116625, 'marine-gulf-of-mexico'],
    [1159116835, 'marine-malacca-strait'], [1159116861, 'marine-singapore-strait'],
    [1159116881, 'marine-makassar-strait'], [1159116947, 'marine-taiwan-strait'],
    [1159116907, 'marine-korea-strait'], [1159117373, 'marine-bass-strait'],
    [1159118281, 'marine-cook-strait'], [1159118303, 'marine-torres-strait'],
    [1159118553, 'marine-magellan-strait'], [1159119235, 'marine-denmark-strait'],
  ]) assert.equal(owners.get(id), code);
  assert.equal(owners.has(1159115461), false, 'Caspian Sea remains a lake');
  assert.equal(owners.has(1159119095), false, 'Caspian lagoon remains outside the marine layer');
  const baltic = svg.match(/data-marine="marine-baltic"[^>]*>(.*?)<\/g>/s)[1];
  assert.ok([...baltic.matchAll(/class="water-area"/g)].length > 1, 'Supplemental regions render as a union without cancelling overlap');
});

test('straits and adjacent seas retain their own geographic regions', async () => {
  const snapshot = JSON.parse(await read('assets/data/marine-source.geojson'));
  function insideRing([x,y], ring) {
    let inside = false;
    for (let i=0, j=ring.length-1; i<ring.length; j=i++) {
      const a=ring[i], b=ring[j];
      if ((a[1]>y)!==(b[1]>y) && x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
    }
    return inside;
  }
  function contains(feature, point) {
    const geometry=feature.geometry;
    const polygons=geometry.type==='MultiPolygon'?geometry.coordinates:[geometry.coordinates];
    return polygons.some(poly=>insideRing(point,poly[0])&&!poly.slice(1).some(ring=>insideRing(point,ring)));
  }
  for (const [point, expected] of [
    [[100,4], 'marine-malacca-strait'],
    [[103.9,1.2], 'marine-singapore-strait'],
    [[118.5,-1], 'marine-makassar-strait'],
    [[119.5,24], 'marine-taiwan-strait'],
    [[129,34], 'marine-korea-strait'],
    [[146,-39.5], 'marine-bass-strait'],
    [[174.5,-41.3], 'marine-cook-strait'],
    [[142,-10], 'marine-torres-strait'],
    [[-70.8,-53.5], 'marine-magellan-strait'],
    [[-26,66.5], 'marine-denmark-strait'],
    [[95,10], 'marine-andaman-sea'],
    [[115,-5], 'marine-java-sea'],
    [[114,18], 'marine-south-china'],
    [[125,28], 'marine-east-china'],
    [[160,-40], 'marine-tasman'],
    [[137,-8], 'marine-arafura-sea'],
    [[-15,75], 'marine-greenland-sea'],
    [[-140,20], 'marine-pacific'],
    [[10.5,54.7], 'marine-baltic'], // Kiel Bay
    [[10.8,55.25], 'marine-baltic'], // Great Belt
    [[12.7,55.7], 'marine-baltic'], // Oresund
    [[11.5,56.5], 'marine-kattegat'],
    [[9,58], 'marine-skagerrak'],
    [[6,56], 'marine-north-sea'],
  ]) {
    const matches=marine.filter(q=>snapshot.features.some(feature=>
      [...q.sourceFeatureIds,...(q.coverageFeatureIds??[])].includes(feature.properties.ne_id)&&contains(feature,point)));
    assert.deepEqual(matches.map(q=>q.code), [expected], `Water region at ${point}`);
  }
  for (const q of marine.filter(q => q.kind === 'strait')) {
    assert.ok(snapshot.features.some(f => q.sourceFeatureIds.includes(f.properties.ne_id) && contains(f, q.coordinates)), `${q.code}: anchor lies inside its primary geometry`);
  }
});
