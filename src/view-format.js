export const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
export const reviewDate = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' });
export const populationLabel = value => `ca. ${number.format(value)}`;

export function mysteryClueLabels(country) {
  const rounded = value => number.format(Number(value.toPrecision(2)));
  return [`Einwohnerzahl: ca. ${rounded(country.population)} (${country.populationYear})`,
    `Fläche: ca. ${rounded(country.areaKm2)} km²`, `Kontinent: ${country.continent}`,
    `Hauptstadt / Regierungssitz: ${country.capitals.join(' · ')}`, 'Flagge:'];
}
