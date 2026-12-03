import { score, mistakes, roundedPopulation } from './game.js';
import { highscoreMessage } from './highscores.js';
import { sprintRecordLabel } from './sprint.js';
import { MODE_NAMES as names } from './topics.js';
import { populationLabel, mysteryClueLabels } from './view-format.js';

export function createResultsView({ getState, reviewCounts, practiceAvailable, nextReview, showCountry }) {
  const $ = id => document.getElementById(id);
  function renderCorrectionSummary() {
    const { game } = getState();
    const correction = game.mode === 'correction';
    $('correctionSummary').textContent = correction ? `${game.clearedCount} Fragen korrigiert. ${game.reviewedCount} erfolgreiche Wiederholungen, davon ${game.graduatedCount} abgeschlossen und aus der Liste entfernt. ${reviewCounts()}.${practiceAvailable() ? '' : ` ${nextReview()}`}` : '';
  }

  function renderResults() {
    const { game, roundRecord, byCode } = getState();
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

  return { renderCorrectionSummary, renderResults };
}
