import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalizeLevel,createRun,advance,clone} from '../public/editor/engine.mjs';
import {createRouteJudge} from '../public/route-judge.mjs';
import {solveDesign} from './design-next-levels.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../public/levels.json',import.meta.url)));
const levels=(Array.isArray(data)?data:data.levels).map(x=>normalizeLevel(x.level||x));

test('all reachable campaign prefixes agree with exhaustive winning continuations',()=>{
 let good=0,bad=0;
 for(const level of levels){
  const {wins}=solveDesign(level),prefixes=new Set();
  for(const win of wins)for(let n=1;n<=win.path.length;n++)prefixes.add(win.path.slice(0,n).join('|'));
  const judge=createRouteJudge(level,{timeLimit:Infinity,maxStates:Infinity});
  function visit(run){
   const before=clone(run),expected=prefixes.has(run.path.join('|'));
   assert.equal(judge(run),expected,`${level.title}: ${run.path.join(' → ')}`);
   assert.deepEqual(run,before,'audio judgment must not change gameplay');
   if(expected)good++;else bad++;
   if(wins.some(win=>win.path.join('|')===run.path.join('|')))return;
   for(const edge of level.edges){if(!edge.includes(run.path.at(-1)))continue;
    const step=advance(level,run,edge.find(node=>node!==run.path.at(-1)));if(step.ok)visit(step.state);
   }
  }
  visit(createRun(level));
 }
 assert.ok(good>0&&bad>0);
});
test('an incomplete search is unknown, never a wrong-route verdict',()=>{
 const level=levels[0],run=createRun(level);
 assert.equal(createRouteJudge(level,{maxStates:0})(run),null);
 assert.equal(createRouteJudge(level,{timeLimit:0})(run),null);
});
test('each alternate valid solution remains a correct selection',()=>{
 const level=levels.find(l=>solveDesign(l).wins.length>1),judge=createRouteJudge(level,{timeLimit:Infinity});
 for(const win of solveDesign(level).wins){let run=createRun(level);
  for(const next of win.path.slice(1)){run=advance(level,run,next).state;assert.equal(judge(run),true);}
 }
});
