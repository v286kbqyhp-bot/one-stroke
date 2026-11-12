import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import { blankLevel, normalizeLevel, createRun, advance, coverage, shadowData, validateForPlay, DIRECTIONS, edgeKey, setSolutionEdges, allRouteNodes, point, idAt, mergeLibraryExport } from '../public/editor/engine.mjs';

function fixture(overrides = {}) {
  return { ...blankLevel(), cols: 5, rows: 5, edges: [['0,0','1,0'],['1,0','1,1']], active: ['0,0','1,0','1,1'], start: '0,0', ...overrides };
}
function move(level, run, node) { const result = advance(level, run, node); assert.equal(result.ok, true, result.reason); return result.state; }
const appSource=readFileSync(new URL('../public/editor/editor.mjs',import.meta.url),'utf8');
function sourceFunction(name){
  const match=appSource.match(new RegExp(`function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?\\n\\}`));
  assert.ok(match,`${name} exists`);return match[0];
}
function libraryHarness(){
  let failure=false;
  const writes=[],messages=[],element={textContent:''};
  const context={storageTimer:0,STATE_KEY:'state-v2',level:fixture(),library:[],deletedLevels:[],currentId:null,
    undoStack:[],redoStack:[],stage:1,lastEditorTool:1,selected:null,anchor:null,run:null,erase:false,
    clone:structuredClone,normalizeLevel,blankLevel,clearTimeout(){},render(){},persist(){},$:()=>element,
    status:(message,kind)=>messages.push({message,kind}),
    localStorage:{setItem:(key,value)=>{if(failure)throw new Error('storage disabled');writes.push({key,value:JSON.parse(value)});}}
  };
  const names=['stateSnapshot','writeSnapshot','store','nextLevelId','availableTitle','persistCurrentLevel','saveLevel','saveLevelAsNew','hasCurrentWork','openSavedLevel','deleteSavedLevel','restoreDeletedLevel','replaceLevel'];
  vm.runInNewContext(names.map(sourceFunction).join('\n'),context);
  return{context,writes,messages,failStorage(value){failure=value;}};
}

