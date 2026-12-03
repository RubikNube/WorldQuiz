import { TOPICS } from './topics.js';
import { allowedCounts, eligibleCountries } from './game.js';

/** A catalog owns indexes and policies, not mutable round state or browser APIs. */
export function createTopicCatalog({ countries = [], rivers = [], mountains = [], marine = [], lakes = [], cities = [], pools = {} } = {}) {
  const definitions = TOPICS;
  const collections = { country: countries, river: rivers, mountain: mountains, marine, lake: lakes, city: cities, ...pools };
  const topics = Object.values(definitions);
  const byKind = new Map(Object.entries(collections).map(([kind, targets]) => [kind, new Map(targets.map(t => [t.code, t]))]));
  const targets = new Map();
  const kinds = new Map();
  for (const [kind, collection] of Object.entries(collections)) for (const target of collection) {
    if (targets.has(target.code)) throw new Error(`Doppeltes Ziel: ${target.code}`);
    targets.set(target.code, target); kinds.set(target.code, kind);
  }
  function pool(topic, region = 'Welt') {
    if (['mixed', 'sprint'].includes(topic)) {
      const kinds = new Set(topics.filter(t => t[topic]).map(t => t.kind));
      return [...kinds].flatMap(kind => {
        const definition = topics.find(t => t.kind === kind);
        return definition.worldwide && region !== 'Welt' ? [] : eligibleCountries(collections[kind] ?? [], region);
      });
    }
    const definition = definitions[['learn', 'correction'].includes(topic) ? 'quiz' : topic];
    if (!definition) return [];
    return eligibleCountries(collections[definition.kind] ?? [], definition.worldwide ? 'Welt' : region);
  }
  return Object.freeze({
    topics, targets,
    definition: topic => definitions[topic],
    kind: code => kinds.get(code),
    get: (topic, code) => byKind.get(definitions[topic]?.kind)?.get(code),
    valid: (topic, code) => Boolean(byKind.get(definitions[topic]?.kind)?.has(code)),
    codes: topic => new Set(byKind.get(definitions[topic]?.kind)?.keys() ?? []),
    collection: kind => collections[kind] ?? [],
    effectiveRegion: (topic, region) => definitions[topic]?.worldwide || topic === 'correction' ? 'Welt' : region,
    pool,
    counts: (topic, region) => allowedCounts(pool(topic, region).length).filter(n => n > 0),
    featurePools(region = 'Welt', mode = 'mixed') {
      return Object.fromEntries(topics.filter(t => t[mode] && t.kind !== 'country')
        .map(t => [t.id, t.worldwide && region !== 'Welt' ? [] : pool(t.id, region)]));
    },
  });
}

// Compatibility for callers of the original positional constructors.
export function legacyCatalog(countries, rivers, mountains, extraPools = {}) {
  return createTopicCatalog({ countries, rivers, mountains, pools: extraPools });
}
