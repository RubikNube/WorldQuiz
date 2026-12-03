import { createMystery, mysteryState, revealMysteryClue, guessMystery, createMysteryRecords, MYSTERY_REVEAL_MS } from './mystery.js';
import { createSprint, createSprintRecords, sprintRecordLabel } from './sprint.js';
import { createMistakes } from './mistakes.js';
import { createProgress } from './progress.js';
import { setupProgressView } from './progress-view.js';
import { createHighscores, highscoreMessage } from './highscores.js';
import { eligibleCountries, allowedCounts, createGame, createMixedGame, createCorrectionGame, questionTopic, currentQuestion, answer, answerPopulation, roundedPopulation, nextQuestion, score, mistakes, retryGame } from './game.js';
import { createMapZoom } from './map-zoom.js';
import { nearestRiver } from './rivers.js';
import { nearestMountain } from './mountains.js';
import { nearestCity } from './cities.js';
import { nearestLake } from './water.js';

const $ = id => document.getElementById(id);
const names = { mystery: 'Geheimnisvolles Land', learn: 'Lernen', quiz: 'Länder finden', capitals: 'Hauptstädte zuordnen', flags: 'Flaggenquiz', population: 'Einwohnerzahl', river: 'Flüsse finden', mountain: 'Berge finden', marine: 'Ozeane & Meere finden', lake: 'Seen finden', city: 'Berühmte Städte finden', mixed: 'Gemischtes Quiz', sprint: '90-Sekunden-Sprint', correction: 'Fehler & Wiederholen' };
const regionBounds = {
  Afrika: { x: 465, y: 155, width: 315, height: 310 },
  Asien: { x: 650, y: 25, width: 525, height: 355 },
  Europa: { x: 490, y: 18, width: 245, height: 190 },
  Nordamerika: { x: 85, y: 30, width: 390, height: 285 },
  Südamerika: { x: 260, y: 275, width: 265, height: 275 },
  Ozeanien: { x: 860, y: 285, width: 325, height: 220 },
};
let countries, rivers, mountains, marine, lakes, cities, extraPools, byCode, validCodes, riverCodes, mountainCodes, cityCodes, zoom, svg;
let mode = 'learn', game = null, selectedCode = null;
let advanceTimer = null, sprintTimer = null, sprintRecords;
let savedMistakes, mysteryRecords;
let learningProgress;
let highscores, roundRecord = null, resetTarget = null;
const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const reviewDate = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' });
const practiceAvailable = () => savedMistakes.count + savedMistakes.dueCount > 0;
const reviewCounts = () => `${savedMistakes.count} offene Fehler · ${savedMistakes.dueCount} Wiederholungen fällig`;
const nextReview = () => savedMistakes.nextDueAt === null
  ? 'Noch keine Wiederholungen geplant. Spiele ein Quiz, um schwierige Fragen zu sammeln.'
  : `Nächste Wiederholung am ${reviewDate.format(savedMistakes.nextDueAt)}.`;
const populationLabel = value => `ca. ${number.format(value)}`;
const mobileLayout = matchMedia('(max-width: 1099px)');
const compactLayout = matchMedia('(max-width: 600px)');
const scrollBehavior = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';

function sizeMobileMap() {
  const map = document.querySelector('.mapWrap');
  if (!compactLayout.matches) {
    map.style.removeProperty('--mobile-map-height');
    return;
  }
  const questionHeight = $('questionBar').getBoundingClientRect().height;
  const headerHeight = document.querySelector('.mapHeader').getBoundingClientRect().height;
  // The map header includes the zoom controls.
  const available = (window.visualViewport?.height ?? innerHeight)
    - questionHeight - headerHeight - 36;
  map.style.setProperty('--mobile-map-height', `${Math.max(280, Math.floor(available))}px`);
}

// Match BayernQuiz: reveal inline details below the pinned question.
function revealCountryInfo() {
  requestAnimationFrame(() => {
    const card = $('countryInfo');
    if (!card.getClientRects().length) return;
    if (mobileLayout.matches) {
      const viewport = window.visualViewport;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportBottom = viewportTop + (viewport?.height ?? innerHeight);
      const stickyHeight = getComputedStyle($('questionBar')).position === 'sticky'
        ? $('questionBar').getBoundingClientRect().height : 0;
      const top = viewportTop + stickyHeight + 12;
      const bottom = viewportBottom - 12;
      const detail = card.getBoundingClientRect();
      const delta = detail.height > bottom - top || detail.top < top
        ? detail.top - top : Math.max(0, detail.bottom - bottom);
      if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: scrollBehavior() });
    } else {
      sizeSidebar();
      const sidebar = document.querySelector('.sidebar');
      const panel = sidebar.getBoundingClientRect();
      const detail = card.getBoundingClientRect();
      const stickyHeight = getComputedStyle($('questionBar')).position === 'sticky'
        ? $('questionBar').getBoundingClientRect().height + 12 : 0;
      const top = panel.top + stickyHeight;
      if (detail.height > sidebar.clientHeight - stickyHeight || detail.top < top) sidebar.scrollTop += detail.top - top;
      else if (detail.bottom > panel.bottom) sidebar.scrollTop += detail.bottom - panel.bottom;
    }
  });
}

function revealMap({ forQuestion = false } = {}) {
  // Wait for closing details and browser scroll adjustments before measuring.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (forQuestion && questionTopic(game) === 'population') {
      if (mobileLayout.matches) $('questionBar').scrollIntoView({ block: 'start', behavior: scrollBehavior() });
      else {
        const sidebar = document.querySelector('.sidebar');
        sidebar.scrollTop += $('questionBar').getBoundingClientRect().top - sidebar.getBoundingClientRect().top;
      }
      return;
    }
    if (forQuestion && (!game || game.finished || !mobileLayout.matches)) return;
    const questionBar = $('questionBar');
    const sticky = mobileLayout.matches && getComputedStyle(questionBar).position === 'sticky';
    const target = forQuestion && !sticky ? questionBar : document.querySelector('.mapWrap');
    const top = (window.visualViewport?.offsetTop ?? 0)
      + (sticky ? questionBar.getBoundingClientRect().height : 0) + 12;
    const delta = target.getBoundingClientRect().top - top;
    if (Math.abs(delta) > 1) window.scrollTo({ top: Math.max(0, scrollY + delta), behavior: scrollBehavior() });
  }));
}

function sizeSidebar() {
  const sidebar = document.querySelector('.sidebar');
  if (matchMedia('(min-width: 1100px)').matches) {
    const available = Math.max(260, innerHeight - sidebar.getBoundingClientRect().top - 20);
    sidebar.style.maxHeight = `${available}px`;
  } else sidebar.style.removeProperty('max-height');
}

function closeInfo() {
  $('countryInfo').hidden = true;
  showMountainPhoto();
  showCityPhoto();
  selectedCode = null;
  renderMap();
}

function effectiveRegion(topic = mode) {
  return ['marine', 'correction'].includes(topic) ? 'Welt' : $('continent').value;
}

function questionPool(topic, region) {
  if (topic === 'marine') return marine;
  return eligibleCountries(['mixed', 'sprint'].includes(topic) ? [...countries, ...rivers, ...mountains, ...marine, ...lakes, ...cities] : topic === 'city' ? cities : topic === 'lake' ? lakes : topic === 'mountain' ? mountains : topic === 'river' ? rivers : countries, region);
}

