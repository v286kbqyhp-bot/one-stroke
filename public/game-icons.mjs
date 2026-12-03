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
  // Reuse the already-approved Phosphor ArrowCounterClockwise bold reset asset (MIT).
  // Mirror the complete silhouette for clockwise; do not rebuild its arrowhead.
  const mirror=trigger.turn === -1 ? 1 : -1;
  return `<g transform="scale(${mirror} 1)"><g transform="scale(.085) translate(-128 -128)" fill="#202621" stroke="none"><path d="M228,128a100,100,0,0,1-98.66,100H128a99.39,99.39,0,0,1-68.62-27.29,12,12,0,0,1,16.48-17.45,76,76,0,1,0-1.57-109c-.13.13-.25.25-.39.37L54.89,92H72a12,12,0,0,1,0,24H24a12,12,0,0,1-12-12V56a12,12,0,0,1,24,0V76.72L57.48,57.06A100,100,0,0,1,228,128Z"/></g></g>`;
}
