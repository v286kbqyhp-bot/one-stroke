from pathlib import Path
s=Path('public/previews/light-art.mjs').read_text()
a=s.index('svg.innerHTML=');b=s.index('function select(index)')
body=s[a:b]
body=body.replace('<rect x="138" y="12" width="117" height="34" rx="17" fill="#070809"/>','').replace('<rect x="130" y="768" width="133" height="5" rx="3" fill="#303337"/>','')
body=body.replace('role="button" tabindex="0" aria-label="开关圆灯"','aria-label="太阳"')
body=body.replace('r="27" fill="transparent"','r="${Math.max(22,radius)}" fill="transparent"')
body=body.replace('class="eye" data-eye="${id}"', 'class="eye" data-eye="${id}" role="button" tabindex="-1" aria-label="${label(id)}"')
body=body.replace('function ribbon(a,b,width=16)', 'function ribbon(a,b,width=radius*.67)')
body=body.replace('*56','*step')
body=body.replace("$('lamp').setAttribute('transform',", "$('lamp').style.display=level.lamps.length?'':'none';$('lamp').setAttribute('transform',")
body=body.replace('shadowRibbon(xy(run.path[i-1]),xy(run.path[i]),sx,sy)', 'shadowRibbon(xy(run.path[i-1]),xy(run.path[i]),sx,sy,radius*.67)')
body=body.replace('ribbon(xy(run.path.at(-1)),tail,14)', 'ribbon(xy(run.path.at(-1)),tail,radius*.58)')
body=body.replace('shadowRibbon(xy(run.path.at(-1)),tail,sx,sy,14)', 'shadowRibbon(xy(run.path.at(-1)),tail,sx,sy,radius*.58)')
body=body.replace('shadowBall(p,24,sx,sy)', 'shadowBall(p,radius,sx,sy)')
body=body.replace("$('projection').setAttribute('opacity',power)", "$('projection').setAttribute('opacity',run.path.length>1?power:0)")
body=body.replace('Math.pow(Math.max(0,Math.cos(time*1.1+state.phase)),36)', 'Math.pow(Math.max(0,Math.cos(time*1.1+state.phase)),240)')
body=body.replace('state.open+=(opening-state.open)*(1-Math.exp(-18*dt))', 'state.open+=(opening-state.open)*(1-Math.exp(-42*dt))')
body=body.replace('scale(${s} ${1-state.pop*.05})','scale(${s*radius/24} ${(1-state.pop*.05)*radius/24})')
body=body.replace('if(focus)opening=.96;', 'if(focus)opening=1;')
# Static markers use the editor icons unchanged; outside the eye so its identity stays readable.
insert="""
$('nodes').insertAdjacentHTML('afterend',`<g id="properties" pointer-events="none">${ids.map(id=>{const p=xy(id),tr=level.triggers[id],exact=level.exact.find(r=>r.node===id);return `${tr?`<g transform="translate(${p.x+radius*.73} ${p.y+radius*.73})"><circle r="10" fill="#f0f4e7" stroke="#7d9c4d"/><g transform="scale(.7)" fill="none" stroke="#46583a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPaths(tr)}</g></g>`:''}${exact?`<text x="${p.x}" y="${p.y-radius-5}" text-anchor="middle" fill="#46583a" font-size="11">${exact.order}</text>`:''}`;}).join('')}</g>`);
"""
body=body.replace('function ribbon(',insert+'function ribbon(')
body=body.replace("document.addEventListener('visibilitychange',", "listen(document,'visibilitychange',")
head="""import {createRun,advance,coverage,clone,DIRECTIONS,label,point} from './editor/engine.mjs';
import {shadowBall,shadowRibbon} from './previews/shadow-geometry.mjs';
import {iconPaths} from './game-icons.mjs';
export function mountArtGame({level,svg,onWin,onEvent=()=>{}}){
const $=id=>svg.querySelector(`#${id}`),abort=new AbortController();
const listen=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:abort.signal});
const directions=DIRECTIONS.map(d=>[d.x,d.y]);
const ids=[...level.active],coords=ids.map(point),xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1]);
const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
const spanX=Math.max(...xs)-Math.min(...xs),spanY=Math.max(...ys)-Math.min(...ys);
const step=Math.min(ids.length===2?260:76,(level.lamps.length?168:260)/Math.max(1,spanX),250/Math.max(1,spanY));
const radius=ids.length===2?36:Math.min(24,step*.32);
const xy=id=>{const [x,y]=point(id);return{x:196+(x-cx)*step,y:380+(y-cy)*step};};
let run=createRun(level),history=[],finished=false;
let angle=level.lamps[0]?.direction||0,target=angle,velocity=0,power=level.lamps[0]?.on?1:0,on=!!level.lamps[0]?.on,hover=null,pressed=null,pointerId=null,cursor=xy(level.start),tail={...cursor},time=0,last=0,frame=0;
let lookPoint=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),eyeStates=new Map(ids.map((id,i)=>[id,{open:0,pop:0,gx:0,gy:0,phase:i*1.79}]));
"""
foot="""
function sync(){
 const lamp=run.lamps[0];on=!!lamp?.on;
 if(lamp){let delta=lamp.direction-((target%8)+8)%8;if(delta>4)delta-=8;if(delta<-4)delta+=8;target+=delta;}
 svg.dataset.path=JSON.stringify(run.path);svg.dataset.covered=String(coverage(level,run).coveredEdges.size);
 svg.dataset.won=String(coverage(level,run).won);svg.setAttribute('aria-label',`第 ${level.title} 关，${label(run.path.at(-1))}`);
 onEvent(run.lastEvent);
 if(coverage(level,run).won&&!finished){finished=true;pointerId=null;pressed=null;onWin();}
}
function pos(e){const r=svg.getBoundingClientRect();return{x:(e.clientX-r.left)*393/r.width,y:(e.clientY-r.top)*790/r.height};}
function hit(p){return ids.find(id=>{const q=xy(id);return Math.hypot(p.x-q.x,p.y-q.y)<Math.min(step*.46,Math.max(radius,22));});}
function choose(next){
 if(finished||!next||next===run.path.at(-1))return;
 if(next===run.path.at(-2)&&history.length)run=history.pop();
 else{const result=advance(level,run,next);if(!result.ok){onEvent(result.reason);return;}history.push(clone(run));run=result.state;}
 pressed=run.path.at(-1);eyeStates.get(pressed).pop=reduced.matches?0:1;tail=xy(pressed);sync();
}
listen(document,'pointermove',e=>{lookPoint=pos(e);});
listen(document.documentElement,'pointerleave',()=>{lookPoint=null;});
listen(document,'pointerup',e=>{if(e.pointerType==='touch')lookPoint=null;});
listen(svg,'pointerdown',e=>{if(finished||pointerId!==null||e.button!==0)return;cursor=pos(e);const id=hit(cursor);if(id!==run.path.at(-1))return;pointerId=e.pointerId;pressed=id;tail=xy(id);eyeStates.get(id).pop=reduced.matches?0:1.4;svg.setPointerCapture(pointerId);e.preventDefault();});
listen(svg,'pointermove',e=>{const old=cursor;cursor=pos(e);const id=hit(cursor);if(id!==hover&&id)eyeStates.get(id).pop=reduced.matches?0:.6;hover=id;if(e.pointerId!==pointerId||finished)return;
const count=Math.max(1,Math.ceil(Math.hypot(cursor.x-old.x,cursor.y-old.y)/6));for(let n=1;n<=count;n++)choose(hit({x:old.x+(cursor.x-old.x)*n/count,y:old.y+(cursor.y-old.y)*n/count}));});
function release(e){if(e.pointerId===pointerId){pointerId=null;pressed=null;}}
listen(svg,'pointerup',release);listen(svg,'pointercancel',release);listen(svg,'lostpointercapture',release);listen(svg,'pointerleave',()=>{hover=null;});
listen(svg,'keydown',e=>{const dirs={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]};if(!dirs[e.key]||finished)return;e.preventDefault();const [x,y]=point(run.path.at(-1)),[dx,dy]=dirs[e.key];choose(`${x+dx},${y+dy}`);pressed=null;});
sync();start();
return {destroy(){abort.abort();cancelAnimationFrame(frame);},getState:()=>clone(run)};
}
"""
Path('public/game.mjs').write_text(head+body+foot)
e=Path('public/editor/editor.mjs').read_text();a=e.index('function iconPaths(');b=e.index('function iconSVG(',a)
Path('public/game-icons.mjs').write_text("// Reused from editor/editor.mjs; preserves the user's existing mechanism symbols.\nimport {DIRECTIONS} from './editor/engine.mjs';\nexport "+e[a:b])
p=Path('public/previews/light-art.mjs');s=p.read_text().replace(')),36)', ')),240)').replace('Math.exp(-18*dt)','Math.exp(-42*dt)');p.write_text(s)
