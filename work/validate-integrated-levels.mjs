import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {normalizeLevel,validateForPlay,createRun,advance,coverage,edgeKey} from '../public/editor/engine.mjs';
const source=JSON.parse(readFileSync(new URL('../public/levels.json',import.meta.url)));
const levels=(Array.isArray(source)?source:source.levels).map(x=>normalizeLevel(x.level||x));
assert.equal(levels.length,8);
const report=[];
for(const [i,level]of levels.entries()){
 assert.deepEqual(validateForPlay(level),[]);
 assert(level.lamps.length<=1,'Current art runtime supports the confirmed single-sun levels.');
 let count=0;const seen=new Set();
 function visit(run){
  if(++count>500000)throw new Error(`Level ${i+1}: search budget exceeded`);
  if(coverage(level,run).won)return run;
  const key=JSON.stringify([run.path.at(-1),[...run.used].sort(),run.lamps,run.fired,run.sequenceIndex,level.exact.length?run.path:run.path.length]);
  if(seen.has(key))return null;seen.add(key);
  const nexts=level.edges.filter(e=>e.includes(run.path.at(-1))&&!run.used.includes(edgeKey(...e))).map(e=>e.find(n=>n!==run.path.at(-1)));
  for(const next of nexts){const s=advance(level,run,next);if(s.ok){const solved=visit(s.state);if(solved)return solved;}}
  return null;
 }
 const solved=visit(createRun(level));assert(solved,`Level ${i+1} has no solution`);
 const initial=JSON.stringify(level),history=[];let run=createRun(level);
 for(const next of solved.path.slice(1)){history.push(run);const step=advance(level,run,next);assert(step.ok);run=step.state;}
 assert(coverage(level,run).won);while(history.length)run=history.pop();assert.deepEqual(run,createRun(level));assert.equal(JSON.stringify(level),initial);
 report.push({level:i+1,title:level.title,nodes:level.active.length,edges:level.edges.length,lamps:level.lamps.length,path:solved.path,events:solved.events,outro:level.outro||null,states:count});
}
writeFileSync(new URL('./integrated-solutions.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify(report.map(({path,...x})=>({...x,steps:path.length-1})),null,2));
