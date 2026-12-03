import { createMapZoom } from './map-zoom.js';
import { nearestAnchor } from './map-selection.js';
import { nearestRiver } from './rivers.js';
import { questionTopic, currentQuestion } from './game.js';

const regionBounds = {
  Afrika: { x: 465, y: 155, width: 315, height: 310 },
  Asien: { x: 650, y: 25, width: 525, height: 355 },
  Europa: { x: 490, y: 18, width: 245, height: 190 },
  Nordamerika: { x: 85, y: 30, width: 390, height: 285 },
  Südamerika: { x: 260, y: 275, width: 265, height: 275 },
  Ozeanien: { x: 860, y: 285, width: 325, height: 220 },
};

export function createMapView({ svgText, catalog, getState, onSelect }) {
  const $ = id => document.getElementById(id);
  const byCode = catalog.targets;
  let svg, zoom;

  const documentSvg = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  if (documentSvg.querySelector('parsererror')) throw new Error('Die Kartendatei ist ungültig.');
  svg = document.importNode(documentSvg.documentElement, true);
  $('mapHost').replaceChildren(svg);
  for (const el of svg.querySelectorAll('[data-country]')) {
    const c = byCode.get(el.dataset.country);
    el.dataset.anchorX = c.anchor[0];
    el.dataset.anchorY = c.anchor[1];
  }
  const layers = [...new Map(catalog.topics.map(t => [t.kind, t.map])).entries()];
  // Point markers retain their size in screen pixels while zooming.
  svg.addEventListener('viewchange', ({ detail }) => {
    const unit = detail.width / Math.max(svg.getBoundingClientRect().width, 1);
    for (const [kind, { hit, dot, symbol }] of layers) {
      if (hit) svg.querySelectorAll(`.${kind}-hit`).forEach(el => el.setAttribute('r', hit * unit));
      if (dot) svg.querySelectorAll(`.${kind}-dot`).forEach(el => el.setAttribute('r', dot * unit));
      if (symbol) svg.querySelectorAll(`.${kind}-symbol`).forEach(el => el.setAttribute('transform', `scale(${unit})`));
    }
    svg.querySelectorAll('.marker-hit').forEach(el => el.setAttribute('r', 12 * unit));
    svg.querySelectorAll('.marker-dot').forEach(el => el.setAttribute('r', 3.5 * unit));
  });
  zoom = createMapZoom({ svg, host: $('mapHost'), zoomIn: $('zoomIn'), zoomOut: $('zoomOut'), resetButton: $('resetMap'), percentage: $('zoomPercentage') });
  const selectors = layers.map(([kind]) => kind).filter(kind => kind !== 'country').concat('country');
  $('mapHost').addEventListener('click', event => {
    for (const kind of selectors) {
      let target = event.target.closest(`[data-${kind}]`);
      if (!target) continue;
      if (kind !== activeKind()) return;
      if (event.detail) {
        const selection = catalog.topics.find(t => t.kind === kind).map.selection;
        if (selection === 'course') target = nearestRiver(svg, event.clientX, event.clientY, target);
        else if (selection === 'anchor' || (selection === 'lake' && event.target.classList.contains('lake-hit')))
          target = nearestAnchor(svg, `[data-${kind}]`, event.clientX, event.clientY, target);
      }
      onSelect({ kind, code: target.dataset[kind] });
      return;
    }
  });
  $('mapHost').addEventListener('keydown', event => {
    const feature = event.target.closest(selectors.map(kind => `[data-${kind}]`).join(', '));
    if (feature && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      feature.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });
  function focusRegion() {
    const region = catalog.effectiveRegion(getState().mode, getState().region);
    $('mapTitleFull').textContent = region === 'Welt' ? 'Die ganze Welt' : region;
    $('mapTitleCompact').textContent = region;
    if (region === 'Welt') zoom.reset();
    else {
      const region = getState().region;
      const base = regionBounds[region];
      const anchors = catalog.pool(getState().mode, region).flatMap(target => target.bounds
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

  function activeKind() {
    const { game, mode, selectedCode } = getState();
    const topic = game && !game.finished ? questionTopic(game) : mode;
    if (catalog.definition(topic)) return catalog.definition(topic).kind;
    if (['mixed', 'correction', 'sprint'].includes(mode) && (!game || game.finished)) return catalog.kind(selectedCode) ?? 'country';
    return 'country';
  }

  function renderMap() {
    const { game, mode, selectedCode, region } = getState();
    const effectiveRegion = catalog.effectiveRegion(mode, region);
    const response = game && (!game.finished || game.mode === 'mystery') ? game.answers[game.index] : null;
    const active = activeKind();
    for (const [kind, { layer }] of layers) {
      if (!layer) continue;
      svg.classList.toggle(`${kind}-mode`, active === kind);
      svg.querySelector(`#${layer}`).toggleAttribute('hidden', active !== kind);
    }
    document.querySelector('.mapLegend').hidden = active !== 'country';
    const map = layers.find(([kind]) => kind === active)[1];
    document.querySelector('.mapBadge').textContent = `${catalog.collection(active).length} ${map.badge}`;
    svg.setAttribute('aria-label', `Interaktive Weltkarte mit ${map.label}`);
    const highlightedCode = !response && questionTopic(game) === 'population' ? currentQuestion(game)?.code : selectedCode;
    for (const [kind] of layers) svg.querySelectorAll(`[data-${kind}]`).forEach(el => {
      const code = el.dataset[kind];
      const correct = response?.target === code;
      const wrong = (response && !response.correct && response.selected === code)
        || (kind === 'country' && questionTopic(game) === 'mystery' && !game.finished && game.mystery?.guesses.includes(code) && code !== response?.target);
      const highlighted = (kind === 'country' ? highlightedCode : selectedCode) === code;
      el.classList.toggle('outside', effectiveRegion !== 'Welt' && byCode.get(code).continent !== effectiveRegion);
      el.classList.toggle('selected', highlighted && !correct && !wrong);
      el.classList.toggle('correct', Boolean(correct));
      el.classList.toggle('wrong', Boolean(wrong));
      el.setAttribute('aria-pressed', String(highlighted));
      el.setAttribute('tabindex', active === kind ? '0' : '-1');
      if (kind === 'country') {
        if (active !== kind) el.setAttribute('aria-disabled', 'true');
        else el.removeAttribute('aria-disabled');
      } else el.setAttribute('aria-hidden', String(active !== kind));
    });
  }

  return { renderMap, focusRegion, revealPoint: point => zoom.revealPoint(point) };
}
