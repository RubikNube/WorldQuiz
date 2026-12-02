import assert from 'node:assert/strict';

// Run in online desktop/mobile checks and again against the offline PWA.
export async function checkWaterRounds({ evaluate, click, cdp }) {
  const choose = async (id, value) => evaluate(`(()=>{const n=document.getElementById(${JSON.stringify(id)});n.value=${JSON.stringify(value)};n.dispatchEvent(new Event('change'))})()`);
  await choose('continent', 'Europa');
  for (const topic of ['marine', 'lake']) {
    await click(`[data-mode="${topic}"]`);
    assert.equal(await evaluate(`document.querySelector('#regionField').hidden`), topic === 'marine');
    assert.equal(await evaluate(`document.querySelector('#continent').value`), 'Europa');
    await choose('count', '5');
    await evaluate(`document.querySelector('#autoNext').checked=false`);
    await click('#start');
    assert.equal(await evaluate(`document.querySelector('#worldMap').classList.contains('${topic}-mode')`), true);
    await evaluate(`document.querySelector('[data-country="de"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);
    assert.equal(await evaluate(`Number(document.querySelector('#progress').value)`), 0);
    const targets = new Set();
    for (let index = 0; index < 5; index++) {
      const target = await evaluate(`(async()=>{const pool=await(await fetch('assets/data/${topic}.json')).json();return pool.find(q=>q.name===document.querySelector('#question strong').textContent)})()`);
      assert.equal(targets.has(target.code), false); targets.add(target.code);
      const selected = index === 0 ? await evaluate(`(async()=>{const pool=await(await fetch('assets/data/${topic}.json')).json();return pool.find(q=>q.code!==${JSON.stringify(target.code)}).code})()`) : target.code;
      if (cdp && index === 1) {
        // Exercise hit testing through real mouse/touch input at a water anchor.
        // Small seas need zoom on phones. Focusing a water target must reveal
        // its anchor in the zoomed map, just as it does for countries and rivers.
        await evaluate(`(async()=>{for(let i=0;i<16;i++)document.querySelector('#zoomIn').click();document.querySelector('[data-${topic}="${selected}"]').focus({preventScroll:true});document.querySelector('#mapHost').scrollIntoView({block:'center',behavior:'instant'});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`);
        const point = await evaluate(`(()=>{const n=document.querySelector('[data-${topic}="${selected}"]');const p=new DOMPoint(Number(n.dataset.anchorX),Number(n.dataset.anchorY)).matrixTransform(document.querySelector('#worldMap').getScreenCTM());return {x:p.x,y:p.y,mobile:innerWidth<600}})()`);
        if (point.mobile) {
          await cdp('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x:point.x,y:point.y,id:0}] });
          await cdp('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
        } else {
          await cdp('Input.dispatchMouseEvent', { type:'mousePressed',x:point.x,y:point.y,button:'left',clickCount:1 });
          await cdp('Input.dispatchMouseEvent', { type:'mouseReleased',x:point.x,y:point.y,button:'left',clickCount:1 });
        }
      } else {
        await evaluate(`(()=>{const n=document.querySelector('[data-${topic}="${selected}"]');n.focus({preventScroll:true});n.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})()`);
      }
      assert.equal(await evaluate(`Number(document.querySelector('#progress').value)`), index + 1, `${topic}: selection ${selected}`);
      assert.equal(await evaluate(`document.querySelector('#countryName').textContent`), target.name);
      assert.equal(await evaluate(`document.querySelector('#flag').parentElement.hidden && document.querySelector('#riverDetails').hidden && document.querySelector('#mountainDetails').hidden`), true);
      await evaluate(`document.querySelector('[data-${topic}="${selected}"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);
      assert.equal(await evaluate(`Number(document.querySelector('#progress').value)`), index + 1);
      await click('#next');
    }
    assert.equal(await evaluate(`document.querySelector('#resultTitle').textContent`), '4 von 5 richtig');
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem('worldQuizHighscores')).records['${topic}:${topic === 'marine' ? 'Welt' : 'Europa'}:5']>=4`), true);
    await click('#retry');
    assert.equal(await evaluate(`document.querySelector('#questionTopic').textContent.includes('OHNE WERTUNG')`), true);
    await evaluate(`(()=>{const name=document.querySelector('#question strong').textContent;[...document.querySelectorAll('[data-${topic}]')].find(n=>n.getAttribute('aria-label')===name).dispatchEvent(new MouseEvent('click',{bubbles:true}))})()`);
    await click('#next');
    assert.equal(await evaluate(`document.querySelector('#resultTitle').textContent`), '1 von 1 richtig');
    assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`), true);
  }
  await click('[data-mode="marine"]');
  assert.equal(await evaluate(`(()=>{const path=document.querySelector('[data-marine="marine-pacific"] .water-area');return [50,1150].every(x=>path.isPointInFill(new DOMPoint(x,295)))})()`), true, 'Pacific selectable on both sides of the map');
  // Narrow straits need zoom to clear the land outlines' fixed screen width.
  // Check all anchors against filled geometry here, then exercise actual hit
  // testing for the new straits and their parent regions at suitable zoom.
  const invalidAnchors = await evaluate(`(()=>{
    const land=[...document.querySelectorAll('path.country,path.context')];
    return [...document.querySelectorAll('[data-marine]')].filter(n=>{
      const p=new DOMPoint(+n.dataset.anchorX,+n.dataset.anchorY);
      return ![...n.querySelectorAll('.water-area')].some(path=>path.isPointInFill(p)) || land.some(path=>path.isPointInFill(p));
    }).map(n=>n.dataset.marine);
  })()`);
  assert.deepEqual(invalidAnchors, []);
  if (cdp) await checkStraitSelection({ evaluate, click, cdp });
}

