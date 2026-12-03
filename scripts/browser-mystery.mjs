import assert from 'node:assert/strict';

// Exercise controller/view integration, including cancellation through the progress dialog.
export async function checkMysteryRound({ evaluate, click }) {
  await click('[data-mode="mystery"]');
  await click('#start');
  assert.equal(await evaluate(`document.querySelector('#mysteryClues').children.length`), 1);
  assert.equal(await evaluate(`document.querySelector('#countryInfo').hidden`), true);
  for (let i = 0; i < 4; i++) await click('#mysteryHint');
  await evaluate(`(async () => {
    const countries = await (await fetch('assets/data/countries.json')).json();
    const flag = document.querySelector('#mysteryClues img').getAttribute('src');
    const target = countries.find(c => c.flag === flag);
    document.querySelector('[data-country="' + target.code + '"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  })()`);
  assert.match(await evaluate(`document.querySelector('#mysteryStats').textContent`), /Serie: 1/);
  assert.equal(await evaluate(`document.querySelector('#countryInfo').hidden`), false);
  await click('#openProgress');
  await evaluate('new Promise(resolve => setTimeout(resolve, 1300))');
  assert.equal(await evaluate(`document.querySelector('#mysteryClues').children.length`), 5, 'Progress dialog cancels automatic continuation');
  assert.equal(await evaluate(`document.querySelector('#progressCorrect').disabled`), true);
  await click('#closeProgress');
  await click('#next');
  assert.equal(await evaluate(`document.querySelector('#mysteryClues').children.length`), 1);
  await click('#mysteryGiveUp');
  assert.match(await evaluate(`document.querySelector('#resultTitle').textContent`), /Serie: 1/);
  const record = await evaluate(`localStorage.getItem('worldQuizMysteryRecords')`);
  assert.ok(JSON.parse(record).records.Welt >= 1);
  await click('#retry');
  assert.equal(await evaluate(`document.querySelector('#modeName').textContent`), 'Fehler & Wiederholen');
  for (let i = 0; i < 4; i++) await click('#mysteryHint');
  await evaluate(`(async () => {
    const countries = await (await fetch('assets/data/countries.json')).json();
    const flag = document.querySelector('#mysteryClues img').getAttribute('src');
    const target = countries.find(c => c.flag === flag);
    document.querySelector('[data-country="' + target.code + '"]').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
  })()`);
  await click('#next');
  assert.equal(await evaluate(`document.querySelector('#results').hidden`), false);
  assert.equal(await evaluate(`localStorage.getItem('worldQuizMysteryRecords')`), record, 'Practice preserves the streak record');
}
