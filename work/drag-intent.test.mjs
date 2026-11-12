import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {dragIntent} from '../public/drag-intent.mjs';
import {normalizeLevel,createRun,advance,coverage} from '../public/editor/engine.mjs';
const level=normalizeLevel(JSON.parse(fs.readFileSync(new URL('../public/levels.json',import.meta.url))).levels[6]);
const intent=(run,pointer,undo=null)=>dragIntent({from:{x:0,y:0},pointer,step:70,radius:24.5,current:run.path.at(-1),reasonFor:next=>next===undo?'':advance(level,run,next).reason||''});
test('legal rail constrains lateral drift, diagonal and missing routes resist',()=>{
 const run=createRun(level);const valid=intent(run,{x:40,y:5});assert.deepEqual(valid.point,{x:40,y:0});assert.equal(valid.reason,'');
 const diagonal=intent(run,{x:45,y:45});assert.ok(diagonal.reason);assert.ok(Math.hypot(diagonal.point.x,diagonal.point.y)<40);
 const missing=intent(run,{x:0,y:-90});assert.ok(missing.reason);assert.ok(Math.abs(missing.point.y)<40);
});
test('shadow-covered route is blocked before pointer reaches its far eye',()=>{
 let run=createRun(level);for(const next of ['3,1','4,1'])run=advance(level,run,next).state;
 assert.ok(coverage(level,run).shadow.edges.size>0);
 // Try a real shadow edge from its endpoint using this run's lighting and strokes.
 const edge=[...coverage(level,run).shadow.edges][0], [a,b]=edge.split('|');run.path.push(a);
 const [ax,ay]=a.split(',').map(Number),[bx,by]=b.split(',').map(Number);
 const blocked=intent(run,{x:(bx-ax)*35,y:(by-ay)*35});assert.match(blocked.reason,/影子/);
});
test('immediate previous eye remains available for undo',()=>{
 let run=createRun(level);run=advance(level,run,'3,1').state;
 const undo=intent(run,{x:-60,y:0},'2,1');assert.equal(undo.reason,'');assert.equal(undo.next,'2,1');assert.equal(undo.point.x,-60);
});
