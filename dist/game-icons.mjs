// Reused from editor/editor.mjs; preserves the user's existing mechanism symbols.
import {DIRECTIONS} from './editor/engine.mjs';
export function iconPaths(trigger) {
  if (!trigger) return '<circle cx="0" cy="0" r="3" fill="currentColor" stroke="none"/>';
  if (trigger.kind === 'toggle') return '<path d="M0-9V-1M-5.7-5.7a8 8 0 1 0 11.4 0"/>';
  if (trigger.kind === 'direction') {
    const d = DIRECTIONS[trigger.direction], length = Math.hypot(d.x, d.y), ux = d.x / length, uy = d.y / length;
    const x = ux * 8, y = uy * 8;
    return `<path d="M${-ux * 8} ${-uy * 8}L${x} ${y}M${x - ux * 4 - uy * 3} ${y - uy * 4 + ux * 3}L${x} ${y}L${x - ux * 4 + uy * 3} ${y - uy * 4 - ux * 3}"/>`;
  }
  const start = -140 * Math.PI / 180, end = 140 * Math.PI / 180, r = 8;
  const sx = r * Math.cos(start), sy = r * Math.sin(start), x = r * Math.cos(end), y = r * Math.sin(end);
  const tx = -Math.sin(end), ty = Math.cos(end), nx = Math.cos(end), ny = Math.sin(end);
  const path = `<path d="M${sx} ${sy}A8 8 0 1 1 ${x} ${y}M${x - tx * 4 + nx * 3} ${y - ty * 4 + ny * 3}L${x} ${y}L${x - tx * 4 - nx * 3} ${y - ty * 4 - ny * 3}"/>`;
  return trigger.turn === -1 ? `<g transform="scale(-1 1)">${path}</g>` : path;
}