function updateCounts() {
  const pool = questionPool(mode, $('continent').value);
  const noun = mode === 'city' ? 'Städte' : ['mixed', 'sprint'].includes(mode) ? 'Ziele' : mode === 'marine' ? 'Ozeane und Meere' : mode === 'lake' ? 'Seen' : mode === 'mountain' ? 'Berge' : mode === 'river' ? 'Flüsse' : 'Länder';
  const previous = Number($('count').value) || 10;
  const options = allowedCounts(pool.length);
  $('count').replaceChildren(...options.map(n => new Option(n === pool.length ? `Alle ${n} ${noun}` : `${n} Fragen`, n)));
  $('count').value = String(options.includes(previous) ? previous : options.includes(10) ? 10 : options[0]);
  $('poolSummary').textContent = `${pool.length} ${noun} ${mode === 'learn' ? 'zum Entdecken' : 'im Fragenpool'}`;
}

function renderRecords() {
  const region = effectiveRegion();
  const count = Number($('count').value);
  for (const label of document.querySelectorAll('[data-mode-best]')) {
    const topic = label.dataset.modeBest;
    const topicRegion = effectiveRegion(topic);
    const options = allowedCounts(questionPool(topic, topicRegion).length);
    const topicCount = options.includes(count) ? count : options.includes(10) ? 10 : options[0];
    if (topic === 'mystery') {
      const best = mysteryRecords.getBest(topicRegion);
      label.textContent = `${best === null ? 'Dein Rekord: noch keiner' : `Dein Rekord: Serie ${best}`} · ${topicRegion}`;
      continue;
    }
    if (topic === 'sprint') {
      const best = sprintRecords.getRecord(topicRegion);
      label.textContent = `${best === null ? 'Dein Rekord: noch keiner' : `Dein Rekord: ${sprintRecordLabel(best)}`} · ${topicRegion} · 90 Sekunden`;
      continue;
    }
    const best = highscores.getBest(topic, topicRegion, topicCount);
    label.textContent = `${best === null ? 'Dein Rekord: noch keiner' : `Dein Rekord: ${best}/${topicCount}`} · ${topicRegion} · ${topicCount} Fragen`;
  }
  $('highscores').hidden = !['quiz', 'capitals', 'flags', 'population', 'river', 'mountain', 'marine', 'lake', 'city', 'mixed', 'sprint', 'mystery'].includes(mode);
  const best = highscores.getBest(mode, region, count);
  $('personalBest').textContent = `${best === null ? 'Dein Rekord: noch keiner' : `Dein Rekord: ${best}/${count}`} · ${region} · ${count} Fragen`;
  if (mode === 'sprint') {
    const best = sprintRecords.getRecord(region);
    $('personalBest').textContent = `${best === null ? 'Dein Rekord: noch keiner' : `Dein Rekord: ${sprintRecordLabel(best)}`} · ${region} · 90 Sekunden`;
  }
  if (mode === 'mystery') {
    const best = mysteryRecords.getBest(region);
    $('personalBest').textContent = `${best === null ? 'Dein Rekord: noch keiner' : `Dein Rekord: Serie ${best}`} · ${region}`;
  }
  $('highscoreStorage').textContent = (mode === 'mystery' ? mysteryRecords.persistent : mode === 'sprint' ? sprintRecords.persistent : highscores.persistent)
    ? 'Rekorde werden nur in diesem Browser gespeichert.'
    : 'Rekorde bleiben für diese Sitzung erhalten; dauerhaftes Speichern ist nicht verfügbar.';
  const active = Boolean(game && !game.finished);
  $('resetRecords').disabled = active || !(highscores.hasRecords || sprintRecords.hasRecords || mysteryRecords.hasRecords);
  $('resetRecordsHint').hidden = !active;
}

function renderMistakes() {
  const correction = mode === 'correction';
  $('correctionCount').textContent = reviewCounts();
  $('mistakeHelp').hidden = !correction;
  $('mistakeStorage').textContent = savedMistakes.persistent
    ? 'Fehler und Wiederholungen werden nur in diesem Browser gespeichert.'
    : 'Fehler und Wiederholungen bleiben für diese Sitzung erhalten; dauerhaftes Speichern ist nicht verfügbar.';
  $('start').disabled = correction && !practiceAvailable();
  $('newRound').disabled = correction && !practiceAvailable();
  $('restart').disabled = correction && !practiceAvailable();
  $('newRound').textContent = correction ? 'Neue Übungsrunde' : ['sprint', 'mystery'].includes(mode) ? 'Erneut spielen' : 'Neue Runde';
  $('restart').textContent = correction ? 'Übung neu starten' : 'Neu starten';
  $('correctionProgress').textContent = game && !game.finished && game.answers[game.index]
    ? game.correctionMessage ?? '' : '';
  if (correction) $('poolSummary').textContent = `${reviewCounts()} · Bis zu 10 Fragen pro Runde · Ohne Rekordwertung${practiceAvailable() ? '' : `. ${nextReview()}`}`;
}

function setupRecordReset() {
  function describeReset() {
    $('resetRecordsDescription').textContent = $('resetAllRecords').checked
      ? 'Alle Rekorde für alle Modi, Regionen und Fragenanzahlen in diesem Browser werden gelöscht.'
      : `Nur der Rekord für ${names[resetTarget.mode]}, ${resetTarget.region}, ${resetTarget.mode === 'mystery' ? 'Endlos-Serie' : resetTarget.mode === 'sprint' ? '90 Sekunden' : `${resetTarget.count} Fragen`} wird gelöscht.`;
  }
  $('resetRecords').addEventListener('click', () => {
    if ((game && !game.finished) || !(highscores.hasRecords || sprintRecords.hasRecords || mysteryRecords.hasRecords)) return;
    resetTarget = { mode, region: effectiveRegion(), count: Number($('count').value) };
    const selected = (mode === 'mystery' ? mysteryRecords.getBest(resetTarget.region) : mode === 'sprint' ? sprintRecords.getBest(resetTarget.region) : highscores.getBest(resetTarget.mode, resetTarget.region, resetTarget.count)) !== null;
    $('resetSelectedLabel').textContent = `Diesen Rekord: ${names[mode]}, ${resetTarget.region}, ${resetTarget.mode === 'mystery' ? 'Endlos-Serie' : resetTarget.mode === 'sprint' ? '90 Sekunden' : `${resetTarget.count} Fragen`}`;
    $('resetSelectedRecord').disabled = !selected;
    $('resetSelectedRecord').checked = selected;
    $('resetAllRecords').checked = !selected;
    $('resetRecordsError').textContent = '';
    $('resetRecordsStatus').textContent = '';
    describeReset();
    $('resetRecordsDialog').showModal();
    $('cancelResetRecords').focus();
  });
  for (const id of ['resetSelectedRecord', 'resetAllRecords']) $(id).addEventListener('change', describeReset);
  $('cancelResetRecords').addEventListener('click', () => $('resetRecordsDialog').close());
  $('resetRecordsDialog').addEventListener('close', () => {
    if ($('resetRecordsDialog').open) return;
    resetTarget = null;
    ($('resetRecords').disabled ? $('personalBest') : $('resetRecords')).focus({ preventScroll: true });
  });
  $('resetRecordsForm').addEventListener('submit', event => {
    event.preventDefault();
    if (!resetTarget || !$('resetRecordsDialog').open) return;
    const all = $('resetAllRecords').checked;
    const success = all ? mysteryRecords.resetAll(() => sprintRecords.resetAll(() => highscores.resetAll())) : resetTarget.mode === 'mystery' ? mysteryRecords.reset(resetTarget.region) : resetTarget.mode === 'sprint' ? sprintRecords.reset(resetTarget.region) : highscores.resetRecord(resetTarget.mode, resetTarget.region, resetTarget.count);
    if (!success) {
      $('resetRecordsError').textContent = 'Die Rekorde konnten nicht zurückgesetzt werden. Bitte versuche es erneut.';
      return;
    }
    if (all || (game?.mode === resetTarget.mode && game?.region === resetTarget.region && (['sprint', 'mystery'].includes(game?.mode) || game?.questions.length === resetTarget.count))) {
      roundRecord = null;
      $('highscoreResult').textContent = '';
    }
    renderRecords();
    $('resetRecordsStatus').textContent = all ? 'Alle Rekorde zurückgesetzt.' : 'Rekord zurückgesetzt.';
    $('resetRecordsDialog').close();
  });
}