async function checkStraitSelection({ evaluate, click, cdp }) {
  const codes = [
    'malacca-strait', 'singapore-strait', 'makassar-strait', 'taiwan-strait', 'korea-strait',
    'bass-strait', 'cook-strait', 'torres-strait', 'magellan-strait', 'denmark-strait',
    'andaman-sea', 'south-china', 'java-sea', 'east-china', 'tasman', 'pacific', 'arafura-sea', 'greenland-sea',
  ];
  assert.equal(await evaluate(`document.querySelectorAll('[data-marine]').length`), 110);
  for (const suffix of codes) {
    const code = `marine-${suffix}`;
    await click('#resetMap');
    const point = await evaluate(`(async()=>{
      for(let i=0;i<16;i++)document.querySelector('#zoomIn').click();
      const n=document.querySelector('[data-marine="${code}"]');
      n.focus({preventScroll:true});
      document.querySelector('#mapHost').scrollIntoView({block:'center',behavior:'instant'});
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const p=new DOMPoint(+n.dataset.anchorX,+n.dataset.anchorY).matrixTransform(document.querySelector('#worldMap').getScreenCTM());
      return {x:p.x,y:p.y,mobile:innerWidth<600,name:n.getAttribute('aria-label'),hit:document.elementFromPoint(p.x,p.y)?.closest('[data-marine]')?.dataset.marine};
    })()`);
    assert.equal(point.hit, code, `${code}: anchor selects its own water area`);
    if (point.mobile) {
      await cdp('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x:point.x,y:point.y,id:0}] });
      await cdp('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    } else {
      await cdp('Input.dispatchMouseEvent', { type:'mousePressed',x:point.x,y:point.y,button:'left',clickCount:1 });
      await cdp('Input.dispatchMouseEvent', { type:'mouseReleased',x:point.x,y:point.y,button:'left',clickCount:1 });
    }
    assert.equal(await evaluate(`document.querySelector('#countryName').textContent`), point.name, `${code}: pointer selection`);
    await click('#closeInfo');
    await evaluate(`document.querySelector('[data-marine="${code}"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))`);
    assert.equal(await evaluate(`document.querySelector('#countryName').textContent`), point.name, `${code}: keyboard selection`);
    await click('#closeInfo');
  }
}
