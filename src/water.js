import { nearestAnchor } from './map-selection.js';

export function nearestLake(svg, clientX, clientY, fallback) {
  return nearestAnchor(svg, '[data-lake]', clientX, clientY, fallback);
}