function focusRegion() {
  const region = effectiveRegion();
  $('mapTitleFull').textContent = region === 'Welt' ? 'Die ganze Welt' : region;
  $('mapTitleCompact').textContent = region;
  if (region === 'Welt') zoom.reset();
  else {
    const region = $('continent').value;
    const base = regionBounds[region];
    const anchors = questionPool(mode, region).flatMap(target => target.bounds
      ? [[target.bounds.x, target.bounds.y], [target.bounds.x + target.bounds.width, target.bounds.y + target.bounds.height]]
      : [target.anchor]);
    const left = Math.min(base.x, ...anchors.map(p => p[0]));
    const top = Math.min(base.y, ...anchors.map(p => p[1]));
    const right = Math.max(base.x + base.width, ...anchors.map(p => p[0]));
    const bottom = Math.max(base.y + base.height, ...anchors.map(p => p[1]));
    // Pacific states lie on both sides of the antimeridian. Include both
    // sides rather than dropping Samoa, Tonga, or Kiribati from the viewport.
    zoom.fit({ x: left, y: top, width: right - left, height: bottom - top });
  }
}

function renderMap() {
  if (!svg) return;
  const response = game && (!game.finished || game.mode === 'mystery') ? game.answers[game.index] : null;
  const riverView = isRiverView();
  const mountainView = isMountainView();
  const cityView = isCityView();
  const waterView = waterTopic();
  const featureView = riverView || mountainView || cityView || Boolean(waterView);
  for (const topic of ['marine', 'lake']) {
    svg.classList.toggle(`${topic}-mode`, waterView === topic);
    svg.querySelector(`#${topic}Layer`).toggleAttribute('hidden', waterView !== topic);
  }
  svg.classList.toggle('river-mode', riverView);
  svg.classList.toggle('mountain-mode', mountainView);
  svg.classList.toggle('city-mode', cityView);
  svg.querySelector('#citiesLayer').toggleAttribute('hidden', !cityView);
  svg.querySelector('#riversLayer').toggleAttribute('hidden', !riverView);
  svg.querySelector('#mountainsLayer').toggleAttribute('hidden', !mountainView);
  document.querySelector('.mapLegend').hidden = featureView;
  document.querySelector('.mapBadge').textContent = cityView ? `${cities.length} Städte` : waterView === 'marine' ? `${marine.length} Ozeane & Meere` : waterView === 'lake' ? `${lakes.length} Seen` : mountainView ? `${mountains.length} Berge` : riverView ? `${rivers.length} Flüsse` : '198 Länder';
  svg.setAttribute('aria-label', cityView ? 'Interaktive Weltkarte mit berühmten Städten' : waterView ? `Interaktive Weltkarte mit ${waterView === 'marine' ? 'Ozeanen und Meeren' : 'Seen'}` : mountainView ? 'Interaktive Weltkarte mit Bergen' : riverView ? 'Interaktive Weltkarte mit Flüssen' : 'Interaktive Weltkarte mit Ländern');
  const highlightedCode = !response && questionTopic(game) === 'population'
    ? currentQuestion(game)?.code : selectedCode;
  svg.querySelectorAll('[data-country]').forEach(el => {
    const code = el.dataset.country;
    const correct = response?.target === code;
    const wrong = (response && !response.correct && response.selected === code) || (questionTopic(game) === 'mystery' && mysteryState(game)?.guesses.includes(code) && code !== response?.target);
    el.classList.toggle('outside', effectiveRegion() !== 'Welt' && byCode.get(code).continent !== effectiveRegion());
    el.classList.toggle('selected', highlightedCode === code && !correct && !wrong);
    el.classList.toggle('correct', Boolean(correct));
    el.classList.toggle('wrong', Boolean(wrong));
    el.setAttribute('aria-pressed', String(highlightedCode === code));
    el.setAttribute('tabindex', featureView ? '-1' : '0');
    if (featureView) el.setAttribute('aria-disabled', 'true');
    else el.removeAttribute('aria-disabled');
  });
  svg.querySelectorAll('[data-river], [data-mountain], [data-marine], [data-lake], [data-city]').forEach(el => {
    const code = el.dataset.city ?? el.dataset.marine ?? el.dataset.lake ?? el.dataset.mountain ?? el.dataset.river;
    const visible = el.dataset.city ? cityView : el.dataset.marine ? waterView === 'marine' : el.dataset.lake ? waterView === 'lake' : el.dataset.mountain ? mountainView : riverView;
    const correct = response?.target === code;
    const wrong = response && !response.correct && response.selected === code;
    el.classList.toggle('selected', selectedCode === code && !correct && !wrong);
    el.classList.toggle('correct', Boolean(correct));
    el.classList.toggle('wrong', Boolean(wrong));
    el.classList.toggle('outside', effectiveRegion() !== 'Welt' && byCode.get(code).continent !== effectiveRegion());
    el.setAttribute('tabindex', visible ? '0' : '-1');
    el.setAttribute('aria-hidden', String(!visible));
    el.setAttribute('aria-pressed', String(selectedCode === code));
  });
}

function waterTopic() {
  const topic = game && !game.finished ? questionTopic(game) : mode;
  if (['marine', 'lake'].includes(topic)) return topic;
  if (['mixed', 'correction', 'sprint'].includes(mode) && (!game || game.finished)) {
    return ['marine', 'lake'].find(t => selectedCode?.startsWith(`${t}-`)) ?? null;
  }
  return null;
}

function isRiverView() {
  return (game && !game.finished ? questionTopic(game) : mode) === 'river'
    || (['correction', 'mixed', 'sprint'].includes(mode) && (!game || game.finished) && selectedCode?.startsWith('river-'));
}

function isMountainView() {
  return (game && !game.finished ? questionTopic(game) : mode) === 'mountain'
    || (['correction', 'mixed', 'sprint'].includes(mode) && (!game || game.finished) && selectedCode?.startsWith('mountain-'));
}

