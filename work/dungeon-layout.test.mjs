import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {dungeonLayout,dungeonFloor} from '../public/dungeon-art.mjs';
const levels=JSON.parse(fs.readFileSync(new URL('../public/levels.json',import.meta.url))).levels;
test('compact floor preserves route spacing and keeps lamps outside occupied tiles',()=>{
 for(const level of levels){const l=dungeonLayout(level);assert.equal((dungeonFloor(level,l).match(/data-tile=/g)||[]).length,l.cols*l.rows);
 for(const [a,b] of level.edges){const p=l.xy(a),q=l.xy(b);assert.equal(Math.round(Math.hypot(p.x-q.x,p.y-q.y)*1e6),Math.round(l.step*1e6));}
 for(const p of l.lampPoints){const x=l.minX+Math.round((p.x-l.left)/l.step-.5),y=l.minY+Math.round((p.y-l.top)/l.step-.5);assert.ok(x>=l.minX&&x<l.minX+l.cols&&y>=l.minY&&y<l.minY+l.rows);assert.ok(!level.active.includes(`${x},${y}`));assert.deepEqual(p,l.xy(`${x},${y}`));}
 }
});
