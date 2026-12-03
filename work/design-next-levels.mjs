import { writeFileSync } from 'node:fs';
import { blankLevel, DIRECTIONS, edgeKey, point, idAt, normalizeLevel, createRun, advance, coverage, label } from '../public/editor/engine.mjs';

const node = name => idAt(name.charCodeAt(0) - 65, Number(name.slice(1)) - 1);
function design(title, names, lamps, triggers, outro, projectionDirections = {}, projectionStrokes = {}) {
  const path = names.split(' ').map(node);
  const manual = path.slice(1).map((next, i) => [path[i], next]);
  const keys = new Map(manual.map(edge => [edgeKey(...edge), edge]));
  for (const lamp of lamps) {
    const direction = DIRECTIONS[projectionDirections[lamp.id] ?? lamp.direction];
    const shift = id => { const [x,y] = point(id); return idAt(x-direction.x,y-direction.y); };
    const strokes = projectionStrokes[lamp.id] || manual.map((_, i) => i);
    for (const i of strokes) { const translated = manual[i].map(shift); keys.set(edgeKey(...translated),translated); }
  }
  const level = {...blankLevel(), cols:5, rows:5, title, edges:[...keys.values()], active:[...new Set([...keys.values()].flat())], start:path[0], repeatNodes:true, shadowOverlap:'allow', lamps, triggers:Object.fromEntries(Object.entries(triggers).map(([name,trigger])=>[node(name),trigger])), solutionEdges:manual.map(edge=>edgeKey(...edge))};
  level.solutionEdges=[...new Set(level.solutionEdges)].sort();
  if(outro)level.outro=outro;
  return {level,path};
}
const toggle = lampId => ({kind:'toggle',lampId,turn:1,steps:1,once:false});
const rotate = lampId => ({kind:'rotate',lampId,turn:1,steps:2,once:false});
export const designed = [
  design('6','B2 C2 D2 D3 C3 B3 B4 C4 D4 D3 E3',[{id:'L',name:'灯 1',direction:0,on:true}],{D3:toggle('L')}),
  design('7','B2 C2 D2 D3 C3 B3 B4 C4 D4 D3 E3',[{id:'L',name:'灯 1',direction:0,on:true}],{D3:toggle('L'),B4:rotate('L')},undefined,{L:2}),
  design('8','E3 D3 D4 E4 E5 D5 D4 C4 C3 D3 D2 E2 E1',
    [{id:'L',name:'灯 1',direction:6,on:true}],
    {D3:toggle('L'),D4:rotate('L')},
    'swipe-up',{L:2},{L:[9,10,11]}),
];

export function solveDesign(level, limit = 300000) {
  const wins=[], failures=[]; let states=0;
  function visit(run) {
    if(++states>limit)throw new Error(`关卡 ${level.title} 搜索超过 ${limit} 状态`);
    const data=coverage(level,run);
    if(data.won){wins.push(run);return;}
    const at=run.path.at(-1), used=new Set(run.used);
    const next=level.edges.filter(edge=>edge.includes(at)&&!used.has(edgeKey(...edge))).map(edge=>edge.find(id=>id!==at)).map(id=>advance(level,run,id)).filter(result=>result.ok);
    if(!next.length)failures.push(run);
    for(const result of next)visit(result.state);
  }
  visit(createRun(level));return {wins,failures,states};
}

if (process.argv.includes('--generate')) {
  const levels=[];
  for(const {level,path} of designed){
    const normalized=normalizeLevel(level); let run=createRun(normalized);
    for(const next of path.slice(1)){const step=advance(normalized,run,next);if(!step.ok)throw new Error(`关 ${level.title} ${label(next)}: ${step.reason}`);run=step.state;}
    if(!coverage(normalized,run).won)throw new Error(`关 ${level.title} 预设解未通关`);
    const result=solveDesign(normalized);
    console.log(JSON.stringify({level:level.title,targets:level.edges.length,hand:run.used.length,states:result.states,wins:result.wins.length,failed:result.failures.length,events:run.events,firstSolution:result.wins[0]?.path.map(label)}));
    levels.push(normalized);
  }
  const pack={type:'one-line-light-pack',version:1,levels};
  writeFileSync(new URL('../public/editor/levels-6-8.json',import.meta.url),JSON.stringify(pack,null,2));
  writeFileSync('/Users/a488/Documents/Codex/2026-11-10/w/outputs/6-8关设计.json',JSON.stringify(pack,null,2));
}