function isCityView() {
  return (game && !game.finished ? questionTopic(game) : mode) === 'city'
    || (['correction', 'mixed', 'sprint'].includes(mode) && (!game || game.finished) && selectedCode?.startsWith('city-'));
}

function showCountry(code, reveal = false, { scrollToMap = false, scrollInfo = true } = {}) {
  if (questionTopic(game) === 'mystery' && !game.answers[game.index]) return;
  if (game?.mode === 'sprint' && !game.finished) return;
  const c = byCode.get(code);
  if (!c) return;
  if (code.startsWith('marine-') || code.startsWith('lake-')) return showFeatureInfo(c, code.split('-')[0], reveal, { scrollToMap });
  if (cityCodes.has(code)) return showFeatureInfo(c, 'city', reveal, { scrollToMap });
  if (riverCodes.has(code)) return showRiver(c, reveal, { scrollToMap });
  if (mountainCodes.has(code)) return showFeatureInfo(c, 'mountain', reveal, { scrollToMap });
  showMountainPhoto();
  showCityPhoto();
  selectedCode = code;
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
  if (reveal) zoom.revealPoint(c.anchor);
  renderMap();
  if (scrollToMap) {
    $('mapHost').focus({ preventScroll: true });
    revealMap();
  } else if (scrollInfo) revealCountryInfo();
}

function showRiver(river, reveal = false, { scrollToMap = false } = {}) {
  if (game?.mode === 'sprint' && !game.finished) return;
  showFeatureInfo(river, 'river', reveal, { scrollToMap });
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
    if ($('mountainImage') !== image || selectedCode !== mountain.code || $('countryInfo').hidden) return;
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
    if ($('cityImage') !== image || selectedCode !== city.code || $('countryInfo').hidden) return;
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
  if (game?.mode === 'sprint' && !game.finished) return;
  const mountain = topic === 'mountain';
  const city = topic === 'city';
  const water = ['marine', 'lake'].includes(topic);
  selectedCode = feature.code;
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
  if (reveal) zoom.revealPoint(feature.anchor);
  renderMap();
  if (scrollToMap) {
    $('mapHost').focus({ preventScroll: true });
    revealMap();
  } else revealCountryInfo();
}

function renderQuestion() {
  renderRecords();
  renderMistakes();
  const active = game && !game.finished;
  document.body.classList.toggle('quizActive', Boolean(active));
  $('quizStats').hidden = !active || mode === 'sprint';
  $('sprintStats').hidden = !active || mode !== 'sprint';
  $('restart').hidden = !active;
  $('results').hidden = !game?.finished;
  $('feedback').textContent = '';
  $('next').hidden = true;
  $('instructions').hidden = false;
  $('questionFlagFrame').hidden = true;
  $('mysteryPanel').hidden = true;
  $('populationChoices').hidden = true;
  $('populationChoices').replaceChildren();
  document.body.classList.toggle('populationQuestion', Boolean(active && questionTopic(game) === 'population'));
  if (!active) {
    $('questionTopic').textContent = mode === 'learn' ? 'DIE WELT ENTDECKEN' : names[mode].toLocaleUpperCase('de-DE');
    $('question').textContent = mode === 'learn' ? 'Welches Land interessiert dich?' : game?.finished ? 'Weiter auf Entdeckungsreise' : mode === 'city' ? 'Welche berühmten Städte kennst du?' : mode === 'marine' ? 'Welche Ozeane und Meere kennst du?' : mode === 'lake' ? 'Welche Seen kennst du?' : mode === 'mountain' ? 'Welche Berge kennst du?' : mode === 'river' ? 'Welche Flüsse kennst du?' : 'Bereit für eine Weltreise?';
    if (mode === 'correction' && !game?.finished) $('question').textContent = practiceAvailable() ? 'Bereit, Fehler zu korrigieren und Gelerntes zu wiederholen?' : `Für jetzt alles geschafft! ${nextReview()}`;
    $('instructions').textContent = mode === 'sprint' ? '90 Sekunden, gemischte Fragen. Treffer: 100 Punkte plus Serienbonus, Fehler: −50 Punkte. Starte den Sprint und schlage deinen Rekord.' : mode === 'city' ? 'Klicke auf einen Stadtpunkt, um Name, Land und Lage zu entdecken. Vergrößere die Karte bei nahen Städten.' : mode === 'marine' ? 'Erkunde die Wasserflächen. Meere haben bei Überlappungen Vorrang vor Ozeanen. Vergrößere die Karte bei kleinen Meeresgebieten. Die Grenzen sind vereinfacht.' : mode === 'lake' ? 'Klicke auf eine Seefläche oder einen kleinen Seepunkt. Vergrößere die Karte bei nahen Seen.' : mode === 'mountain' ? 'Klicke auf einen Berg, um seinen Namen und seine ungefähre Höhe zu erfahren. Vergrößere die Karte bei nahen Gipfeln.' : mode === 'river' ? 'Klicke auf einen Fluss, um seinen Namen und seine ungefähre Länge zu erfahren.' : 'Klicke auf ein Land oder einen kleinen Länderpunkt, um mehr zu erfahren.';
    if (mode === 'mystery') $('instructions').textContent = 'Errate Länder mit bis zu fünf Hinweisen. Eine falsche Antwort beim letzten Hinweis oder Auflösen beendet die Serie.';
    return;
  }
  if (questionTopic(game) === 'mystery') { renderMystery(); return; }
  if (game.mode === 'sprint' && game.phase === 'countdown') {
    $('questionTopic').textContent = '90-SEKUNDEN-SPRINT';
    $('question').textContent = 'Gleich geht’s los …';
    $('instructions').textContent = '100 Punkte je Treffer, bis zu 100 Serienbonus. Fehler: −50 Punkte und Serie zurückgesetzt.';
    return;
  }
  const c = currentQuestion(game);
  const topic = questionTopic(game);
  $('questionTopic').classList.toggle('practiceTopic', game.practice);
  $('questionTopic').textContent = game.practice ? `${mode === 'correction' ? 'FEHLER & WIEDERHOLEN' : 'FEHLER ÜBEN'} · ${names[topic].toLocaleUpperCase('de-DE')} · OHNE WERTUNG` : ['mixed', 'sprint'].includes(mode) ? `${mode === 'sprint' ? 'SPRINT' : 'GEMISCHTES QUIZ'} · ${names[topic].toLocaleUpperCase('de-DE')}` : names[mode].toLocaleUpperCase('de-DE');
  const strong = document.createElement('strong');
  strong.textContent = topic === 'capitals' ? c.capitals.join(' · ') : c.name;
  const prefix = document.createElement('span');
  prefix.textContent = topic === 'capitals' ? 'Zu welchem Land gehört: ' : topic === 'river' ? 'Wo fließt ' : 'Wo liegt ';
  if (topic === 'population') {
    $('question').replaceChildren('Wie viele Einwohner hat ', strong, ` ungefähr (${c.populationYear})?`);
    $('populationChoices').hidden = false;
    const response = game.answers[game.index];
    $('populationChoices').replaceChildren(...c.populationOptions.map(value => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.population = String(value);
      button.textContent = populationLabel(value);
      button.disabled = Boolean(response);
      if (response && value === roundedPopulation(c.population)) button.className = 'populationCorrect';
      else if (response && value === response.selectedPopulation) button.className = 'populationWrong';
      button.addEventListener('click', () => {
        if (answerPopulation(game, value)) handleAnswer();
      });
      return button;
    }));
  } else if (topic === 'flags') {
    $('question').textContent = 'Zu welchem Land gehört diese Flagge?';
    $('questionFlagFrame').hidden = false;
    // Keep a failed image visible as a fallback across answer rerenders.
    if ($('questionFlag').getAttribute('src') !== c.flag) {
      $('questionFlag').hidden = false;
      $('questionFlagFallback').hidden = true;
      $('questionFlag').src = c.flag;
    }
  } else if (topic === 'capitals') {
    const fullPrefix = document.createElement('span');
    fullPrefix.className = 'fullCapitalPrompt';
    fullPrefix.textContent = 'Zu welchem Land gehört diese Hauptstadt / dieser Regierungssitz: ';
    prefix.className = 'compactCapitalPrompt';
    $('question').replaceChildren(fullPrefix, prefix, strong, '?');
  } else $('question').replaceChildren(prefix, strong, '?');
  $('instructions').textContent = topic === 'population'
    ? 'Wähle die ungefähre Einwohnerzahl. Die Schätzung bezieht sich auf das angegebene Jahr.'
    : topic === 'city' ? 'Wähle den gesuchten Stadtpunkt. Vergrößere die Karte bei nahen Städten.' : topic === 'marine' ? 'Wähle die gesuchte Wasserfläche. Meere haben bei Überlappungen Vorrang vor Ozeanen. Vergrößere die Karte bei kleinen Meeresgebieten.' : topic === 'lake' ? 'Wähle die gesuchte Seefläche oder ihren Seepunkt. Vergrößere die Karte bei nahen Seen.' : topic === 'mountain' ? 'Wähle den gesuchten Berg auf der Karte. Vergrößere die Karte bei nahen Gipfeln.' : topic === 'river' ? 'Wähle den gesuchten Fluss auf der Karte.' : 'Wähle das gesuchte Land auf der Karte.';
  $('questionCount').textContent = `Frage ${game.index + 1}/${game.questions.length}`;
  $('points').textContent = `${score(game)} Punkte`;
  $('progress').max = game.questions.length;
  $('progress').value = game.answers.length;
  $('progressText').textContent = `${game.answers.length} von ${game.questions.length} Fragen beantwortet`;
  const response = game.answers[game.index];
  if (response) {
    $('instructions').hidden = true;
    $('feedback').className = response.correct ? 'good' : 'bad';
    $('feedback').textContent = topic === 'population'
      ? `${response.correct ? 'Richtig!' : `Deine Antwort: ${populationLabel(response.selectedPopulation)}.`} ${c.name}: ${populationLabel(roundedPopulation(c.population))} Einwohner (${c.populationYear}).`
      : response.correct ? `Richtig! Das ist ${c.name}.` : `Deine Antwort: ${byCode.get(response.selected).name}. Richtige Antwort: ${c.name}.`;
    if (topic === 'capitals') $('feedback').textContent += ` Hauptstadt / Regierungssitz: ${c.capitals.join(' · ')}.`;
    $('next').hidden = game.mode === 'sprint';
    $('next').textContent = game.index === game.questions.length - 1 ? 'Ergebnis ansehen' : 'Weiter';
  }
}

