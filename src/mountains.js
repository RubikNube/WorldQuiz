import { nearestAnchor } from './map-selection.js';

export function nearestMountain(svg, clientX, clientY, fallback) {
  return nearestAnchor(svg, '[data-mountain]', clientX, clientY, fallback);
}
