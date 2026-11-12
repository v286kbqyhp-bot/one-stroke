import test from 'node:test';import assert from 'node:assert/strict';import {eyePeek} from '../public/eye-peek.mjs';
test('autonomous left 1s, right 1.5s, left 2s with smooth opening and closing',()=>{
 for(const t of [.45,.8,1.44])assert.deepEqual(eyePeek(t),{open:1,gaze:-1});
 for(const t of [1.8,2.5,3.29])assert.deepEqual(eyePeek(t),{open:1,gaze:1});
 for(const t of [3.65,4.5,5.64])assert.deepEqual(eyePeek(t),{open:1,gaze:-1});
 assert.ok(Math.abs(eyePeek(.225).open-.5)<1e-8);assert.ok(Math.abs(eyePeek(5.875).open-.5)<1e-8);
 assert.equal(eyePeek(7).open,0);assert.equal(eyePeek(-.1).open,0);
 for(const boundary of [.45,1.45,1.8,3.3,3.65,5.65,6.1,9]){const a=eyePeek(boundary-1e-6),b=eyePeek(boundary+1e-6);assert.ok(Math.abs(a.open-b.open)<.001);assert.ok(Math.abs(a.gaze-b.gaze)<.001);}
});