function mysteryClueLabels(country) {
  const rounded = value => number.format(Number(value.toPrecision(2)));
  return [`Einwohnerzahl: ca. ${rounded(country.population)} (${country.populationYear})`,
    `Fläche: ca. ${rounded(country.areaKm2)} km²`, `Kontinent: ${country.continent}`,
    `Hauptstadt / Regierungssitz: ${country.capitals.join(' · ')}`, 'Flagge:'];
}

function renderMystery() {
  const c = currentQuestion(game), state = mysteryState(game), response = game.answers[game.index];
  if (!state) return;
  $('questionTopic').classList.toggle('practiceTopic', game.practice);
  $('instructions').hidden = Boolean(response);
  $('questionTopic').textContent = game.practice ? 'GEHEIMNISVOLLES LAND · ÜBUNG · OHNE WERTUNG' : 'GEHEIMNISVOLLES LAND';
  $('question').textContent = 'Welches Land suchen wir?';
  $('instructions').textContent = 'Wähle ein Land auf der Karte oder decke einen weiteren Hinweis auf.';
  $('mysteryPanel').hidden = false;
  $('quizStats').hidden = true;
  $('mysteryStats').textContent = game.practice ? `Frage ${game.index + 1}/${game.questions.length}` : `Serie: ${game.streak} · ${game.points} Punkte`;
  const clues = mysteryClueLabels(c);
  const list = $('mysteryClues');
  if (list.dataset.question !== `${game.index}:${c.code}` || state.clues < list.children.length) {
    list.replaceChildren(); list.dataset.question = `${game.index}:${c.code}`;
  }
  for (let i = list.children.length; i < state.clues; i++) {
    const li = document.createElement('li'); li.textContent = clues[i];
    if (i === 4) {
      const flag = document.createElement('img'); flag.src = c.flag; flag.alt = 'Flagge des gesuchten Landes'; flag.className = 'mistakeFlag';
      const fallback = document.createElement('span'); fallback.textContent = 'Flagge nicht verfügbar'; fallback.hidden = true;
      flag.addEventListener('error', () => { flag.hidden = true; fallback.hidden = false; });
      li.append(flag, fallback);
    }
    list.append(li);
  }
  $('mysteryReward').textContent = response ? `${response.points} Punkte erhalten` : `Noch ${6 - state.clues} ${state.clues === 5 ? 'Punkt' : 'Punkte'} möglich`;
  $('mysteryHint').disabled = Boolean(response) || state.clues === 5;
  $('mysteryGiveUp').disabled = Boolean(response);
  $('next').hidden = !response;
  $('next').textContent = game.practice && game.index === game.questions.length - 1 ? 'Ergebnis ansehen' : 'Weiter';
  if (response) {
    $('feedback').className = response.correct ? 'good' : 'bad';
    $('feedback').textContent = `${response.correct ? 'Richtig!' : 'Auflösung:'} ${c.name}.`;
  }
}

function submitMystery(code, giveUp = false) {
  const result = guessMystery(game, code, validCodes, giveUp);
  if (result === 'resolved') handleAnswer();
  else if (result === 'clue') {
    renderMystery(); renderMap();
    $('feedback').className = 'bad';
    $('feedback').textContent = `${byCode.get(code).name} ist es nicht. Ein weiterer Hinweis ist aufgedeckt.`;
  }
}

function renderCorrectionSummary() {
  const correction = game.mode === 'correction';
  $('correctionSummary').textContent = correction ? `${game.clearedCount} Fragen korrigiert. ${game.reviewedCount} erfolgreiche Wiederholungen, davon ${game.graduatedCount} abgeschlossen und aus der Liste entfernt. ${reviewCounts()}.${practiceAvailable() ? '' : ` ${nextReview()}`}` : '';
}

