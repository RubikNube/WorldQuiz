// Run against a disposable Chromium profile, as described in browser-smoke.mjs.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const base = process.argv[2] || 'http://localhost:8000/';
const debuggerUrl = process.argv[3] || 'http://127.0.0.1:9223';
const targets = await (await fetch(`${debuggerUrl}/json`)).json();
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }));
let serial = 0;
const pending = new Map(), exceptions = [];
ws.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const task = pending.get(message.id); pending.delete(message.id);
    if (message.error) task.reject(Error(message.error.message)); else task.resolve(message.result);
  }
  if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails);
});
const cdp = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++serial; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const wait = async expression => {
  for (let i = 0; i < 100; i++) {
    if (await evaluate(expression)) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw Error(`Timed out: ${expression}`);
};
try {
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Storage.clearDataForOrigin', { origin: new URL(base).origin, storageTypes: 'all' });
  await cdp('Page.navigate', { url: 'about:blank' });
  await wait(`location.href === 'about:blank'`);
  await evaluate('window.beforeSprintNavigation=true');
  await cdp('Page.navigate', { url: base });
  await wait('!window.beforeSprintNavigation');
  await wait(`document.querySelector('#mapHost svg') && document.querySelector('[data-mode="sprint"]')?.disabled === false`);
  await evaluate(`localStorage.clear(); window.sprintOffset=0; const realNow=Date.now.bind(Date); Date.now=()=>realNow()+window.sprintOffset;
    document.querySelector('[data-mode="sprint"]').click(); document.querySelector('#start').click();`);
  assert.equal(await evaluate(`document.querySelector('#countField').hidden && document.querySelector('#autoLabel').hidden`), true);
  assert.match(await evaluate(`document.querySelector('#sprintTime').textContent`), /Start in/);
  await evaluate(`window.sprintOffset+=3000`);
  await wait(`document.querySelector('#question strong') || !document.querySelector('#questionFlagFrame').hidden`);
  const topics = new Set();
  for (let i = 0; i < 9; i++) {
    const topic = await evaluate(`document.querySelector('#questionTopic').textContent`); topics.add(topic);
    const correct = i !== 0;
    await evaluate(`(async()=>{
      const files=['countries','rivers','mountains','marine','lake','cities'];
      const pools=await Promise.all(files.map(f=>fetch('assets/data/'+f+'.json').then(r=>r.json())));
      const name=document.querySelector('#question strong')?.textContent;
      const flag=document.querySelector('#questionFlagFrame').hidden?null:document.querySelector('#questionFlag').getAttribute('src');
      const population=!document.querySelector('#populationChoices').hidden;
      const topic=document.querySelector('#questionTopic').textContent;
      const pool=topic.includes('FLÜSSE')?pools[1]:topic.includes('BERGE')?pools[2]:topic.includes('OZEANE')?pools[3]:topic.includes('SEEN')?pools[4]:topic.includes('BERÜHMTE STÄDTE')?pools[5]:pools[0];
      let q=pool.find(q=>flag?q.flag===flag:topic.includes('HAUPTSTÄDTE')?q.capitals?.join(' · ')===name:q.name===name);
      if(!q) throw Error('Cannot identify question '+name);
      if(population){
        const value=Math.max(1,Number(q.population.toPrecision(2)));
        [...document.querySelectorAll('[data-population]')].find(b=>(Number(b.dataset.population)===value)===${correct}).click();
      } else {
        let selector=q.code.startsWith('river-')?'river':q.code.startsWith('mountain-')?'mountain':q.code.startsWith('marine-')?'marine':q.code.startsWith('lake-')?'lake':q.code.startsWith('city-')?'city':'country';
        const nodes=[...document.querySelectorAll('[data-'+selector+']')];
        const el=nodes.find(el=>(el.getAttribute('data-'+selector)===q.code)===${correct});
        el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
      }
    })()`);
    await wait(`document.querySelector('#feedback').textContent.length > 0`);
    assert.equal(await evaluate(`document.querySelector('#countryInfo').hidden && document.querySelector('#next').hidden`), true);
    await evaluate(`window.sprintOffset+=${correct ? 650 : 1250}`);
    await wait(`document.querySelector('#feedback').textContent === ''`);
  }
  assert.equal(topics.size, 9);
  await evaluate(`window.sprintOffset+=90000`);
  await wait(`!document.querySelector('#results').hidden`);
  assert.match(await evaluate(`document.querySelector('#resultMessage').textContent`), /8 von 9 richtig/);
  const record = await evaluate(`JSON.parse(localStorage.getItem('worldQuizSprintRecords')).records.Welt`);
  assert.deepEqual(record, { points: 1350, correct: 8, wrong: 1 });
  assert.match(await evaluate(`document.querySelector('#highscoreResult').textContent`), /1350 Punkte · 8 richtig · 1 falsch/);
  await evaluate(`document.querySelector('#retry').click()`);
  await wait(`document.querySelector('#modeName').textContent === 'Fehler & Wiederholen'`);
  assert.equal(await evaluate(`document.querySelector('#sprintStats').hidden`), true);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await evaluate(`document.querySelector('[data-mode="sprint"]').click(); document.querySelector('#start').click();`);
  await evaluate(`window.sprintOffset+=3000`);
  await wait(`document.querySelector('#sprintTime').textContent.includes(' s')`);
  assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true);
  const screenshot = await cdp('Page.captureScreenshot', { format: 'png' });
  await writeFile('/tmp/worldquiz-sprint-mobile.png', Buffer.from(screenshot.data, 'base64'));
  // Abandoning a sprint must stop callbacks and leave the existing record intact.
  await evaluate(`document.querySelector('[data-mode="quiz"]').click(); window.sprintOffset+=100000;`);
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(await evaluate(`document.querySelector('#results').hidden`), true);
  assert.deepEqual(await evaluate(`JSON.parse(localStorage.getItem('worldQuizSprintRecords')).records.Welt`), record);
  await cdp('Emulation.clearDeviceMetricsOverride');
  await cdp('Page.reload', { ignoreCache: true });
  await wait(`document.querySelector('#mapHost svg') && document.querySelector('[data-mode="sprint"]')?.disabled === false`);
  assert.match(await evaluate(`document.querySelector('[data-mode-best="sprint"]').textContent`), /1350 Punkte · 8 richtig · 1 falsch/);
  await evaluate(`document.querySelector('[data-mode="sprint"]').click(); document.querySelector('#resetRecords').click(); document.querySelector('#resetRecordsForm').requestSubmit();`);
  assert.deepEqual(await evaluate(`JSON.parse(localStorage.getItem('worldQuizSprintRecords')).records`), {});
  await wait(`document.querySelector('#offlineStatus').textContent.includes('Offline verfügbar')`);
  await cdp('Network.enable');
  await cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await cdp('Page.reload');
  await wait(`document.querySelector('#mapHost svg') && document.querySelector('[data-mode="sprint"]')?.disabled === false`);
  await evaluate(`document.querySelector('[data-mode="sprint"]').click(); document.querySelector('#start').click();`);
  await wait(`document.querySelector('#sprintTime').textContent.includes(' s')`);
  assert.equal(exceptions.length, 0, JSON.stringify(exceptions));
  console.log('Sprint browser checks passed: nine topics, scoring, practice, mobile, cancellation, records, reset and offline restart.');
} catch (error) {
  console.error(JSON.stringify(exceptions));
  console.error(await evaluate(`({mode:document.querySelector('#modeName').textContent, question:document.querySelector('#question').textContent, start:document.querySelector('#start').outerHTML, stats:document.querySelector('#sprintStats').outerHTML})`));
  throw error;
} finally {
  await cdp('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }).catch(() => {});
  await cdp('Emulation.clearDeviceMetricsOverride').catch(() => {});
  ws.close();
}
