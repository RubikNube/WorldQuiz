import { createMysteryRecords } from './mystery.js';
import { createSprintRecords, sprintRecordLabel } from './sprint.js';
import { createMistakes } from './mistakes.js';
import { createProgress } from './progress.js';
import { setupProgressView } from './progress-view.js';
import { createHighscores } from './highscores.js';
import { allowedCounts, createGame, createCorrectionGame, questionTopic, currentQuestion, mistakes, retryGame } from './game.js';
import { MODE_NAMES as names } from './topics.js';
import { createTopicCatalog } from './topic-catalog.js';
import { createSession } from './session.js';
import { createMapView } from './map-view.js';
import { createFeatureView } from './feature-view.js';
import { createQuestionView } from './question-view.js';
import { createResultsView } from './results-view.js';
import { reviewDate } from './view-format.js';

const $ = id => document.getElementById(id);
let catalog, session, mapView, featureView, questionView, resultsView, byCode;
// Read-only projection of controller state for the browser event handlers.
let mode = 'learn', game = null, roundRecord = null;
let selectedCode = null, resetTarget = null;
let savedMistakes, learningProgress, highscores, sprintRecords, mysteryRecords;
const getState = () => ({ ...session.state, byCode, selectedCode });
const renderMap = () => mapView?.renderMap();
const focusRegion = () => mapView.focusRegion();
const renderQuestion = () => questionView.renderQuestion();
const renderMystery = () => questionView.renderMystery();
const renderResults = () => resultsView.renderResults();
const renderCorrectionSummary = () => resultsView.renderCorrectionSummary();
const showCountry = (...args) => featureView.showCountry(...args);
const cancelAdvance = () => session.cancelAdvance();

const practiceAvailable = () => savedMistakes.count + savedMistakes.dueCount > 0;
const reviewCounts = () => `${savedMistakes.count} offene Fehler · ${savedMistakes.dueCount} Wiederholungen fällig`;
const nextReview = () => savedMistakes.nextDueAt === null
  ? 'Noch keine Wiederholungen geplant. Spiele ein Quiz, um schwierige Fragen zu sammeln.'
  : `Nächste Wiederholung am ${reviewDate.format(savedMistakes.nextDueAt)}.`;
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
  featureView.showMountainPhoto();
  featureView.showCityPhoto();
  selectedCode = null;
  renderMap();
}

function effectiveRegion(topic = mode) {
  return catalog.effectiveRegion(topic, session.state.region);
}

function questionPool(topic, region) {
  return catalog.pool(topic, region);
}

function updateCounts() {
  const pool = questionPool(mode, $('continent').value);
  const noun = ['mixed', 'sprint'].includes(mode) ? 'Ziele' : catalog.definition(mode)?.noun ?? 'Länder';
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
  $('highscores').hidden = !(catalog.definition(mode) || ['mixed', 'sprint'].includes(mode));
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

function correctionMessage(progress) {
  return !progress ? '' : progress.transition === 'scheduled'
    ? `Fehler korrigiert! Wiederholung am ${reviewDate.format(progress.dueAt)}.`
    : progress.transition === 'reviewed' ? `Wiederholung geschafft! Nächster Termin: ${reviewDate.format(progress.dueAt)}.`
      : progress.transition === 'graduated' ? 'Geschafft! Aus der Wiederholungsliste entfernt.'
        : progress.streak === 1 ? '1 von 2 richtig'
          : progress.transition === 'reopened' ? 'Erneut üben: 0 von 2 richtig.' : '';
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
    ? correctionMessage(game.correction) : '';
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
      session.clearRecord();
      $('highscoreResult').textContent = '';
    }
    renderRecords();
    $('resetRecordsStatus').textContent = all ? 'Alle Rekorde zurückgesetzt.' : 'Rekord zurückgesetzt.';
    $('resetRecordsDialog').close();
  });
}

function launch() {
  $('modeCards').hidden = true;
  $('changeMode').hidden = false;
  if (matchMedia('(max-width: 1099px)').matches) $('settings').open = false;
  sizeSidebar();
}

function startRound(practiceGame = null) {
  session.configure({ mode, region: $('continent').value, count: Number($('count').value) });
  if (!session.start({ practiceGame })) { refreshReviews(); return; }
  launch();
  closeInfo();
  focusRegion();
  renderQuestion();
  renderMap();
  revealMap({ forQuestion: true });
}

function chooseMode(nextMode) {
  $('modeDialog').close();
  if (mode === nextMode) return;
  session.configure({ mode: nextMode });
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
  if (questionTopic(game) === 'population') {
    if (game.answers[game.index]) showCountry(code);
    return;
  }
  if (questionTopic(game) === 'mystery') {
    if (game.answers[game.index]) { showCountry(code); return; }
    submitMystery(code);
    return;
  }
  submitSelection(code);
}

function submitSelection(value) {
  if (session.submit(value, { autoNext: $('autoNext').checked })) handleAnswer();
  else if (typeof value === 'string') showCountry(value);
}

