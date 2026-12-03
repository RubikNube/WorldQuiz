// Stable IDs are persisted in browser storage; labels and presentation may evolve.
const MAP_LAYERS = Object.freeze({
  country: { label: 'Ländern', badge: 'Länder' },
  river: { layer: 'riversLayer', label: 'Flüssen', badge: 'Flüsse', selection: 'course' },
  mountain: { layer: 'mountainsLayer', label: 'Bergen', badge: 'Berge', selection: 'anchor', hit: 12, symbol: true },
  marine: { layer: 'marineLayer', label: 'Ozeanen und Meeren', badge: 'Ozeane & Meere' },
  lake: { layer: 'lakeLayer', label: 'Seen', badge: 'Seen', selection: 'lake', hit: 12, dot: 3.5 },
  city: { layer: 'citiesLayer', label: 'berühmten Städten', badge: 'Städte', selection: 'anchor', hit: 12, dot: 4 },
});

export const TOPICS = Object.freeze(Object.fromEntries([
  ['quiz', 'Länder finden', 'country', 'Länder'],
  ['capitals', 'Hauptstädte zuordnen', 'country', 'Länder'],
  ['flags', 'Flaggenquiz', 'country', 'Länder'],
  ['population', 'Einwohnerzahl', 'country', 'Länder'],
  ['river', 'Flüsse finden', 'river', 'Flüsse'],
  ['mountain', 'Berge finden', 'mountain', 'Berge'],
  ['marine', 'Ozeane & Meere finden', 'marine', 'Ozeane und Meere'],
  ['lake', 'Seen finden', 'lake', 'Seen'],
  ['city', 'Berühmte Städte finden', 'city', 'Städte'],
  ['mystery', 'Geheimnisvolles Land', 'country', 'Länder'],
].map(([id, label, kind, noun]) => [id, Object.freeze({
  id, label, kind, noun, worldwide: id === 'marine', mixed: id !== 'mystery',
  sprint: id !== 'mystery', records: id !== 'mystery', map: MAP_LAYERS[kind],
})])));

export const MODE_NAMES = Object.freeze({
  ...Object.fromEntries(Object.values(TOPICS).map(t => [t.id, t.label])),
  learn: 'Lernen', mixed: 'Gemischtes Quiz', sprint: '90-Sekunden-Sprint', correction: 'Fehler & Wiederholen',
});
