import { questionTopic } from './game.js';
import { number } from './view-format.js';

export function createFeatureView({ catalog, getState, select, map, renderMap, revealMap, revealCountryInfo }) {
  const $ = id => document.getElementById(id);
  function showCountry(code, reveal = false, { scrollToMap = false, scrollInfo = true } = {}) {
    const { game, byCode } = getState();
    if (questionTopic(game) === 'mystery' && !game.answers[game.index]) return;
    if (game?.mode === 'sprint' && !game.finished) return;
    const c = byCode.get(code);
    if (!c) return;
    const kind = catalog.kind(code);
    if (kind !== 'country') return showFeatureInfo(c, kind, reveal, { scrollToMap });
    showMountainPhoto();
    showCityPhoto();
    select(code);
    $('countryInfo').hidden = false;
    $('countryInfo').classList.remove('riverInfo');
    $('countryDetails').hidden = false;
    $('riverDetails').hidden = true;
    $('mountainDetails').hidden = true;
    $('cityDetails').hidden = true;
    $('flag').parentElement.hidden = false;
    $('closeInfo').setAttribute('aria-label', 'Länderinformationen schließen');
    $('countryName').textContent = c.name;
    $('countryContinent').textContent = c.continent;
    $('capital').textContent = c.capitals.join(' · ');
    $('area').textContent = `ca. ${number.format(c.areaKm2)} km²`;
    $('population').textContent = `ca. ${number.format(c.population)} (${c.populationYear})`;
    $('fact').textContent = c.fact;
    $('wikipedia').href = c.wikipediaUrl;
    $('flag').hidden = false;
    $('flagFallback').hidden = true;
    $('flag').alt = `Flagge von ${c.name}`;
    $('flag').src = c.flag;
    if (reveal) map.revealPoint(c.anchor);
    renderMap();
    if (scrollToMap) {
      $('mapHost').focus({ preventScroll: true });
      revealMap();
    } else if (scrollInfo) revealCountryInfo();
  }

  function showMountainPhoto(mountain, scrollToMap = false) {
    // A fresh node isolates load/error events from any previously selected photo.
    const image = $('mountainImage').cloneNode(false);
    image.hidden = true;
    image.removeAttribute('src');
    image.alt = '';
    $('mountainImage').replaceWith(image);
    if (!mountain) return;
    image.alt = `Foto: ${mountain.name}`;
    image.addEventListener('load', () => {
      if ($('mountainImage') !== image || getState().selectedCode !== mountain.code || $('countryInfo').hidden) return;
      image.hidden = false;
      if (!scrollToMap) revealCountryInfo();
    }, { once: true });
    image.addEventListener('error', () => { image.hidden = true; }, { once: true });
    image.src = `assets/mountains/${mountain.code}.jpg`;
  }

  function showCityPhoto(city, scrollToMap = false) {
    // Ignore late events from photos belonging to a previous selection.
    const image = $('cityImage').cloneNode(false);
    image.hidden = true;
    image.removeAttribute('src');
    image.alt = '';
    $('cityImage').replaceWith(image);
    $('cityPhoto').hidden = true;
    if (!city) return;
    image.alt = `Stadtansicht: ${city.name}`;
    image.addEventListener('load', () => {
      if ($('cityImage') !== image || getState().selectedCode !== city.code || $('countryInfo').hidden) return;
      image.hidden = false;
      $('cityPhoto').hidden = false;
      if (!scrollToMap) revealCountryInfo();
    }, { once: true });
    image.addEventListener('error', () => {
      if ($('cityImage') !== image) return;
      image.hidden = true;
      $('cityPhoto').hidden = true;
    }, { once: true });
    image.src = `assets/cities/${city.code}.jpg`;
  }

  function showFeatureInfo(feature, topic, reveal = false, { scrollToMap = false } = {}) {
    const { game, byCode } = getState();
    if (game?.mode === 'sprint' && !game.finished) return;
    const mountain = topic === 'mountain';
    const city = topic === 'city';
    const water = ['marine', 'lake'].includes(topic);
    select(feature.code);
    $('countryInfo').hidden = false;
    showMountainPhoto(mountain ? feature : null, scrollToMap);
    showCityPhoto(city ? feature : null, scrollToMap);
    $('countryInfo').classList.add('riverInfo');
    $('countryDetails').hidden = true;
    $('riverDetails').hidden = mountain || water || city;
    $('cityDetails').hidden = !city;
    $('mountainDetails').hidden = !mountain;
    $('flag').parentElement.hidden = true;
    $('closeInfo').setAttribute('aria-label', city ? 'Stadtinformationen schließen' : water ? 'Gewässerinformationen schließen' : mountain ? 'Berginformationen schließen' : 'Flussinformationen schließen');
    $('countryName').textContent = feature.name;
    $('countryContinent').textContent = water ? `${({ ocean: 'Ozean', sea: 'Meer', gulf: 'Golf', bay: 'Bucht', strait: 'Meeresstraße', lake: 'See' })[feature.kind]} · ${feature.continent ?? 'Welt'}` : feature.continent;
    if (city) {
      $('cityCountry').textContent = byCode.get(feature.countryCode).name;
      const [lon, lat] = feature.coordinates;
      $('cityCoordinates').textContent = `${number.format(Math.abs(lat))}° ${lat < 0 ? 'S' : 'N'} · ${number.format(Math.abs(lon))}° ${lon < 0 ? 'W' : 'O'}`;
    } else if (mountain) $('mountainElevation').textContent = `ca. ${number.format(feature.elevationM)} m`;
    else if (!water) $('riverLength').textContent = `ca. ${number.format(feature.lengthKm)} km`;
    $('fact').textContent = city ? 'Die Markierung zeigt das ungefähre Stadtzentrum. Vergrößere die Karte bei nah beieinanderliegenden Städten.' : water ? `${feature.fact} ${topic === 'marine' ? 'Die Grenzen sind vereinfachte Lernregionen. Überlappende Meere haben Vorrang vor Ozeanen.' : 'Die Karte zeigt vereinfachte Umrisse; Wasserstände können sich ändern.'}` : mountain
      ? `${feature.elevationNote ? `${feature.elevationNote} ` : ''}Höhenangaben sind Näherungswerte. Die Markierung zeigt die Lage des Gipfels. Vergrößere die Karte bei nah beieinanderliegenden Bergen.`
      : `${feature.lengthNote ? `${feature.lengthNote} ` : ''}Längenangaben sind Näherungswerte. Die Karte zeigt einen vereinfachten Verlauf.`;
    $('wikipedia').href = feature.wikipediaUrl;
    if (reveal) map.revealPoint(feature.anchor);
    renderMap();
    if (scrollToMap) {
      $('mapHost').focus({ preventScroll: true });
      revealMap();
    } else revealCountryInfo();
  }

  return { showCountry, showMountainPhoto, showCityPhoto };
}