function submitMystery(code, giveUp = false) {
  const result = session.submit(code, { giveUp });
  if (result === 'resolved') handleAnswer();
  else if (result === 'clue') {
    renderMystery(); renderMap();
    $('feedback').className = 'bad';
    $('feedback').textContent = `${byCode.get(code).name} ist es nicht. Ein weiterer Hinweis ist aufgedeckt.`;
  }
}

function handleAnswer() {
  const population = questionTopic(game) === 'population';
  if (game.mode === 'mystery' && !game.practice && game.phase === 'failed') {
    renderQuestion(); renderMap(); renderResults();
    showCountry(game.answers.at(-1).target, false, { scrollInfo: false });
    $('results').scrollIntoView({ block: 'nearest' });
    $('newRound').focus({ preventScroll: true });
    return;
  }
  renderQuestion();
  if (questionTopic(game) === 'mystery') {
    showCountry(currentQuestion(game).code, false, { scrollInfo: false });
    return;
  }
  if (game.mode === 'sprint') {
    renderMap();
    session.tick();
    return;
  }
  if (population) {
    selectedCode = currentQuestion(game).code;
    renderMap();
    $('next').focus({ preventScroll: true });
  } else showCountry(currentQuestion(game).code, true);
}

function advanceQuestion() { session.advance(); }

function renderAdvance() {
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

function updateSprint(changed) {
  if (game?.mode !== 'sprint') return;
  $('sprintTime').textContent = game.phase === 'countdown' ? `Start in ${game.remaining()}` : `${game.remaining()} s`;
  $('sprintPoints').textContent = `${game.points} Punkte`;
  $('sprintStreak').textContent = `Serie: ${game.streak}`;
  if (game.finished) {
    closeInfo();
    renderQuestion();
    renderResults();
    $('results').scrollIntoView({ block: 'nearest' });
    $('newRound').focus({ preventScroll: true });
  } else if (changed) {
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
  const [countries, rivers, mountains, marine, lakes, cities] = await Promise.all([0, 2, 3, 4, 5, 6].map(i => responses[i].json()));
  catalog = createTopicCatalog({ countries, rivers, mountains, marine, lakes, cities });
  byCode = catalog.targets;
  sprintRecords = createSprintRecords();
  mysteryRecords = createMysteryRecords();
  highscores = createHighscores({ catalog });
  savedMistakes = createMistakes({ catalog });
  learningProgress = createProgress({ catalog });
  session = createSession({ catalog, progress: learningProgress, mistakes: savedMistakes, highscores, sprintRecords, mysteryRecords,
    onChange({ type, state, changed }) {
      ({ mode, game, roundRecord } = state);
      if (type === 'advanced') renderAdvance();
      if (type === 'tick') updateSprint(changed);
    },
  });
  mapView = createMapView({ svgText: await responses[1].text(), catalog, getState,
    onSelect({ kind, code }) { if (kind === 'country') selectCountry(code); else submitSelection(code); },
  });
  featureView = createFeatureView({ catalog, getState, select: code => { selectedCode = code; }, map: mapView,
    renderMap, revealMap, revealCountryInfo });
  questionView = createQuestionView({ getState, renderRecords, renderMistakes, practiceAvailable, nextReview,
    submitPopulation: submitSelection });
  resultsView = createResultsView({ getState, reviewCounts, practiceAvailable, nextReview, showCountry });
  setupRecordReset();
  setupProgressView({ topics: catalog.topics.map(t => t.id), progress: learningProgress, savedMistakes, targets: byCode, names, cancelAdvance,
    isActive: () => Boolean(game && !game.finished), chooseCorrection: () => chooseMode('correction') });
  $('mysteryHint').addEventListener('click', () => { if (session.revealClue()) renderMystery(); });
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
      startRound(createCorrectionGame({ catalog, references: refs }));
      return;
    }
    if (game.mode === 'sprint') {
      const refs = [...new Map(mistakes(game).map(a => [`${a.topic}:${a.target}`, { topic: a.topic, code: a.target }])).values()].slice(0, 10);
      chooseMode('correction');
      startRound(createCorrectionGame({ catalog, references: refs }));
      return;
    }
    const practice = retryGame(game); if (practice) startRound(practice); });
  $('next').addEventListener('click', advanceQuestion);
  $('autoNext').addEventListener('change', () => {
    if (!$('autoNext').checked) cancelAdvance();
  });
  $('questionBar').tabIndex = -1;
  $('continent').addEventListener('change', () => { session.configure({ region: $('continent').value }); closeInfo(); updateCounts(); focusRegion(); renderQuestion(); renderMap(); });
  $('count').addEventListener('change', () => {
    cancelAdvance();
    if (game && !game.finished) { session.configure({ count: Number($('count').value) }); closeInfo(); renderQuestion(); renderMap(); }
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
  document.addEventListener('visibilitychange', () => { session.tick(); refreshReviews(); });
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
