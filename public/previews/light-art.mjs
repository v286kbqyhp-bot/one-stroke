import {createRun,advance,coverage,clone} from '../editor/engine.mjs';
import {shadowBall,shadowRibbon} from './shadow-geometry.mjs';
const $=id=>document.getElementById(id),svg=$('scene');
const directions=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]],names=['上','右上','右','右下','下','左下','左','左上'];
const ids=[];for(let y=0;y<3;y++)for(let x=0;x<4;x++)ids.push(`${x},${y}`);
const xy=id=>{const [x,y]=id.split(',').map(Number);return{x:112+x*56,y:324+y*56};};
const level={version:1,type:'one-line-light-editor',cols:4,rows:3,active:ids,start:'1,1',repeatNodes:true,exact:[],sequence:[],triggers:{},lamps:[{id:'light',name:'灯',direction:0,on:true}],edges:[]};
ids.forEach(id=>{const[x,y]=id.split(',').map(Number);if(x<3)level.edges.push([id,`${x+1},${y}`]);if(y<2)level.edges.push([id,`${x},${y+1}`]);});
let run=createRun(level),history=[];history.push(clone(run));run=advance(level,run,'2,1').state;
let angle=0,target=0,velocity=0,power=1,on=true,hover=null,pressed=null,pointerId=null,cursor={x:224,y:380},tail={...cursor},time=0,last=0,frame=0;
let lookPoint=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),eyeStates=new Map(ids.map((id,i)=>[id,{open:0,pop:0,gx:0,gy:0,phase:i*1.79}]));
svg.innerHTML=`<defs>
<radialGradient id="sunGlow"><stop offset=".5" stop-color="#ffdc55" stop-opacity=".48"/><stop offset=".75" stop-color="#ffe88b" stop-opacity=".22"/><stop offset="1" stop-color="#ffe88b" stop-opacity="0"/></radialGradient>
<radialGradient id="skinYellow" cx="30%" cy="25%" r="92%"><stop offset=".72" stop-color="#f8ce35"/><stop offset=".72" stop-color="#dca723"/></radialGradient>
<radialGradient id="skinBlack" cx="30%" cy="25%" r="92%"><stop offset=".72" stop-color="#343c35"/><stop offset=".72" stop-color="#202820"/></radialGradient>
<radialGradient id="green" cx="42%" cy="30%" r="88%"><stop offset=".68" stop-color="#b8d879"/><stop offset=".68" stop-color="#84ac53"/></radialGradient>
<linearGradient id="tendon" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffe26b"/><stop offset=".45" stop-color="#f5c82c"/><stop offset="1" stop-color="#c79718"/></linearGradient>
<filter id="penumbra" x="-35%" y="-35%" width="170%" height="170%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="3.8"/></filter>
<filter id="umbra" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.1"/></filter>
<g id="silhouette"></g>
${ids.map((id,i)=>`<clipPath id="lid${i}"><path id="opening${i}"/></clipPath>`).join('')}
</defs><rect width="393" height="790" fill="white"/><rect x="138" y="12" width="117" height="34" rx="17" fill="#070809"/>
<g id="rails"></g><g id="projection"><use href="#silhouette" fill="#252b27" opacity=".32"/></g><g id="connections"></g><g id="nodes"></g>
<g id="lamp" role="button" tabindex="0" aria-label="开关圆灯"><circle id="sunHalo" r="52" fill="url(#sunGlow)" pointer-events="none"/><circle r="34" fill="#353c32"/><g id="bulb"><circle r="34" fill="#ffd547"/><circle r="29" fill="#fff3ae"/></g></g><rect x="130" y="768" width="133" height="5" rx="3" fill="#303337"/>`;
$('rails').innerHTML=level.edges.map(([a,b])=>{a=xy(a);b=xy(b);return `<path d="M${a.x} ${a.y+1}L${b.x} ${b.y+1}" stroke="#f5f5f2" stroke-width="4"/><path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="#d9ddd5" stroke-width="1.1"/>`;}).join('');
$('nodes').innerHTML=ids.map((id,i)=>{const p=xy(id);return `<g class="eye" data-eye="${id}" transform="translate(${p.x} ${p.y})"><g id="body${i}"><circle id="skin${i}" r="24" fill="url(#skinBlack)"/><path id="glint${i}" d="M-10-17Q0-22 10-17Q7-12 0-12Q-7-12-10-17Z" fill="#fff3a0"/><g clip-path="url(#lid${i})"><g transform="scale(.36) translate(-216 -239)"><path fill="#a7c95a" d="M180 192C210 177 245 184 262 210C279 237 271 269 248 283C219 301 185 291 170 267C153 242 158 208 180 192Z"/><g id="whiteLight${i}"><path fill="#c7df86" d="M182 202C199 187 229 186 247 203C222 198 198 211 188 229C179 244 179 257 183 273C163 256 164 220 182 202Z"/></g></g><g id="gaze${i}"><ellipse cx="0" cy="0" rx="9.72" ry="10.8" fill="#202621"/></g></g><path id="upper${i}" stroke="#1f2816" stroke-opacity=".38" stroke-width="2" fill="none" stroke-linecap="round"/><path id="lower${i}" stroke="#e9ecbd" stroke-opacity=".24" stroke-width="1" fill="none" stroke-linecap="round"/></g><circle r="27" fill="transparent"/></g>`;}).join('');
function ribbon(a,b,width=16){const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<1)return '';const nx=-dy/len,ny=dx/len,mid=Math.max(2.3,8-len*.045);const p=(t,w)=>`${a.x+dx*t+nx*w},${a.y+dy*t+ny*w}`;return `M${p(0,width)}C${p(.32,mid)} ${p(.68,mid)} ${p(1,width)}L${p(1,-width)}C${p(.68,-mid)} ${p(.32,-mid)} ${p(0,-width)}Z`;}
function redraw(dt,now){
 time=now/1000;
 if(reduced.matches){angle=target;power=on?1:0;}else{velocity+=(145*(target-angle)-25*velocity)*dt;angle+=velocity*dt;power+=((on?1:0)-power)*(1-Math.exp(-10*dt));}
 if(Math.abs(angle-target)<.0001&&Math.abs(velocity)<.001){angle=target;velocity=0;}
 const a=angle*Math.PI/4,ux=Math.sin(a),uy=-Math.cos(a),f=((angle%8)+8)%8,k=Math.floor(f),t=f-k,d=directions[k],e=directions[(k+1)%8];
 const sx=-(d[0]*(1-t)+e[0]*t)*56,sy=-(d[1]*(1-t)+e[1]*t)*56;
 $('lamp').setAttribute('transform',`translate(${196+ux*158} ${380+uy*246})`);$('sunHalo').setAttribute('opacity',power);$('sunHalo').setAttribute('r',38+14*Math.abs(uy));$('bulb').setAttribute('opacity',power);$('bulb').setAttribute('transform',`scale(${.8+.2*power})`);$('lamp').setAttribute('aria-pressed',String(on));
 for(const id of ['skinYellow','skinBlack','green']){$(id).setAttribute('cx',`${50+ux*30*power}%`);$(id).setAttribute('cy',`${50+uy*30*power}%`);}
 const hand=new Set(run.path);let silhouette='',paths='';
 for(let i=1;i<run.path.length;i++){const path=ribbon(xy(run.path[i-1]),xy(run.path[i]));silhouette+=shadowRibbon(xy(run.path[i-1]),xy(run.path[i]),sx,sy);paths+=`<path d="${path}" fill="url(#tendon)"/>`;}
 if(pointerId!==null){tail.x+=(cursor.x-tail.x)*(1-Math.exp(-28*dt));tail.y+=(cursor.y-tail.y)*(1-Math.exp(-28*dt));const path=ribbon(xy(run.path.at(-1)),tail,14);silhouette+=shadowRibbon(xy(run.path.at(-1)),tail,sx,sy,14);paths+=`<path d="${path}" fill="url(#tendon)"/>`;}
 for(const id of hand){const p=xy(id);silhouette+=shadowBall(p,24,sx,sy);}
 $('silhouette').innerHTML=silhouette;$('connections').innerHTML=paths;$('projection').setAttribute('transform',`translate(${sx} ${sy})`);$('projection').setAttribute('opacity',power);
 const shades=coverage(level,run).shadow.nodes;
 ids.forEach((id,i)=>{const state=eyeStates.get(id),p=xy(id),active=hand.has(id),lit=on&&shades.has(id),focus=hover===id,isPressed=pressed===id;let opening=active||lit?1:0;
 if(focus)opening=.96;if(isPressed)opening=1;
 const blink=!reduced.matches&&active&&!focus&&!isPressed?Math.pow(Math.max(0,Math.cos(time*1.1+state.phase)),240):0;
 opening*=1-blink;state.open+=(opening-state.open)*(1-Math.exp(-42*dt));state.pop*=Math.exp(-11*dt);
 const o=state.open,h=23*o,top=`M-22 0Q0 ${-2*h} 22 0`,bottom=`M-22 0Q0 ${2*h} 22 0`;
 $('opening'+i).setAttribute('d',`${top}Q0 ${2*h} -22 0Z`);$('upper'+i).setAttribute('d',o<.08?'M-17-2Q0 12 17-2':top);$('upper'+i).setAttribute('stroke',active?'#735519':'#a5bd8c');$('upper'+i).setAttribute('stroke-opacity',o<.08?'.85':'.5');$('upper'+i).setAttribute('stroke-width',o<.08?'3':'2');$('lower'+i).setAttribute('d',bottom);$('lower'+i).setAttribute('opacity',Math.min(1,o*5));$('skin'+i).setAttribute('fill',`url(#${active?'skinYellow':'skinBlack'})`);
 const wobble=reduced.matches?0:(focus?Math.sin(time*7)*1.3:Math.sin(time*1.4+state.phase)*.45),s=1+state.pop*.12;
 $('body'+i).setAttribute('transform',`rotate(${wobble}) scale(${s} ${1-state.pop*.05})`);
 let gx=5.4,gy=0;if(lookPoint){const dx=lookPoint.x-p.x,dy=lookPoint.y-p.y,l=Math.max(70,Math.hypot(dx,dy));gx=dx/l*6;gy=dy/l*5;}else if(!reduced.matches){gx+=Math.sin(time*.65+state.phase)*1.5;gy=Math.sin(time*.4+state.phase)*1.5;}
 const follow=reduced.matches?1:1-Math.exp(-20*dt);state.gx+=(gx-state.gx)*follow;state.gy+=(gy-state.gy)*follow;
 $('whiteLight'+i).setAttribute('transform',`rotate(${angle*45+45} 216 239)`);$('whiteLight'+i).setAttribute('opacity',power);
 $('glint'+i).setAttribute('transform',`rotate(${angle*45})`);$('glint'+i).setAttribute('fill',active?'#fff3a0':'#64735e');$('glint'+i).setAttribute('opacity',power);
 $('gaze'+i).setAttribute('transform',`translate(${state.gx} ${state.gy})`);
 });
}
function tick(now){const dt=Math.min((now-last)/1000||.016,.033);last=now;redraw(dt,now);frame=requestAnimationFrame(tick);}
function start(){cancelAnimationFrame(frame);last=performance.now();frame=requestAnimationFrame(tick);}document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(frame);else start();});
function select(index){let delta=index-((angle%8)+8)%8;if(delta>4)delta-=8;if(delta< -4)delta+=8;target=angle+delta;run.lamps[0].direction=index;document.querySelectorAll('[data-dir]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.dir===index)));}
function toggle(){on=!on;run.lamps[0].on=on;$('power').setAttribute('aria-pressed',String(on));$('power').textContent=on?'关灯':'开灯';}
$('directions').innerHTML=[7,0,1,6,null,2,5,4,3].map(i=>i===null?'<span></span>':`<button data-dir="${i}" aria-pressed="${i===0}">${names[i]}</button>`).join('');document.querySelectorAll('[data-dir]').forEach(b=>b.onclick=()=>select(+b.dataset.dir));$('power').onclick=toggle;$('lamp').onclick=toggle;$('lamp').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}};
function pos(e){const r=svg.getBoundingClientRect();return{x:(e.clientX-r.left)*393/r.width,y:(e.clientY-r.top)*790/r.height};}
document.addEventListener('pointermove',e=>{lookPoint=pos(e);});
document.documentElement.addEventListener('pointerleave',()=>{lookPoint=null;});
document.addEventListener('pointerup',e=>{if(e.pointerType==='touch')lookPoint=null;});
function hit(p){return ids.find(id=>{const q=xy(id);return Math.hypot(p.x-q.x,p.y-q.y)<25;});}
svg.addEventListener('pointerdown',e=>{if(pointerId!==null||e.button!==0||e.target.closest('#lamp'))return;cursor=pos(e);const id=hit(cursor);if(id!==run.path.at(-1))return;pointerId=e.pointerId;pressed=id;tail=xy(id);eyeStates.get(id).pop=1.4;svg.setPointerCapture(pointerId);e.preventDefault();});
svg.addEventListener('pointermove',e=>{const old=cursor;cursor=pos(e);const id=hit(cursor);if(id!==hover&&id)eyeStates.get(id).pop=.6;hover=id;if(e.pointerId!==pointerId)return;
 const count=Math.max(1,Math.ceil(Math.hypot(cursor.x-old.x,cursor.y-old.y)/8));for(let n=1;n<=count;n++){const next=hit({x:old.x+(cursor.x-old.x)*n/count,y:old.y+(cursor.y-old.y)*n/count});if(!next||next===run.path.at(-1))continue;
 if(next===run.path.at(-2)&&history.length){run=history.pop();on=run.lamps[0].on;select(run.lamps[0].direction);$('power').setAttribute('aria-pressed',String(on));$('power').textContent=on?'关灯':'开灯';}
 else{const result=advance(level,run,next);if(!result.ok)continue;history.push(clone(run));run=result.state;}
 pressed=run.path.at(-1);eyeStates.get(pressed).pop=1;tail=xy(pressed);
 }});
function release(e){if(e.pointerId===pointerId){pointerId=null;pressed=null;}}svg.addEventListener('pointerup',release);svg.addEventListener('pointercancel',release);svg.addEventListener('lostpointercapture',release);svg.addEventListener('pointerleave',()=>{hover=null;});
$('reset').onclick=()=>{run=createRun(level);history=[];pointerId=null;pressed=null;on=true;select(0);$('power').setAttribute('aria-pressed','true');$('power').textContent='关灯';};
function placePanel(){const r=svg.getBoundingClientRect(),panel=$('panel');panel.style.left=`${r.left+r.width/2}px`;panel.style.top=`${r.top+r.height/2}px`;panel.style.width=`${Math.min(280,r.width-40)}px`;}
window.addEventListener('resize',()=>{if($('panel').open)placePanel();});window.addEventListener('scroll',()=>{if($('panel').open)placePanel();},{passive:true});
$('settings').onclick=()=>{pointerId=null;pressed=null;placePanel();$('panel').showModal();};$('close').onclick=()=>$('panel').close();
start();
