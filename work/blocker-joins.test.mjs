import test from 'node:test';import assert from 'node:assert/strict';
import {blockerJoins} from '../public/dungeon-art.mjs';
const xy=id=>{const [x,y]=id.split(',').map(Number);return{x:x*70,y:y*70}};
test('reference joins top blocker around the eye and continues down to lower blocker',()=>{
 const joins=blockerJoins([['3,1','3,2'],['2,2','3,2'],['2,3','3,3']],xy,70);
 assert.deepEqual(joins,[[{x:210,y:105},{x:175,y:105},{x:175,y:140}],[{x:175,y:140},{x:175,y:210}]]);
});
test('opposite blockers never join straight through the shared eye',()=>{
 assert.deepEqual(blockerJoins([['2,2','3,2'],['3,2','4,2']],xy,70),[]);
});