function renderResults() {
  const correction = game.mode === 'correction';
  renderCorrectionSummary();
  $('highscoreResult').textContent = game.mode === 'sprint' ? `${roundRecord?.improved ? 'Neuer Rekord' : 'Dein Rekord'}: ${sprintRecordLabel(roundRecord?.record ?? { points: game.points, correct: score(game), wrong: mistakes(game).length })}` : highscoreMessage(roundRecord);
  const wrong = mistakes(game);
  $('resultTitle').textContent = `${score(game)} von ${game.questions.length} richtig`;
  $('resultMessage').textContent = game.practice ? 'Übungsrunde abgeschlossen. Jeder Versuch hilft dir beim Lernen.' : 'Gut entdeckt! Erkunde die Karte weiter oder starte eine neue Runde.';
  $('mistakeList').replaceChildren(...wrong.map(a => {
    const topic = a.topic ?? game.mode;
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.className = 'secondary small';
    button.textContent = `${a.topic ? `${names[topic]}: ` : ''}${byCode.get(a.target).name}`;
    button.addEventListener('click', () => showCountry(a.target, true, { scrollToMap: true }));
    const text = document.createElement('span');
    const target = byCode.get(a.target);
    text.textContent = topic === 'population'
      ? `Deine Antwort: ${populationLabel(a.selectedPopulation)} · Richtig: ${populationLabel(roundedPopulation(target.population))} Einwohner (${target.populationYear})`
      : topic === 'mystery' ? `${a.gaveUp ? 'Aufgelöst' : 'Nicht gelöst'} · ${a.clues}/5 Hinweise · Versuche: ${a.guesses.map(code => byCode.get(code).name).join(', ') || 'keine'} · Richtig: ${target.name}`
      : `Deine Antwort: ${byCode.get(a.selected).name} · Richtig: ${target.name}`;
    if (topic === 'capitals') text.textContent += ` · Hauptstadt / Regierungssitz: ${byCode.get(a.target).capitals.join(' · ')}`;
    if (topic === 'flags') {
      const flag = document.createElement('img');
      flag.className = 'mistakeFlag';
      flag.src = byCode.get(a.target).flag;
      flag.alt = `Flagge von ${byCode.get(a.target).name}`;
      li.append(flag);
    }
    li.append(button, text);
    if (topic === 'mystery') {
      const clues = document.createElement('ol');
      for (const label of mysteryClueLabels(target).slice(0, a.clues)) {
        const clue = document.createElement('li'); clue.textContent = label; clues.append(clue);
      }
      if (a.clues === 5) {
        const flag = document.createElement('img'); flag.src = target.flag; flag.alt = `Flagge von ${target.name}`; flag.className = 'mistakeFlag';
        clues.lastElementChild.append(flag);
      }
      li.append(clues);
    }
    return li;
  }));
  $('retry').hidden = correction || !wrong.length;
  const retryCount = game.mode === 'sprint' ? Math.min(10, new Set(wrong.map(a => `${a.topic}:${a.target}`)).size) : wrong.length;
  $('retry').textContent = `Fehler wiederholen (${retryCount})`;
  $('perfect').hidden = Boolean(wrong.length);
  $('perfect').textContent = correction ? 'In dieser Runde alles richtig!' : 'Alles richtig!';
  if (game.mode === 'sprint') {
    $('resultTitle').textContent = `${game.points} Punkte`;
    $('resultMessage').textContent = `${score(game)} von ${game.answers.length} richtig · Genauigkeit: ${game.answers.length ? Math.round(score(game) / game.answers.length * 100) : 0} % · Längste Serie: ${game.longestStreak}`;
    $('perfect').hidden = !game.answers.length || Boolean(wrong.length);
    $('newRound').textContent = 'Erneut spielen';
  }
  if (game.mode === 'mystery' && !game.practice) {
    $('resultTitle').textContent = `Serie: ${game.streak} Länder`;
    $('resultMessage').textContent = `${game.points} Punkte · ${game.streak} Länder gelöst. Die Serie ist beendet.`;
    const labels = { first: 'Erster Rekord', improved: 'Neuer Rekord', tied: 'Rekord eingestellt', lower: 'Dein Rekord' };
    $('highscoreResult').textContent = roundRecord ? `${labels[roundRecord.kind]}: Serie ${roundRecord.best}` : '';
    $('newRound').textContent = 'Erneut spielen';
  }
  if (game.practice && !correction && !wrong.length) $('resultMessage').textContent = 'Alle Fehler geschafft!';
}

function launch() {
  $('modeCards').hidden = true;
  $('changeMode').hidden = false;
  if (matchMedia('(max-width: 1099px)').matches) $('settings').open = false;
  sizeSidebar();
}

function startRound(practiceGame = null) {
  const references = mode === 'correction' ? savedMistakes.selectQuestions() : null;
  if (!practiceGame && references && !references.length) { refreshReviews(); return; }
  stopSprint();
  cancelAdvance();
  launch();
  game = mode === 'mystery' && !practiceGame ? createMystery(eligibleCountries(countries, effectiveRegion())) : mode === 'sprint' ? createSprint(eligibleCountries(countries, effectiveRegion()), eligibleCountries(rivers, effectiveRegion()), eligibleCountries(mountains, effectiveRegion()), { marine: effectiveRegion() === 'Welt' ? marine : [], lake: eligibleCountries(lakes, effectiveRegion()), city: eligibleCountries(cities, effectiveRegion()) }) : mode === 'correction' ? practiceGame || createCorrectionGame(countries, references, Math.random, rivers, mountains, extraPools)
    : practiceGame || (mode === 'mixed'
      ? createMixedGame(eligibleCountries(countries, $('continent').value), eligibleCountries(rivers, $('continent').value), Number($('count').value), Math.random, eligibleCountries(mountains, $('continent').value), { marine: $('continent').value === 'Welt' ? marine : [], lake: eligibleCountries(lakes, $('continent').value), city: eligibleCountries(cities, $('continent').value) })
      : createGame(questionPool(mode, $('continent').value), Number($('count').value), Math.random, false, mode));
  game.mode = mode;
  game.region = effectiveRegion();
  roundRecord = null;
  closeInfo();
  focusRegion();
  renderQuestion();
  renderMap();
  revealMap({ forQuestion: true });
  if (mode === 'sprint') {
    updateSprint();
    sprintTimer = window.setInterval(updateSprint, 50);
  }
}

function chooseMode(nextMode) {
  $('modeDialog').close();
  if (mode === nextMode) return;
  cancelAdvance();
  stopSprint();
  mode = nextMode;
  game = null;
  $('modeName').textContent = names[mode];
  document.querySelectorAll('.modeCard').forEach(el => {
    el.classList.toggle('selected', el.dataset.mode === mode);
    el.setAttribute('aria-pressed', String(el.dataset.mode === mode));
  });
  $('countField').hidden = ['learn', 'correction', 'sprint', 'mystery'].includes(mode);
  $('regionField').hidden = ['correction', 'marine'].includes(mode);
  $('autoLabel').hidden = ['learn', 'sprint', 'mystery'].includes(mode);
  $('start').textContent = mode === 'learn' ? 'Karte erkunden' : mode === 'correction' ? 'Übung starten' : mode === 'sprint' ? 'Sprint starten' : 'Quiz starten';
  closeInfo();
  updateCounts();
  focusRegion();
  renderQuestion();
  renderMap();
}

