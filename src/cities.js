import { nearestAnchor } from './map-selection.js';

export function nearestCity(svg, clientX, clientY, fallback) {
  return nearestAnchor(svg, '[data-city]', clientX, clientY, fallback);
}
