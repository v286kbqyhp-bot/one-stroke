import {test} from 'node:test';
import assert from 'node:assert/strict';
import {missingConnectionGaze} from '../public/eye-peek.mjs';
const ids=['a','b','c'];
const cover=()=>({won:false,hand:new Set(['a']),shadow:{edges:new Set(['b|c']),nodes:new Set()},missingEdges:['a|b','a|c']});
test('awake but incomplete selects reciprocal pair without conflicting targets',()=>{assert.deepEqual([...missingConnectionGaze(ids,cover())],[['a','b'],['b','a']]);});
test('isolated point shadow does not count as awake',()=>{const c=cover();c.shadow.edges.clear();c.shadow.nodes=new Set(['b','c']);assert.equal(missingConnectionGaze(ids,c).size,0);});
test('won or missing only sequence requirement has no false edge hint',()=>{const c=cover();c.won=true;assert.equal(missingConnectionGaze(ids,c).size,0);c.won=false;c.missingEdges=[];assert.equal(missingConnectionGaze(ids,c).size,0);});