function selectCountry(code) {
  if (isRiverView() || isMountainView() || isCityView() || waterTopic()) return;
  if (questionTopic(game) === 'population') {
    if (game.answers[game.index]) showCountry(code);
    return;
  }
  if (questionTopic(game) === 'mystery') {
    if (game.answers[game.index]) { showCountry(code); return; }
    submitMystery(code);
    return;
  }
  const submitted = answer(game, code, validCodes);
  if (submitted) handleAnswer();
  else showCountry(code);
}

function selectWater(code) {
  const topic = waterTopic();
  if (!topic || !extraPools[topic].some(q => q.code === code)) return;
  if (answer(game, code, new Set(extraPools[topic].map(q => q.code)))) handleAnswer();
  else showCountry(code);
}

function selectRiver(code) {
  if (!isRiverView() || !riverCodes.has(code)) return;
  if (answer(game, code, riverCodes)) handleAnswer();
  else showRiver(byCode.get(code));
}

function selectCity(code) {
  if (!isCityView() || !cityCodes.has(code)) return;
  if (answer(game, code, cityCodes)) handleAnswer();
  else showCountry(code);
}

function selectMountain(code) {
  if (!isMountainView() || !mountainCodes.has(code)) return;
  if (answer(game, code, mountainCodes)) handleAnswer();
  else showCountry(code);
}

function handleAnswer() {
  learningProgress.recordAnswer(game);
  const population = questionTopic(game) === 'population';
  const progress = savedMistakes.recordAnswer(game);
  game.correctionMessage = !progress ? '' : progress.transition === 'scheduled'
    ? `Fehler korrigiert! Wiederholung am ${reviewDate.format(progress.dueAt)}.`
    : progress.transition === 'reviewed'
      ? `Wiederholung geschafft! Nächster Termin: ${reviewDate.format(progress.dueAt)}.`
      : progress.transition === 'graduated' ? 'Geschafft! Aus der Wiederholungsliste entfernt.'
        : progress.streak === 1 ? '1 von 2 richtig'
          : progress.transition === 'reopened' ? 'Erneut üben: 0 von 2 richtig.' : '';
  if (game.mode === 'correction') {
    if (progress?.cleared) game.clearedCount++;
    if (['reviewed', 'graduated'].includes(progress?.transition)) game.reviewedCount++;
    if (progress?.transition === 'graduated') game.graduatedCount++;
  }
  if (game.mode === 'mystery' && !game.practice && game.phase === 'failed') {
    game.finished = true;
    roundRecord = mysteryRecords.record(game);
    learningProgress.recordCompletedRound(game);
    renderQuestion(); renderMap(); renderResults();
    showCountry(game.answers.at(-1).target, false, { scrollInfo: false });
    $('results').scrollIntoView({ block: 'nearest' });
    $('newRound').focus({ preventScroll: true });
    return;
  }
  renderQuestion();
  if (questionTopic(game) === 'mystery') {
    showCountry(currentQuestion(game).code, false, { scrollInfo: false });
    if (game.mode === 'mystery' && !game.practice) advanceTimer = window.setTimeout(advanceQuestion, MYSTERY_REVEAL_MS);
    return;
  }
  if (game.mode === 'sprint') {
    renderMap();
    updateSprint();
    return;
  }
  if (population) {
    selectedCode = currentQuestion(game).code;
    renderMap();
    $('next').focus({ preventScroll: true });
  } else showCountry(currentQuestion(game).code, true);
  if (game.answers[game.index].correct && $('autoNext').checked) {
    advanceTimer = window.setTimeout(advanceQuestion, 1600);
  }
}

function cancelAdvance() {
  window.clearTimeout(advanceTimer);
  advanceTimer = null;
}

function advanceQuestion() {
  if (game?.mode === 'sprint') return;
  cancelAdvance();
  if (game?.mode === 'mystery' && !game.practice) {
    if (!game.nextCountry()) return;
  } else if (!nextQuestion(game)) return;
  if (game.finished) {
    roundRecord = highscores.recordCompletedRound(game);
    learningProgress.recordCompletedRound(game);
  }
  closeInfo();
  renderQuestion();
  renderMap();
  if (game.finished) {
    renderResults();
    $('results').scrollIntoView({ block: 'nearest' });
    $('newRound').focus({ preventScroll: true });
  } else {
    $('questionBar').focus({ preventScroll: true });
    revealMap({ forQuestion: true });
  }
}

function stopSprint() {
  window.clearInterval(sprintTimer);
  sprintTimer = null;
}

function updateSprint() {
  if (game?.mode !== 'sprint') return;
  const phase = game.phase, index = game.index;
  game.tick();
  $('sprintTime').textContent = game.phase === 'countdown' ? `Start in ${game.remaining()}` : `${game.remaining()} s`;
  $('sprintPoints').textContent = `${game.points} Punkte`;
  $('sprintStreak').textContent = `Serie: ${game.streak}`;
  if (game.finished) {
    if (sprintTimer === null) return;
    stopSprint();
    roundRecord = sprintRecords.record(game);
    learningProgress.recordCompletedRound(game);
    closeInfo();
    renderQuestion();
    renderResults();
    $('results').scrollIntoView({ block: 'nearest' });
    $('newRound').focus({ preventScroll: true });
  } else if (phase !== game.phase || index !== game.index) {
    closeInfo();
    renderQuestion();
    renderMap();
    if (game.phase === 'playing') {
      $('questionBar').focus({ preventScroll: true });
      revealMap({ forQuestion: true });
    }
  }
}

function refreshReviews() {
  if (document.hidden) return;
  if (mode === 'correction' && (!game || game.finished)) {
    renderQuestion();
    if (game?.finished) renderCorrectionSummary();
  } else renderMistakes();
}