test('no lights: visiting every point does not win until every target edge is traced', () => {
  const level = fixture({ edges: [['0,0','1,0'],['1,0','1,1'],['1,1','0,1'],['0,1','0,0']], active:['0,0','1,0','1,1','0,1'] });
  let run = createRun(level);
  assert.equal(coverage(level, run).won, false);
  for (const node of ['1,0','1,1','0,1']) run = move(level, run, node);
  assert.equal(coverage(level, run).won, false);
  assert.equal(coverage(level, run).coveredEdges.size, 3);
  assert.deepEqual(coverage(level, run).missingEdges, [edgeKey('0,1','0,0')]);
  assert.equal(run.used.length, 3);
  assert.equal(advance(level, run, '0,0').ok, false);
  const loop = { ...level, repeatNodes: true };
  run = move(loop, run, '0,0');
  assert.equal(coverage(loop, run).won, true);
  assert.equal(coverage(loop, run).coveredEdges.size, 4);
});
test('the screenshot square stays at two of four edges even though pen and shadow cover all four points', () => {
  const level = fixture({
    edges: [['3,2','4,2'],['4,2','4,3'],['4,3','3,3'],['3,3','3,2']],
    active: ['3,2','4,2','4,3','3,3'], start: '3,2',
    lamps: [{id:'L',name:'灯 1',direction:7,on:true}],
    triggers: {'4,2':{kind:'rotate',lampId:'L',turn:1,steps:1,once:false}}
  });
  const run = move(level, createRun(level), '4,2'), result = coverage(level, run);
  assert.equal(new Set([...result.hand,...result.shadow.nodes]).size, 4);
  assert.equal(result.coveredEdges.size, 2);
  assert.deepEqual(new Set(result.missingEdges), new Set([edgeKey('4,2','4,3'),edgeKey('3,3','3,2')]));
  assert.equal(result.won, false);
  const stepped = move(level, run, '4,3');
  assert.equal(coverage(level, stepped).coveredEdges.size, 3);
  assert.match(advance(level, stepped, '3,3').reason, /影子.*线段|线段.*影子/);
});
test('isolated points and off-route shadow segments do not replace target edges', () => {
  const empty = fixture({edges:[],active:['0,0']});
  assert.equal(coverage(empty,createRun(empty)).won,false);
  assert.ok(validateForPlay(empty).some(reason=>reason.includes('先画一条路线')));
  const level = fixture({active:['0,0','1,0','1,1','4,4'],lamps:[{id:'L',name:'灯',direction:0,on:true}]});
  let run = move(level,createRun(level),'1,0');
  assert.equal(coverage(level,run).shadow.segments.length,1);
  assert.equal(coverage(level,run).shadow.edges.size,0);
  assert.equal(coverage(level,run).coveredEdges.size,1);
  assert.equal(coverage(level,run).won,false);
  const unlit = {...level,lamps:[]};
  run = move(unlit,createRun(unlit),'1,0');run = move(unlit,run,'1,1');
  assert.equal(coverage(unlit,run).won,true);
});
test('exact positions count the starting point as number one', () => {
  const level = fixture({ exact: [{node:'1,1',order:2}] });
  assert.match(advance(level, createRun(level), '1,0').reason, /第 2 个/);
  level.exact = [{node:'1,1',order:3}];
  let run = move(level, createRun(level), '1,0'); run = move(level, run, '1,1');
  assert.equal(coverage(level, run).won, true);
});
test('relative sequence rejects skipping an earlier required point', () => {
  const level = fixture({ sequence:['1,1','1,0'] });
  assert.match(advance(level, createRun(level), '1,0').reason, /先经过/);
});
test('all eight lights project exactly one grid step in the opposite direction', () => {
  for (let direction = 0; direction < 8; direction++) {
    const level = fixture({ active: Array.from({length:25},(_,i)=>`${i%5},${Math.floor(i/5)}`), lamps:[{id:'L',name:'灯',direction,on:true}] });
    const run = { ...createRun(level), path:['2,2','3,2'],used:['2,2|3,2'] };
    const d = DIRECTIONS[direction];
    const expected = new Set([`${2-d.x},${2-d.y}`,`${3-d.x},${2-d.y}`]);
    assert.deepEqual(shadowData(level,run).nodes,expected);
  }
});
test('shadow nodes can be crossed without recursively projecting a shadow', () => {
  const level = fixture({ edges:[['0,0','1,0'],['1,0','1,1']],active:['0,0','1,0','1,1','2,1','2,2'],lamps:[{id:'L',name:'灯',direction:7,on:true}] });
  let run = move(level,createRun(level),'1,0');
  assert.equal(shadowData(level,run).nodes.has('2,2'),false);
  assert.equal(shadowData(level,run).nodes.has('1,1'),true);
  run=move(level,run,'1,1');
  assert.equal(run.used.length,2);assert.equal(run.path.at(-1),'1,1');
});
test('a switch on a shadow node can be reached on a free segment and turn off the light',()=>{
  const level=fixture({lamps:[{id:'L',name:'灯',direction:7,on:true}],triggers:{'1,1':{kind:'toggle',lampId:'L',turn:1,steps:1,once:false}}});
  let run=move(level,createRun(level),'1,0');
  run=move(level,run,'1,1');
  assert.equal(run.lamps[0].on,false);assert.equal(run.events.length,1);assert.equal(run.used.length,2);
});
test('a shadow segment still blocks movement and cannot activate the switch at its far end',()=>{
  const level=fixture({edges:[['0,0','1,0'],['1,0','1,1'],['1,1','0,1']],active:['0,0','1,0','1,1','0,1'],lamps:[{id:'L',name:'灯',direction:0,on:true}],triggers:{'0,1':{kind:'toggle',lampId:'L',turn:1,steps:1,once:false}}});
  let run=move(level,createRun(level),'1,0');run=move(level,run,'1,1');
  const before=JSON.stringify(run);
  assert.match(advance(level,run,'0,1').reason,/线段.*影子/);
  assert.equal(JSON.stringify(run),before);assert.equal(run.lamps[0].on,true);assert.equal(run.events.length,0);
});
test('pen strokes and current shadows together can fill the entire level and win',()=>{
  const level=fixture({edges:[['0,0','1,0'],['1,0','2,0'],['1,1','2,1'],['2,1','3,1']],active:['0,0','1,0','2,0','1,1','2,1','3,1'],lamps:[{id:'L',name:'灯',direction:7,on:true}]});
  let run=move(level,createRun(level),'1,0');assert.equal(coverage(level,run).won,false);
  run=move(level,run,'2,0');const result=coverage(level,run);
  assert.equal(result.won,true);assert.equal(result.hand.size,3);assert.equal(result.shadow.nodes.size,3);assert.equal(result.coveredEdges.size,4);assert.equal(result.missingEdges.length,0);
  assert.equal(run.used.length+result.shadow.edges.size,level.edges.length);
  const strict={...level,shadowOverlap:'forbid'};
  let strictRun=move(strict,createRun(strict),'1,0');strictRun=move(strict,strictRun,'2,0');assert.equal(coverage(strict,strictRun).won,true);
});
test('later shadows keep previously drawn points while covering the remaining target edges',()=>{
  const level=fixture({edges:[['1,1','0,1'],['0,1','0,0'],['1,1','1,2'],['1,2','2,2']],active:['1,1','0,1','0,0','1,2','2,2'],start:'1,1',lamps:[{id:'L',name:'灯',direction:7,on:true}]});
  let run=move(level,createRun(level),'0,1');run=move(level,run,'0,0');const result=coverage(level,run);
  assert.equal(result.hand.size,3);assert.equal(result.shadow.nodes.size,3);assert.equal(result.coveredEdges.size,4);assert.equal(result.won,true);
});
test('overlapping pen and multiple shadows count each target edge only once',()=>{
  const level=fixture({edges:[['0,0','1,0'],['1,0','2,0'],['2,0','3,0']],active:['0,0','1,0','2,0','3,0'],lamps:[{id:'L1',name:'灯1',direction:2,on:true},{id:'L2',name:'灯2',direction:2,on:true}]});
  let run=move(level,createRun(level),'1,0');run=move(level,run,'2,0');const result=coverage(level,run);
  assert.equal(result.handEdges.size,2);assert.equal(result.shadow.edges.size,1);
  assert.equal(result.coveredEdges.size,2);assert.equal(result.targetEdges.size,3);assert.equal(result.won,false);
  assert.deepEqual(result.missingEdges,[edgeKey('2,0','3,0')]);
});
test('rotating or turning off a light removes its old edge coverage; restoring the run restores the win',()=>{
  const level=fixture({edges:[['0,0','1,0'],['1,0','2,0'],['1,1','2,1'],['2,1','3,1']],active:['0,0','1,0','2,0','1,1','2,1','3,1'],lamps:[{id:'L',name:'灯',direction:7,on:true}]});
  let run=move(level,createRun(level),'1,0');run=move(level,run,'2,0');
  assert.equal(coverage(level,run).won,true);
  for(const [change, covered] of [[{direction:0},3],[{on:false},2]]){
    const changed=structuredClone(run);Object.assign(changed.lamps[0],change);
    assert.equal(coverage(level,changed).coveredEdges.size,covered);
    assert.equal(coverage(level,changed).missingEdges.length,4-covered);
    assert.equal(coverage(level,changed).won,false);
  }
  assert.equal(coverage(level,run).coveredEdges.size,4);assert.equal(coverage(level,run).won,true);
});
test('forbid-overlap mode permits sharing points when pen and shadow segments remain separate',()=>{
  const level=fixture({edges:[['1,1','0,1'],['0,1','0,0'],['1,1','1,2'],['1,2','2,2']],active:['1,1','0,1','0,0','1,2','2,2'],start:'1,1',shadowOverlap:'forbid',lamps:[{id:'L',name:'灯',direction:7,on:true}]});
  let run=move(level,createRun(level),'0,1');run=move(level,run,'0,0');
  assert.equal(shadowData(level,run).nodes.has(level.start),true);
  assert.equal(coverage(level,run).won,true);assert.equal(coverage(level,run).coveredEdges.size,4);
});
test('forbid-overlap mode rejects actual segment overlap and preserves the previous state',()=>{
  const level=fixture({edges:[['0,0','1,0'],['1,0','2,0']],active:['0,0','1,0','2,0'],shadowOverlap:'forbid',lamps:[{id:'L',name:'灯',direction:2,on:true}]});
  const run=move(level,createRun(level),'1,0'),before=JSON.stringify(run);
  assert.match(advance(level,run,'2,0').reason,/手画线段重合/);
  assert.equal(JSON.stringify(run),before);assert.equal(run.used.length,1);
  const allow={...level,shadowOverlap:'allow'};const completed=move(allow,run,'2,0');assert.equal(coverage(allow,completed).won,true);
});
test('forbid-overlap mode also rolls back the light trigger when its new shadow conflicts',()=>{
  const level=fixture({edges:[['0,0','1,0'],['1,0','2,0']],active:['0,0','1,0','2,0','1,1','2,1'],shadowOverlap:'forbid',lamps:[{id:'L',name:'灯',direction:7,on:true}],triggers:{'2,0':{kind:'rotate',lampId:'L',turn:-1,steps:1,once:false}}});
  const run=move(level,createRun(level),'1,0');assert.match(advance(level,run,'2,0').reason,/手画线段重合/);
  assert.equal(run.lamps[0].direction,7);assert.equal(run.events.length,0);assert.equal(run.fired.length,0);assert.equal(run.used.length,1);
});
test('overlap selection is saved per level; old levels keep their original data shape',()=>{
  const original=fixture();assert.equal(Object.hasOwn(normalizeLevel(original),'shadowOverlap'),false);
  for(const mode of ['allow','forbid'])assert.equal(normalizeLevel({...original,shadowOverlap:mode}).shadowOverlap,mode);
  assert.throws(()=>normalizeLevel({...original,shadowOverlap:'bad'}),/重叠规则/);
});
test('rotation recomputes shadows for all old pen strokes, without retaining previous positions', () => {
  const level = fixture({ edges:[['0,0','1,0'],['1,0','2,0'],['2,0','2,1'],['1,0','1,1']],active:['0,0','1,0','2,0','2,1','1,1'],lamps:[{id:'L',name:'灯',direction:7,on:true}],triggers:{'2,0':{kind:'rotate',lampId:'L',turn:1,steps:2,once:false}} });
  let run = move(level,createRun(level),'1,0'); const before = structuredClone(run);
  assert.equal(shadowData(level,run).nodes.has('2,1'),true);
  run = move(level,run,'2,0');
  assert.equal(run.lamps[0].direction,1);
  assert.deepEqual(before.lamps,createRun(level).lamps);
  assert.equal(shadowData(level,run).nodes.has('2,1'),false);
  run = move(level,run,'2,1');assert.equal(coverage(level,run).won,false);
  assert.deepEqual(coverage(level,run).missingEdges,[edgeKey('1,0','1,1')]);
});
test('toggle removes old shadows and does not mutate editable initial lamp state', () => {
  const level = fixture({ edges:[['0,0','1,0'],['1,0','2,0'],['2,0','2,1']],active:['0,0','1,0','2,0','1,1','2,1'],lamps:[{id:'L',name:'灯',direction:7,on:true}],triggers:{'2,0':{kind:'toggle',lampId:'L',turn:1,steps:1,once:false}} });
  let run = move(level,createRun(level),'1,0'); assert.equal(shadowData(level,run).nodes.size,2);
  run = move(level,run,'2,0'); assert.equal(shadowData(level,run).nodes.size,0);
  run=move(level,run,'2,1');
  assert.equal(level.lamps[0].on,true);
});
test('multiple lamps union edge coverage, while exact and sequence nodes still require physical visits', () => {
  const level = fixture({ edges:[['0,0','1,0'],['0,1','1,1'],['1,1','2,1']],active:['0,0','1,0','1,1','0,1','2,1'],lamps:[{id:'L1',name:'灯1',direction:7,on:true},{id:'L2',name:'灯2',direction:0,on:true}],exact:[{node:'1,1',order:3}],sequence:['1,1'] });
  let run=move(level,createRun(level),'1,0');
  assert.equal(coverage(level,run).missingEdges.length,0);
  assert.equal(coverage(level,run).coveredEdges.size,3);
  assert.equal(coverage(level,run).won,false);
  assert.equal(coverage({...level,sequence:[]},run).won,false);
  assert.equal(coverage({...level,exact:[]},run).won,false);
  assert.equal(coverage({...level,exact:[],sequence:[]},run).won,true);
});
test('loops can revisit a switch, but cannot redraw a line; once-only switch does not fire again', () => {
  const level = fixture({ repeatNodes:true,edges:[['0,0','1,0'],['1,0','1,1'],['1,1','0,1'],['0,1','0,0']],active:['0,0','1,0','1,1','0,1'],lamps:[{id:'L',name:'灯',direction:4,on:true}],triggers:{'0,1':{kind:'toggle',lampId:'L',turn:1,steps:1,once:false},'0,0':{kind:'rotate',lampId:'L',turn:1,steps:1,once:false}} });
  let run=createRun(level); assert.equal(run.lamps[0].direction,4);
  for(const node of ['1,0','1,1','0,1','0,0']) run=move(level,run,node);
  assert.equal(run.lamps[0].direction,5);
  assert.equal(advance(level,run,'1,0').ok,false);
  const every=fixture({repeatNodes:true,lamps:[{id:'L',name:'灯',direction:7,on:true}],triggers:{'1,0':{kind:'rotate',lampId:'L',turn:1,steps:1,once:true}}});
  let s=move(every,createRun(every),'1,0');
  s={...s,path:['0,0'],used:[]}; s=move(every,s,'1,0'); assert.equal(s.lamps[0].direction,0);
});
test('JSON round-trip preserves constraints and triggers; corrupt references are rejected', () => {
  const level=fixture({lamps:[{id:'L',name:'灯',direction:7,on:true}],triggers:{'1,0':{kind:'rotate',lampId:'L',turn:-1,steps:2,once:true}},exact:[{node:'1,1',order:3}],sequence:['1,0','1,1']});
  assert.deepEqual(normalizeLevel(JSON.parse(JSON.stringify(level))),level);
  assert.throws(()=>normalizeLevel({...level,edges:[['0,0','2,0']]}),/相邻/);
  assert.throws(()=>normalizeLevel({...level,lamps:[]}),/已有的灯/);
  assert.throws(()=>normalizeLevel({...level,exact:[{node:'1,1',order:3},{node:'1,0',order:3}]}),/两次/);
  assert.ok(validateForPlay({...level,start:null}).length);
  assert.ok(validateForPlay({...level,exact:[{node:'1,1',order:1}]}).length);
});
test('browser persistence failures produce an error status rather than a saved-success claim', () => {
  for(const failure of [false,true]) {
    const {context,writes,messages,failStorage}=libraryHarness();failStorage(failure);context.saveLevel();
    assert.equal(messages.at(-1).kind,failure?'error':'success');
    if(failure){assert.match(messages.at(-1).message,/无法保存/);assert.equal(context.library.length,0);assert.equal(context.currentId,null);}
    else {assert.equal(writes.length,1);assert.equal(writes[0].value.version,2);}
  }
});
test('save as new creates independent levels; saving changes only updates the active one',()=>{
  const {context:c}=libraryHarness();c.level.title='第一关';c.saveLevel();const first=c.currentId;
  c.level.title='第二关';c.level.edges.push(['1,1','2,1']);c.level.active.push('2,1');c.saveLevelAsNew();const second=c.currentId;
  assert.notEqual(first,second);assert.equal(c.library.length,2);
  assert.equal(c.library.find(x=>x.id===first).level.title,'第一关');
  assert.equal(c.library.find(x=>x.id===second).level.title,'第二关');
  assert.equal(c.library.find(x=>x.id===first).level.edges.length,2);
  assert.equal(c.library.find(x=>x.id===second).level.edges.length,3);
  c.level.title='第二关修改';c.saveLevel();assert.equal(c.library.length,2);
  assert.equal(c.library.find(x=>x.id===first).level.title,'第一关');
  assert.equal(c.library.find(x=>x.id===second).level.title,'第二关修改');
  c.saveLevelAsNew();assert.equal(c.library.length,3);assert.equal(c.level.title,'第二关修改（副本）');
});
test('deleting current and other levels is independent, recoverable and never resurrects on switching',()=>{
  const {context:c,writes}=libraryHarness();c.level.title='A';c.saveLevel();const a=c.currentId;c.saveLevelAsNew();const b=c.currentId;
  c.deleteSavedLevel(a);assert.equal(c.library.length,1);assert.equal(c.currentId,b);assert.equal(c.deletedLevels.length,1);
  c.deleteSavedLevel(b);assert.equal(c.library.length,0);assert.equal(c.currentId,null);assert.equal(c.level.edges.length,0);
  assert.equal(writes.at(-1).value.deleted.length,2);
  c.restoreDeletedLevel();assert.equal(c.library.length,1);assert.equal(c.library[0].id,b);
  c.openSavedLevel(b);assert.equal(c.currentId,b);assert.equal(c.library.length,1);
  c.restoreDeletedLevel();assert.equal(c.library.length,2);assert.equal(c.library[0].id,a);
  c.undoStack.push(fixture());c.openSavedLevel(a);assert.equal(c.undoStack.length,0);
});
test('failed deletes and restores preserve the library and its recovery records',()=>{
  const {context:c,failStorage,messages}=libraryHarness();c.saveLevel();const id=c.currentId;
  failStorage(true);c.deleteSavedLevel(id);assert.equal(c.library.length,1);assert.equal(c.currentId,id);assert.equal(c.deletedLevels.length,0);assert.equal(messages.at(-1).kind,'error');
  failStorage(false);c.deleteSavedLevel(id);assert.equal(c.library.length,0);assert.equal(c.deletedLevels.length,1);
  failStorage(true);c.restoreDeletedLevel();assert.equal(c.library.length,0);assert.equal(c.deletedLevels.length,1);assert.equal(messages.at(-1).kind,'error');
});
test('unfinished order rules can be retained in a saved draft without relaxing play validation',()=>{
  const level=fixture({exact:[{node:'1,1',order:10}]});
  assert.throws(()=>normalizeLevel(level),/指定步数/);
  const restored=normalizeLevel(level,{allowIncomplete:true});assert.equal(restored.exact[0].order,10);assert.ok(validateForPlay(restored).some(x=>x.includes('超出')));
  const {context:c,writes}=libraryHarness();c.level=restored;assert.equal(c.saveLevel(),true);assert.equal(writes.at(-1).value.library[0].level.exact[0].order,10);
});
test('previous multi-level storage migrates intact, and the atomic state takes precedence after deletion',()=>{
  const first={id:'a',level:fixture({title:'A'})},second={id:'b',level:fixture({title:'B'})};
  const values=new Map([
    ['one-line-editor-qa-draft-v1',JSON.stringify({id:'b',level:second.level})],
    ['one-line-editor-qa-library-v1',JSON.stringify([first,second])]
  ]);
  const prefix=appSource.slice(appSource.indexOf('const $'),appSource.indexOf('\nfunction status'));
  function load(){const c={document:{getElementById:()=>({})},location:{search:'?qa=1'},URLSearchParams,blankLevel,normalizeLevel,localStorage:{getItem:key=>values.get(key)||null},captured:null};vm.runInNewContext(prefix+'\ncaptured={level,library,deletedLevels,currentId};',c);return c.captured;}
  let state=load();assert.equal(state.library.length,2);assert.equal(state.currentId,'b');
  values.set('one-line-editor-qa-draft-v1',JSON.stringify({id:'b',level:fixture({title:'不同名称的旧草稿'})}));
  state=load();assert.equal(state.library.length,2);assert.equal(state.level.title,'不同名称的旧草稿');assert.equal(state.currentId,null);
  values.set('one-line-editor-qa-state-v2',JSON.stringify({version:2,draft:{id:'b',level:second.level},library:[second],deleted:[{record:first,index:0}]}));
  state=load();assert.equal(state.library.length,1);assert.equal(state.library[0].id,'b');assert.equal(state.deletedLevels[0].record.id,'a');
});
test('direction nodes set a fixed lamp direction, preserve the initial lamp, and round-trip through JSON',()=>{
  for(let direction=0;direction<8;direction++){
    const level=fixture({lamps:[{id:'L',name:'灯',direction:7,on:true}],triggers:{'1,0':{kind:'direction',lampId:'L',direction,turn:1,steps:1,once:false}}});
    const restored=normalizeLevel(JSON.parse(JSON.stringify(level)));
    const run=move(restored,createRun(restored),'1,0');
    assert.equal(run.lamps[0].direction,direction);
    assert.equal(level.lamps[0].direction,7);
    assert.match(run.lastEvent,new RegExp(`朝${DIRECTIONS[direction].name}`));
  }
  const invalid=fixture({lamps:[{id:'L',name:'灯',direction:7,on:true}],triggers:{'1,0':{kind:'direction',lampId:'L',direction:8}}});
  assert.throws(()=>normalizeLevel(invalid),/八方向/);
});
test('legacy files cannot hide a drawn route by excluding its endpoints from the old selection list',()=>{
  const level=normalizeLevel(fixture({active:['0,0']}));
  assert.deepEqual(new Set(level.active),new Set(['0,0','1,0','1,1']));
});
test('importing or creating a level resets the current tool and the return-from-play tool together',()=>{
  const source=readFileSync(new URL('../public/editor/editor.mjs',import.meta.url),'utf8');
  const replace=source.match(/function replaceLevel\(next, id = null\) \{[\s\S]*?\n\}/)[0];
  const change=source.match(/function changeStage\(next\) \{[\s\S]*?\n\}/)[0];
  const context={level:fixture(),incoming:fixture(),stage:4,lastEditorTool:4,undoStack:[],redoStack:[],currentId:null,selected:null,anchor:null,run:null,erase:false,pointerId:null,playHistory:[],
    clone:structuredClone,persist(){},render(){},cancelPointer(){},validateForPlay:()=>[],createRun,status(){},checkResult(){},board:{focus(){}}
  };
  vm.runInNewContext(`${replace}\n${change}\nreplaceLevel(incoming); changeStage(5); changeStage(lastEditorTool);`,context);
  assert.equal(context.stage,1);
  assert.equal(context.lastEditorTool,1);
});

