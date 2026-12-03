import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRun,advance,coverage} from '../public/editor/engine.mjs';
const pack=JSON.parse(fs.readFileSync(new URL('../public/levels.json',import.meta.url)));
const source=fs.readFileSync(new URL('../public/game.mjs',import.meta.url),'utf8');
assert.ok(source.includes("shades=new Set([...shadow.edges].flatMap(edge=>edge.split('|')))"),'renderer must use connected shadow edges');
const report=[];
for(const level of pack.levels){
 const pending=[createRun(level)],seen=new Set();let isolatedStates=0,states=0;const examples=[];let wins=0;
 while(pending.length){
  const run=pending.pop();const key=JSON.stringify([run.path.at(-1),[...run.used].sort(),level.repeatNodes?null:[...new Set(run.path)].sort(),run.lamps,run.fired,run.sequenceIndex]);
  if(seen.has(key))continue;seen.add(key);states++;
  if(states>300000)throw Error(`level ${level.title} exceeded audit bound`);
  const c=coverage(level,run),awake=new Set([...c.shadow.edges].flatMap(e=>e.split('|')));
  const isolated=[...c.shadow.nodes].filter(n=>!c.hand.has(n)&&!level.triggers[n]&&!awake.has(n));
  if(isolated.length){isolatedStates++;if(examples.length<1)examples.push({path:run.path,eyes:isolated});}
  for(const n of awake)assert.ok(c.shadow.nodes.has(n),'connected shadow must have projected endpoint');
  if(c.won){wins++;continue;}
  for(const n of level.active){const next=advance(level,run,n);if(next.ok)pending.push(next.state);}
 }
 report.push({level:level.title,states,isolatedStates,winningStates:wins,examples});
}
fs.writeFileSync(new URL('./shadow-eye-audit-54.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
