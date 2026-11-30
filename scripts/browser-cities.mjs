import assert from 'node:assert/strict';

export async function checkCityPhoto(evaluate, code) {
  assert.equal(await evaluate(`(async()=>{
    for(let i=0;i<100;i++) {
      const image=document.querySelector('#cityImage');
      if(!document.querySelector('#cityPhoto').hidden && !image.hidden && image.complete && image.naturalWidth>0)
        return image.getAttribute('src')===${JSON.stringify(`assets/cities/${code}.jpg`)}
          && image.alt==='Stadtansicht: '+document.querySelector('#countryName').textContent
          && image.getBoundingClientRect().width<=240 && image.getBoundingClientRect().height<=140;
      await new Promise(resolve=>setTimeout(resolve,50));
    }
    return false;
  })()`), true, `Loaded city photo: ${code}`);
}

export async function checkCityRound({ evaluate, click, cdp }) {
  await click('[data-mode="city"]');
  await evaluate(`(()=>{
    const region=document.querySelector('#continent');region.value='Europa';region.dispatchEvent(new Event('change'));
    const count=document.querySelector('#count');count.value='5';count.dispatchEvent(new Event('change'));
    document.querySelector('#autoNext').checked=false;
  })()`);
  assert.equal(await evaluate(`document.querySelector('#poolSummary').textContent`), '8 Städte im Fragenpool');
  await evaluate(`document.querySelector('[data-city="city-barcelona"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))`);
  assert.equal(await evaluate(`document.querySelector('#countryName').textContent`), 'Barcelona');
  assert.equal(await evaluate(`document.querySelector('#cityCountry').textContent`), 'Spanien');
  await checkCityPhoto(evaluate, 'city-barcelona');
  // Late load/error events from a replaced image must not change the new photo.
  await evaluate(`(()=>{
    const old=document.querySelector('#cityImage');
    document.querySelector('[data-city="city-paris"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    old.dispatchEvent(new Event('load'));old.dispatchEvent(new Event('error'));
  })()`);
  await checkCityPhoto(evaluate, 'city-paris');
  await evaluate(`document.querySelector('#cityImage').dispatchEvent(new Event('error'))`);
  assert.equal(await evaluate(`document.querySelector('#cityPhoto').hidden && !document.querySelector('#cityDetails').hidden`), true);
  await click('#closeInfo');
  assert.equal(await evaluate(`document.querySelector('#cityPhoto').hidden && !document.querySelector('#cityImage').hasAttribute('src')`), true);
  assert.equal(await evaluate(`!document.querySelector('#cityDetails').hidden && document.querySelector('#countryDetails').hidden && document.querySelector('#riverDetails').hidden && document.querySelector('#mountainDetails').hidden`), true);
  await click('#start');
  let missed;
  for (let index=0;index<5;index++) {
    const q=await evaluate(`(async()=>{
      const cities=await(await fetch('assets/data/cities.json')).json();
      const target=cities.find(c=>c.name===document.querySelector('#question strong').textContent);
      return {...target,wrong:cities.find(c=>c.continent==='Europa'&&c.code!==target.code).code};
    })()`);
    if (!index) missed=q.code;
    assert.equal(await evaluate(`document.querySelector('#worldMap').classList.contains('city-mode') && [...document.querySelectorAll('[data-country],[data-mountain],[data-river],[data-lake],[data-marine]')].every(n=>n.tabIndex===-1)`), true);
    await evaluate(`document.querySelector('[data-country="de"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);
    assert.equal(await evaluate(`Number(document.querySelector('#progress').value)`), index);
    const selected=index===0?q.wrong:q.code;
    if (index===1 && cdp) {
      for (let i=0;i<8;i++) await click('#zoomIn');
      await evaluate(`document.querySelector('[data-city="${selected}"]').focus({preventScroll:true});document.querySelector('.mapWrap').scrollIntoView({block:'end'})`);
      await evaluate(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`);
      const point=await evaluate(`(()=>{
        const n=document.querySelector('[data-city="${selected}"]');
        const p=new DOMPoint(Number(n.dataset.anchorX),Number(n.dataset.anchorY)).matrixTransform(document.querySelector('#worldMap').getScreenCTM());
        return {x:p.x,y:p.y};
      })()`);
      if (await evaluate(`innerWidth<600`)) {
        await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:0}]});
        await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else {
        await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
        await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
      }
    } else await evaluate(`document.querySelector('[data-city="${selected}"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))`);
    assert.equal(await evaluate(`Number(document.querySelector('#progress').value)`), index+1);
    assert.equal(await evaluate(`document.querySelector('#countryName').textContent`), q.name);
    await checkCityPhoto(evaluate, q.code);
    await evaluate(`document.querySelector('[data-city="${selected}"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);
    assert.equal(await evaluate(`Number(document.querySelector('#progress').value)`), index+1);
    await click('#next');
    assert.equal(await evaluate(`document.querySelector('#cityPhoto').hidden && !document.querySelector('#cityImage').hasAttribute('src')`), true);
  }
  assert.equal(await evaluate(`document.querySelector('#resultTitle').textContent`), '4 von 5 richtig');
  assert.ok(await evaluate(`JSON.parse(localStorage.getItem('worldQuizHighscores')).records['city:Europa:5']>=4`));
  await click('#retry');
  assert.equal(await evaluate(`document.querySelector('#questionTopic').textContent.includes('OHNE WERTUNG')`), true);
  await evaluate(`document.querySelector('[data-city="${missed}"]').dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}))`);
  await checkCityPhoto(evaluate, missed);
  await click('#next');
  assert.equal(await evaluate(`document.querySelector('#resultTitle').textContent`), '1 von 1 richtig');
  await click('#openProgress');
  await evaluate(`(()=>{const t=document.querySelector('#progressTopic');t.value='city';t.dispatchEvent(new Event('change'))})()`);
  assert.ok(await evaluate(`document.querySelector('#progressMetrics').textContent.includes('Beantwortete Fragen') && document.querySelector('#progressErrors').textContent.includes('Berühmte Städte finden')`));
  await evaluate(`(()=>{const t=document.querySelector('#progressTopic');t.value='';t.dispatchEvent(new Event('change'))})()`);
  await click('#closeProgress');
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`), true);
}