test('manual reference marks round-trip without adding fields to old levels or changing the win rules',()=>{
  const original=normalizeLevel(fixture());assert.equal(Object.hasOwn(original,'solutionEdges'),false);
  const marked=structuredClone(original);setSolutionEdges(marked,marked.edges.map(edge=>edgeKey(...edge)));
  assert.deepEqual(normalizeLevel(JSON.parse(JSON.stringify(marked))),marked);
  assert.deepEqual(coverage(marked,createRun(marked)),coverage(original,createRun(original)));
  assert.equal(coverage(marked,createRun(marked)).won,false);
  assert.throws(()=>normalizeLevel({...original,solutionEdges:['0,0|4,4']}),/参考解/);
  assert.throws(()=>normalizeLevel({...original,solutionEdges:['0,0|1,0','0,0|1,0']}),/参考解/);
});
test('drawing a reference first creates green route marks; later ordinary routes remain unmarked',()=>{
  const context={level:blankLevel(),markingSolution:true,point,idAt,edgeKey,setSolutionEdges,commit(change){change();},status(){}};
  vm.runInNewContext(sourceFunction('connect')+"\nconnect('0,0','2,0'); markingSolution=false; connect('2,0','2,1');",context);
  assert.equal(context.level.edges.length,3);assert.equal(context.level.active.length,4);
  assert.deepEqual(context.level.solutionEdges,['0,0|1,0','1,0|2,0']);
  assert.equal(context.level.solutionEdges.includes('2,0|2,1'),false);
});
test('unmarking keeps the route; deleting a route cleans only its reference mark and undo restores both',()=>{
  const original=fixture();setSolutionEdges(original,original.edges.map(edge=>edgeKey(...edge)));
  const unmarked=structuredClone(original);setSolutionEdges(unmarked,[edgeKey('0,0','1,0')],false);
  assert.equal(unmarked.edges.length,2);assert.deepEqual(unmarked.solutionEdges,[edgeKey('1,0','1,1')]);
  const context={level:structuredClone(original),selected:null,stage:1,allRouteNodes,setSolutionEdges};
  context.level.edges.shift();vm.runInNewContext(sourceFunction('cleanup')+'\ncleanup();',context);
  assert.deepEqual(context.level.solutionEdges,[edgeKey('1,0','1,1')]);
  context.level=structuredClone(original);assert.equal(context.level.solutionEdges.length,2);
  setSolutionEdges(unmarked,unmarked.solutionEdges,false);assert.equal(Object.hasOwn(unmarked,'solutionEdges'),false);
});
test('saved reference marks remain independent when a level is duplicated or reopened',()=>{
  const {context:c}=libraryHarness();setSolutionEdges(c.level,[edgeKey('0,0','1,0')]);c.saveLevel();const first=c.currentId;
  c.saveLevelAsNew();const second=c.currentId;
  setSolutionEdges(c.level,[edgeKey('1,0','1,1')]);c.saveLevel();
  assert.deepEqual(c.library.find(item=>item.id===first).level.solutionEdges,[edgeKey('0,0','1,0')]);
  assert.equal(c.library.find(item=>item.id===second).level.solutionEdges.length,2);
  c.openSavedLevel(first);assert.equal(c.level.solutionEdges.length,1);
});
test('whole-library export preserves saved order and mechanisms while retaining a different draft separately',()=>{
  const saved=fixture({title:'8',repeatNodes:true,shadowOverlap:'forbid',outro:'swipe-up',lamps:[{id:'lamp-original',name:'灯 1',direction:6,on:true}],triggers:{'1,0':{kind:'rotate',lampId:'lamp-original',turn:1,steps:2,once:false}}});
  setSolutionEdges(saved,[edgeKey('0,0','1,0')]);
  const records=[{id:'first-original',level:fixture({title:'1'})},{id:'last-original',level:saved}];
  const draft=structuredClone(saved);draft.title='8 当前草稿';
  const before=JSON.stringify({records,draft});
  const c={library:records,level:draft,currentId:'last-original',clone:structuredClone,location:{href:'http://127.0.0.1:4173/editor/'},STATE_KEY:'one-line-editor-state-v2',exported:null};
  vm.runInNewContext(sourceFunction('libraryExport')+'\nexported=libraryExport();',c);
  const exported=JSON.parse(JSON.stringify(c.exported));
  assert.deepEqual(exported.levels,records.map(record=>record.level));
  assert.deepEqual(exported.levelIds,records.map(record=>record.id));
  assert.deepEqual(exported.draft,{id:'last-original',savedOrder:2,matchesSaved:false,level:draft});
  assert.equal(JSON.stringify({records,draft}),before);
  c.exported.levels[1].triggers['1,0'].steps=1;c.exported.draft.level.title='changed';
  assert.equal(JSON.stringify({records,draft}),before);
});
test('whole-library export identifies an unchanged saved draft and an unlisted new draft without saving either',()=>{
  const saved=fixture();
  const c={library:[{id:'original',level:saved}],level:structuredClone(saved),currentId:'original',clone:structuredClone,location:{href:'http://127.0.0.1:4173/editor/'},STATE_KEY:'one-line-editor-state-v2',exported:null};
  vm.runInNewContext(sourceFunction('libraryExport')+'\nexported=libraryExport();',c);
  assert.equal(c.exported.draft.matchesSaved,true);
  c.currentId=null;c.level=blankLevel();
  vm.runInNewContext('exported=libraryExport();',c);
  assert.equal(c.exported.draft.matchesSaved,null);assert.equal(c.exported.draft.savedOrder,null);
  assert.equal(c.exported.levels.length,1);assert.deepEqual(c.library[0].level,saved);
});
test('library import updates original IDs without deleting other levels or losing a separate draft',()=>{
  const original=fixture({title:'1'}),other=fixture({title:'unrelated'});
  const changed=fixture({title:'1',cols:5,rows:5,repeatNodes:true,outro:'swipe-up',shadowOverlap:'forbid',lamps:[{id:'L',name:'灯 1',direction:6,on:true}],triggers:{'1,0':{kind:'rotate',lampId:'L',turn:1,steps:2,once:false}}});
  setSolutionEdges(changed,[edgeKey('0,0','1,0')]);
  const library=[{id:'original',level:original},{id:'other',level:other}];
  const input={type:'one-line-light-library',version:1,levelIds:['original','added'],levels:[changed,fixture({title:'2'})],draft:{id:'original',level:{...changed,title:'separate draft'}}};
  const before=JSON.stringify({library,input});const merged=mergeLibraryExport(library,input);
  assert.deepEqual(merged.library.map(record=>record.id),['original','other','added']);
  assert.deepEqual(merged.library[0].level,normalizeLevel(changed));assert.equal(merged.library[1],library[1]);
  assert.equal(merged.draft.id,'original');assert.equal(merged.draft.level.title,'separate draft');
  assert.equal(JSON.stringify({library,input}),before);
});
test('corrupt library imports are rejected before replacing any saved definitions',()=>{
  const library=[{id:'original',level:fixture()}],before=JSON.stringify(library);
  const valid={type:'one-line-light-library',version:1,levelIds:['original'],levels:[fixture()],draft:{id:'original',level:fixture()}};
  assert.throws(()=>mergeLibraryExport(library,{...valid,levelIds:['original','original'],levels:[fixture(),fixture()]}),/ID/);
  assert.throws(()=>mergeLibraryExport(library,{...valid,draft:{...valid.draft,id:'missing'}}),/草稿/);
  assert.throws(()=>mergeLibraryExport(library,{...valid,levels:[{...fixture(),cols:3,edges:[['4,0','4,1']]}]}),/路线端点/);
  assert.equal(JSON.stringify(library),before);
});
