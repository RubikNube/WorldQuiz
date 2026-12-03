import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createTopicCatalog } from '../src/topic-catalog.js';
import { createMixedGame, createCorrectionGame, CONTINENTS } from '../src/game.js';
import { createProgress } from '../src/progress.js';
import { createMistakes } from '../src/mistakes.js';
import { createHighscores } from '../src/highscores.js';

const files = { countries: 'countries', rivers: 'rivers', mountains: 'mountains', marine: 'marine', lakes: 'lake', cities: 'cities' };
const data = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([kind, file]) =>
  [kind, JSON.parse(await readFile(new URL(`../assets/data/${file}.json`, import.meta.url)))])));
const catalog = createTopicCatalog(data);
const storageProvider = () => ({ getItem: () => null, setItem() {} });

test('catalog shares country targets, validates topic identity and preserves regional policies', () => {
  const country = data.countries[0];
  for (const topic of ['quiz', 'capitals', 'flags', 'population', 'mystery']) assert.equal(catalog.get(topic, country.code), country);
  assert.equal(catalog.valid('river', country.code), false);
  assert.equal(catalog.valid('unknown', country.code), false);
  assert.equal(catalog.kind(data.cities[0].code), 'city');
  assert.equal(catalog.effectiveRegion('marine', 'Europa'), 'Welt');
  assert.equal(catalog.effectiveRegion('correction', 'Europa'), 'Welt');
  assert.equal(catalog.effectiveRegion('city', 'Europa'), 'Europa');
  assert.equal(catalog.pool('marine', 'Europa').length, data.marine.length);
  assert.deepEqual(catalog.pool('correction', 'Europa'), catalog.pool('quiz', 'Europa'));
  assert.deepEqual(catalog.pool('learn'), data.countries);
  assert.equal(catalog.pool('mixed', 'Europa').some(q => catalog.kind(q.code) === 'marine'), false);
  assert.equal(catalog.featurePools('Europa').marine.length, 0);
  assert.deepEqual(catalog.counts('river', 'Ozeanien'), [4]);
  assert.equal(catalog.topics.find(t => t.id === 'mystery').mixed, false);
  assert.throws(() => createTopicCatalog({ countries: [country, country] }), /Doppeltes/);
});

test('catalog-driven mixed rounds balance topics while consuming each shared target once', () => {
  for (const region of ['Welt', ...CONTINENTS]) {
    const pool = catalog.pool('mixed', region);
    const game = createMixedGame({ catalog, region, count: pool.length, random: () => 0.4 });
    assert.deepEqual(new Set(game.questions.map(q => q.code)), new Set(pool.map(q => q.code)));
    assert.equal(game.questions.length, pool.length);
    assert.equal(game.questions.some(q => q.topic === 'mystery'), false);
    const short = createMixedGame({ catalog, region, count: 10, random: () => 0.4 });
    const counts = catalog.topics.filter(t => t.mixed && (!t.worldwide || region === 'Welt'))
      .map(t => short.questions.filter(q => q.topic === t.id).length);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1);
  }
});

test('named service constructors share catalog lookup without changing storage behavior', () => {
  const references = ['population', 'river', 'mountain', 'marine', 'lake', 'city', 'mystery'].map(topic => ({ topic, code: catalog.pool(topic)[0].code }));
  const game = createCorrectionGame({ catalog, references, random: () => 0.5 });
  assert.equal(game.questions.length, references.length);
  assert.ok(game.questions.find(q => q.topic === 'population').populationOptions.length === 4);
  assert.throws(() => createCorrectionGame({ catalog, references: [{ topic: 'river', code: data.countries[0].code }] }), RangeError);
  const progress = createProgress({ catalog, storageProvider });
  assert.equal(progress.getSummary().available, catalog.topics.reduce((n, t) => n + catalog.pool(t.id).length, 0));
  assert.equal(createMistakes({ catalog, storageProvider }).count, 0);
  assert.equal(createHighscores({ catalog, storageProvider }).hasRecords, false);
});
