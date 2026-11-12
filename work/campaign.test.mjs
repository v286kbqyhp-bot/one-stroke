import test from 'node:test';
import assert from 'node:assert/strict';
import { blankLevel, normalizeLevel, normalizeLevelPack, mergeLevelPack, createRun, advance, coverage, point } from '../public/editor/engine.mjs';
import { swipeTarget } from '../public/editor/swipe.mjs';
import { designed, solveDesign } from './design-next-levels.mjs';

const pack = {type:'one-line-light-pack',version:1,levels:designed.map(item=>item.level)};
test('each designed route wins only after its final stroke and can be saved and restored',()=>{
  for(const {level,path} of designed){
    const restored=normalizeLevel(JSON.parse(JSON.stringify(level)));let run=createRun(restored);
    for(const next of path.slice(1)){assert.equal(coverage(restored,run).won,false);const step=advance(restored,run,next);assert.equal(step.ok,true,step.reason);run=step.state;}
    assert.equal(coverage(restored,run).won,true);
    assert.equal(run.used.length,path.length-1);
  }
});
test('level six needs to turn the light off and back on, rather than accumulating old shadows',()=>{
  const level=designed[0].level;
  const solved=solveDesign(level);assert.equal(solved.wins.length,4);
  for(const run of solved.wins){assert.equal(run.events.length,2);assert.match(run.events[0],/关灯/);assert.match(run.events[1],/开灯/);}
  const once=structuredClone(level);once.triggers['4,2'].once=true;
  assert.equal(solveDesign(once).wins.length,0);
  let run=createRun(level);for(const next of designed[0].path.slice(1,4))run=advance(level,run,next).state;
  assert.equal(run.lamps[0].on,false);const relit=structuredClone(run);relit.lamps[0].on=true;
  assert.equal(advance(level,relit,'3,2').ok,false);
  assert.equal(advance(level,run,'3,2').ok,true);
});
test('level seven combines switching with a necessary clockwise 90-degree turn while the light is off',()=>{
  const {level,path}=designed[1], solved=solveDesign(level);assert.equal(solved.wins.length,2);
  for(const run of solved.wins){assert.equal(run.events.length,3);assert.match(run.events[0],/关灯/);assert.match(run.events[1],/顺时针转 90°/);assert.match(run.events[2],/开灯/);}
  for(const kind of ['toggle','rotate']){const missing=structuredClone(level);for(const[node,trigger]of Object.entries(missing.triggers))if(trigger.kind===kind)delete missing.triggers[node];assert.equal(solveDesign(missing).wins.length,0);}
  let run=createRun(level);for(const next of path.slice(1,7))run=advance(level,run,next).state;
  assert.equal(run.lamps[0].on,false);assert.equal(run.lamps[0].direction,2);
});
test('level eight has an upward final stroke, and outro is an optional per-level setting',()=>{
  const {level,path}=designed[2];const [x1,y1]=point(path.at(-2)),[x2,y2]=point(path.at(-1));
  assert.equal(x1,x2);assert.equal(y2,y1-1);assert.equal(solveDesign(level).wins.length,4);
  assert.equal(normalizeLevel(level).outro,'swipe-up');
  assert.equal(Object.hasOwn(normalizeLevel({...blankLevel(),cols:8,rows:7}),'outro'),false);
  assert.throws(()=>normalizeLevel({...level,outro:'wrong'}),/收尾/);
});
test('the simplified finale uses one lamp and two functional points, with the turn point needed twice',()=>{
  const level=designed[2].level, solved=solveDesign(level), previous=solveDesign(designed[1].level);
  assert.equal(level.lamps.length,1);assert.equal(Object.keys(level.triggers).length,2);
  assert.ok(level.edges.length<=designed[1].level.edges.length);
  assert.ok(Math.min(...solved.wins.map(run=>run.used.length))>Math.min(...previous.wins.map(run=>run.used.length)));
  for(const run of solved.wins){assert.equal(run.events.length,4);assert.equal(run.lamps.length,1);assert.ok(run.lamps[0].on);assert.equal(run.lamps[0].direction,2);assert.match(run.events[1],/顺时针转 90°/);assert.match(run.events[2],/顺时针转 90°/);}
  for(const node of Object.keys(level.triggers)){const missing=structuredClone(level);delete missing.triggers[node];assert.equal(solveDesign(missing).wins.length,0,`机关 ${node} 必须参与解法`);}
  const once=structuredClone(level);once.triggers['3,3'].once=true;assert.equal(solveDesign(once).wins.length,0);
  assert.equal(solveDesign({...level,repeatNodes:false}).wins.length,0);
  let run=createRun(level);for(const next of designed[2].path.slice(1)){
    const prior=run;run=advance(level,run,next).state;
    const trigger=level.triggers[next];
    if(trigger?.kind==='rotate')assert.equal(prior.lamps.find(lamp=>lamp.id===trigger.lampId).on,false);
  }
});
test('level pack installation retains the first five definitions and existing level-six identity',()=>{
  const library=Array.from({length:6},(_,i)=>({id:`original-${i+1}`,level:{...blankLevel(),title:String(i+1)}}));
  const before=JSON.stringify(library);let serial=0;
  const merged=mergeLevelPack(library,pack,()=>`new-${++serial}`);
  assert.equal(JSON.stringify(library),before);assert.equal(merged.length,8);
  for(let i=0;i<5;i++){assert.equal(merged[i],library[i]);assert.deepEqual(merged[i].level,library[i].level);}
  assert.equal(merged[5].id,'original-6');assert.equal(merged[7].level.outro,'swipe-up');
  const repeated=mergeLevelPack(merged,pack,()=>`new-${++serial}`);
  assert.equal(repeated.length,8);assert.equal(serial,2);assert.deepEqual(repeated.map(x=>x.id),merged.map(x=>x.id));
});
test('conflicting or corrupt packs cannot silently replace protected levels',()=>{
  const first={id:'protected',level:{...blankLevel(),title:'6'}};const library=[first],before=JSON.stringify(library);
  assert.throws(()=>mergeLevelPack(library,pack,()=>''),/前五关/);assert.equal(JSON.stringify(library),before);
  assert.throws(()=>normalizeLevelPack({...pack,levels:[pack.levels[0],pack.levels[0],pack.levels[2]]}),/名称/);
  assert.throws(()=>normalizeLevelPack({...pack,levels:pack.levels.slice(1)}),/6～8/);
});
test('upward swipe uses distance or a deliberate flick, and cancellation always returns',()=>{
  assert.equal(swipeTarget(.1,0),0);assert.equal(swipeTarget(.34,0),0);assert.equal(swipeTarget(.35,0),1);
  assert.equal(swipeTarget(.06,1.6),1);assert.equal(swipeTarget(.05,10),0);
  assert.equal(swipeTarget(.9,3,false),0);
});