async function initialize() {
  const responses = await Promise.all([fetch('assets/data/countries.json'), fetch('world.svg'), fetch('assets/data/rivers.json'), fetch('assets/data/mountains.json'), fetch('assets/data/marine.json'), fetch('assets/data/lake.json'), fetch('assets/data/cities.json')]);
  if (responses.some(r => !r.ok)) throw new Error('Lokale Kartendaten konnten nicht geladen werden.');
  countries = await responses[0].json();
  rivers = await responses[2].json();
  riverCodes = new Set(rivers.map(r => r.code));
  mountains = await responses[3].json();
  mountainCodes = new Set(mountains.map(m => m.code));
  marine = await responses[4].json();
  lakes = await responses[5].json();
  cities = await responses[6].json();
  cityCodes = new Set(cities.map(c => c.code));
  extraPools = { marine, lake: lakes, city: cities };
  sprintRecords = createSprintRecords();
  mysteryRecords = createMysteryRecords();
  highscores = createHighscores(countries, undefined, rivers, mountains, extraPools);
  savedMistakes = createMistakes(countries, undefined, rivers, mountains, Date.now, extraPools);
  setupRecordReset();
  byCode = new Map([...countries, ...rivers, ...mountains, ...marine, ...lakes, ...cities].map(c => [c.code, c]));
  learningProgress = createProgress(countries, undefined, rivers, mountains, Date.now, extraPools);
  setupProgressView({ progress: learningProgress, savedMistakes, targets: byCode, names, cancelAdvance,
    isActive: () => Boolean(game && !game.finished), chooseCorrection: () => chooseMode('correction') });
  validCodes = new Set(countries.map(c => c.code));
  const documentSvg = new DOMParser().parseFromString(await responses[1].text(), 'image/svg+xml');
  if (documentSvg.querySelector('parsererror')) throw new Error('Die Kartendatei ist ungültig.');
  svg = document.importNode(documentSvg.documentElement, true);
  $('mapHost').replaceChildren(svg);
  for (const el of svg.querySelectorAll('[data-country]')) {
    const c = byCode.get(el.dataset.country);
    el.dataset.anchorX = c.anchor[0];
    el.dataset.anchorY = c.anchor[1];
  }
  // Keep small-country markers at a usable screen size at every zoom level.
  svg.addEventListener('viewchange', ({ detail }) => {
    const rect = svg.getBoundingClientRect();
    const unit = detail.width / Math.max(rect.width, 1);
    svg.querySelectorAll('.city-hit').forEach(el => el.setAttribute('r', 12 * unit));
    svg.querySelectorAll('.city-dot').forEach(el => el.setAttribute('r', 4 * unit));
    svg.querySelectorAll('.lake-hit').forEach(el => el.setAttribute('r', 12 * unit));
    svg.querySelectorAll('.lake-dot').forEach(el => el.setAttribute('r', 3.5 * unit));
    svg.querySelectorAll('.marker-hit').forEach(el => el.setAttribute('r', 12 * unit));
    svg.querySelectorAll('.marker-dot').forEach(el => el.setAttribute('r', 3.5 * unit));
    svg.querySelectorAll('.mountain-hit').forEach(el => el.setAttribute('r', 12 * unit));
    svg.querySelectorAll('.mountain-symbol').forEach(el => el.setAttribute('transform', `scale(${unit})`));
  });
  zoom = createMapZoom({ svg, host: $('mapHost'), zoomIn: $('zoomIn'), zoomOut: $('zoomOut'), resetButton: $('resetMap'), percentage: $('zoomPercentage') });
  $('mapHost').addEventListener('click', event => {
    const city = event.target.closest('[data-city]');
    if (city) {
      if (isCityView()) selectCity(event.detail ? nearestCity(svg, event.clientX, event.clientY, city).dataset.city : city.dataset.city);
      return;
    }
    const water = event.target.closest('[data-marine], [data-lake]');
    if (water) {
      const target = event.detail && event.target.classList.contains('lake-hit') ? nearestLake(svg, event.clientX, event.clientY, water) : water;
      selectWater(target.dataset.marine ?? target.dataset.lake);
      return;
    }
    const mountain = event.target.closest('[data-mountain]');
    if (mountain) {
      if (isMountainView()) selectMountain(event.detail ? nearestMountain(svg, event.clientX, event.clientY, mountain).dataset.mountain : mountain.dataset.mountain);
      return;
    }
    const river = event.target.closest('[data-river]');
    if (river) {
      if (isRiverView()) selectRiver(event.detail ? nearestRiver(svg, event.clientX, event.clientY, river).dataset.river : river.dataset.river);
      return;
    }
    const feature = event.target.closest('[data-country]');
    if (feature) selectCountry(feature.dataset.country);
  });
  $('mapHost').addEventListener('keydown', event => {
    const feature = event.target.closest('[data-country], [data-river], [data-mountain], [data-marine], [data-lake], [data-city]');
    if (feature && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      feature.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });
  $('mysteryHint').addEventListener('click', () => { if (revealMysteryClue(game)) renderMystery(); });
  $('mysteryGiveUp').addEventListener('click', () => submitMystery(null, true));
  $('questionFlag').addEventListener('error', () => { $('questionFlag').hidden = true; $('questionFlagFallback').hidden = false; });
  $('flag').addEventListener('error', () => { $('flag').hidden = true; $('flagFallback').hidden = false; });
  document.querySelectorAll('[data-mode]').forEach(el => el.addEventListener('click', () => chooseMode(el.dataset.mode)));
  $('changeMode').addEventListener('click', () => {
    for (const button of document.querySelectorAll('.dialogModes button')) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    $('modeDialog').showModal();
  });
  $('closeDialog').addEventListener('click', () => $('modeDialog').close());
  $('closeInfo').addEventListener('click', () => {
    closeInfo();
    $('mapHost').focus({ preventScroll: true });
  });
  $('start').addEventListener('click', () => {
    if (mode !== 'learn') startRound();
    else { launch(); focusRegion(); }
  });
  $('restart').addEventListener('click', () => startRound(mode !== 'correction' && game.practice ? createGame(game.questions, game.questions.length, Math.random, true, mode) : null));
  $('newRound').addEventListener('click', () => startRound());
  $('retry').addEventListener('click', () => {
    if (game.mode === 'mystery') {
      const refs = [{ topic: 'mystery', code: game.answers.at(-1).target }];
      chooseMode('correction');
      startRound(createCorrectionGame(countries, refs, Math.random, rivers, mountains, extraPools));
      return;
    }
    if (game.mode === 'sprint') {
      const refs = [...new Map(mistakes(game).map(a => [`${a.topic}:${a.target}`, { topic: a.topic, code: a.target }])).values()].slice(0, 10);
      chooseMode('correction');
      startRound(createCorrectionGame(countries, refs, Math.random, rivers, mountains, extraPools));
      return;
    }
    const practice = retryGame(game); if (practice) startRound(practice); });
  $('next').addEventListener('click', advanceQuestion);
  $('autoNext').addEventListener('change', () => {
    if (!$('autoNext').checked) cancelAdvance();
  });
  $('questionBar').tabIndex = -1;
  $('continent').addEventListener('change', () => { stopSprint(); cancelAdvance(); game = null; closeInfo(); updateCounts(); focusRegion(); renderQuestion(); renderMap(); });
  $('count').addEventListener('change', () => {
    cancelAdvance();
    if (game && !game.finished) { game = null; closeInfo(); renderQuestion(); renderMap(); }
    renderRecords();
  });
  updateCounts();
  renderRecords();
  renderMistakes();
  renderMap();
  sizeSidebar();
  const mobileMapObserver = new ResizeObserver(sizeMobileMap);
  for (const element of [$('questionBar'), document.querySelector('.mapHeader'), document.querySelector('.mapToolbar')]) {
    mobileMapObserver.observe(element);
  }
  sizeMobileMap();
  window.addEventListener('resize', sizeMobileMap);
  window.visualViewport?.addEventListener('resize', sizeMobileMap);
  window.addEventListener('resize', sizeSidebar);
  window.addEventListener('scroll', sizeSidebar, { passive: true });
  $('mapHost').setAttribute('aria-busy', 'false');
  document.addEventListener('visibilitychange', () => { updateSprint(); refreshReviews(); });
  window.setInterval(refreshReviews, 60_000);
}

// Avoid an apparent working start button before local content is ready.
$('start').disabled = true;
document.querySelectorAll('[data-mode]').forEach(el => { el.disabled = true; });
initialize().then(() => {
  $('start').disabled = false;
  document.querySelectorAll('[data-mode]').forEach(el => { el.disabled = false; });
}).catch(error => {
  $('mapHost').setAttribute('aria-busy', 'false');
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.textContent = 'Die Weltkarte konnte nicht geladen werden. Bitte lade die Seite neu. Starte die App über einen Webserver (npm run serve:dist).';
  $('mapHost').replaceChildren(message);
  console.error(error);
});
