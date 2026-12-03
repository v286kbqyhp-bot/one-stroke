import test from 'node:test';import assert from 'node:assert/strict';import {burnPlan,burnMarkup} from '../public/burn-wave.mjs';
const xy=id=>{const [x,y]=id.split(',').map(Number);return{x:x*60,y:y*60}};
test('a three-way junction ignites all outgoing branches together',()=>{
 const p=burnPlan([['0,0','1,0'],['1,0','2,0'],['1,0','1,1'],['1,0','1,-1']],'0,0',xy);
 assert.equal(p.total,120);assert.deepEqual(p.segments.slice(1).map(e=>e.da),[60,60,60]);
 assert.equal((burnMarkup(p,.75,10).match(/data-burn-front/g)||[]).length,3);
 assert.ok(!burnMarkup(p,1,10).includes('data-burn-front'));
});
test('cycles meet without infinite propagation and disconnected shadows finish',()=>{
 const p=burnPlan([['0,0','1,0'],['1,0','1,1'],['1,1','0,1'],['0,1','0,0'],['3,0','3,1']],'0,0',xy);
 assert.ok(Number.isFinite(p.total));assert.ok(p.segments.every(e=>Number.isFinite(e.da)&&Number.isFinite(e.db)));
 assert.ok(!burnMarkup(p,1,10).includes('data-burn-front'));
 assert.ok(!burnMarkup(p,.5,10,true).includes('data-burn-front'));
});

import {unburnedRange} from '../public/burn-wave.mjs';
import {shadowRibbon} from '../public/previews/shadow-geometry.mjs';
test('burned source portions lose their projection, preserving reverse edge orientation',()=>{
 const xy=id=>({x:id==='a'?0:100,y:0});
 const plan=burnPlan([['a','b']],'a',xy);
 assert.deepEqual(unburnedRange(plan,'a','b',.4),[.4,1]);
 assert.deepEqual(unburnedRange(plan,'b','a',.4),[0,.6]);
 const [start,end]=unburnedRange(plan,'a','b',1);
 assert.equal(shadowRibbon(xy('a'),xy('b'),30,30,16,false,0,1,1,start,end),'');
});
