import test from 'node:test';
import assert from 'node:assert/strict';
import {missingEyeEdges} from '../public/missing-eye-edges.mjs';
import fs from 'node:fs';
test('missing links exclude diagonals, non-eyes, valid reversed edges and duplicates',()=>{
 assert.deepEqual(missingEyeEdges({active:['0,0','1,0','0,1','1,1','3,0'],edges:[['1,0','0,0'],['0,0','0,1']]}),[['1,0','1,1'],['0,1','1,1']]);
});
test('every neighboring eye pair has exactly one route or static shadow in all eight levels',()=>{
 const levels=JSON.parse(fs.readFileSync('public/levels.json')).levels;
 for(const level of levels){const before=JSON.stringify(level),key=(a,b)=>[a,b].sort().join('|'),missing=new Set(missingEyeEdges(level).map(([a,b])=>key(a,b))),edges=new Set(level.edges.map(([a,b])=>key(a,b)));
 for(const a of level.active)for(const b of level.active){const [x,y]=a.split(',').map(Number),[u,v]=b.split(',').map(Number);if(Math.abs(x-u)+Math.abs(y-v)===1)assert.notEqual(missing.has(key(a,b)),edges.has(key(a,b)));}
 assert.equal(JSON.stringify(level),before);
 }
});
