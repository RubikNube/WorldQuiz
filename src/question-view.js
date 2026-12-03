import { currentQuestion, questionTopic, roundedPopulation, score } from './game.js';
import { MODE_NAMES as names } from './topics.js';
import { populationLabel, mysteryClueLabels } from './view-format.js';

export function createQuestionView({ getState, renderRecords, renderMistakes, practiceAvailable, nextReview, submitPopulation }) {
  const $ = id => document.getElementById(id);
  function renderQuestion() {
    const { game, mode, byCode } = getState();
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
          submitPopulation(value);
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

  function renderMystery() {
    const { game } = getState();
    const c = currentQuestion(game), state = game.mystery, response = game.answers[game.index];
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

  return { renderQuestion, renderMystery };
}
