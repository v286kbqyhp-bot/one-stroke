import {burnPlan,burnMarkup,unburnedRange,burnClip} from './burn-wave.mjs';
import {missingEyeEdges} from './missing-eye-edges.mjs';
import {dungeonDefs,candleMarkup,dungeonLayout,dungeonFloor,blockerFieldMarkup} from './dungeon-art.mjs?v=47';
import {updateShadowLink,shadowLinkMarkup} from './shadow-link-motion.mjs?v=48';
import {ribbon,liveRibbon,seatingRibbon} from './elastic-geometry.mjs?v=19';
import {eyePeek,missingConnectionGaze} from './eye-peek.mjs?v=mutual-59';
import {dragIntent} from './drag-intent.mjs';
import {createRun,advance,coverage,clone,DIRECTIONS,label,point,edgeKey} from './editor/engine.mjs';
import {risingEyeShadow,shadowRibbon} from './previews/shadow-geometry.mjs?v=52';
import {iconPaths} from './game-icons.mjs?v=45';
export function mountArtGame({level,svg,onWin,onEvent=()=>{},onInvalid=()=>{},onStep=()=>{}}){
const mixSkin=(a,b,t)=>`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')})`;
const $=id=>svg.querySelector(`#${id}`),abort=new AbortController();
const listen=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:abort.signal});
const directions=DIRECTIONS.map(d=>[d.x,d.y]);
const ids=[...level.active],coords=ids.map(point),xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1]);
const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
const spanX=Math.max(...xs)-Math.min(...xs),spanY=Math.max(...ys)-Math.min(...ys);
const layout=dungeonLayout(level),step=layout.step;
const baseRadius=(layout.tile)/2/1.4,radius=baseRadius;
const sunRadius=24,sunOrbitX=177;
const xy=layout.xy;
let run=createRun(level),history=[],finished=false,burn=null;
let angle=level.lamps[0]?.direction||0,target=angle,velocity=0,power=level.lamps[0]?.on?1:0,on=!!level.lamps[0]?.on,hover=null,pressed=null,pointerId=null,cursor=xy(level.start),tail={...cursor},time=0,last=0,frame=0;
let lookPoint=null,previousSilhouette='',previousPaths='',previousDarkPaths='',rejectedTarget=null,errorAt=-Infinity,errorPosition=null,errorVisible=false,pointerType='mouse',errorSoundPlayed=false;
let handBlock=null;
let strokeTarget={...cursor},blockedSince=0,tapCandidate=null,autoStroke=null,retractingEye=null;const extraLights=level.lamps.slice(1).map(l=>({angle:l.direction,target:l.direction,velocity:0,power:l.on?1:0}));const shadowLinks=new Map();let legalNext=new Set();
const missingEdges=missingEyeEdges(level);
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),eyeStates=new Map(ids.map((id,i)=>[id,{open:0,pop:0,selected:0,lift:id===level.start?1:0,settleAt:-Infinity,settleFrom:1,veins:0,hint:0,invalid:0,hintAngle:0,peekStart:null,gx:0,gy:0,phase:i*1.79}]));
svg.innerHTML=`<defs>${dungeonDefs}
<radialGradient id="sunGlow"><stop offset=".5" stop-color="#ffdc55" stop-opacity=".48"/><stop offset=".75" stop-color="#ffe88b" stop-opacity=".22"/><stop offset="1" stop-color="#ffe88b" stop-opacity="0"/></radialGradient>
<radialGradient id="skinYellow" cx="30%" cy="25%" r="92%"><stop offset=".72" stop-color="#e6b49e"/><stop offset=".72" stop-color="#b97f6c"/></radialGradient>
<radialGradient id="skinBlack" cx="30%" cy="25%" r="92%"><stop offset=".72" stop-color="#343c35"/><stop offset=".72" stop-color="#202820"/></radialGradient>
<radialGradient id="green" cx="42%" cy="30%" r="88%"><stop offset=".68" stop-color="#b8d879"/><stop offset=".68" stop-color="#84ac53"/></radialGradient>
<linearGradient id="tendon" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f0c5b0"/><stop offset=".45" stop-color="#dba58c"/><stop offset="1" stop-color="#a66f5c"/></linearGradient>
<filter id="penumbra" x="-35%" y="-35%" width="170%" height="170%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="3.8"/></filter>
<filter id="umbra" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.1"/></filter>
<g id="silhouette"></g>
${ids.map((id,i)=>`<radialGradient id="eyeSkin${i}" cx="30%" cy="25%" r="92%"><stop id="skinLight${i}" offset=".72" stop-color="#343c35"/><stop id="skinShade${i}" offset=".72" stop-color="#202820"/></radialGradient><clipPath id="lid${i}"><path id="opening${i}"/></clipPath><clipPath id="whiteBounds${i}"><use href="#scleraBase${i}"/></clipPath>`).join('')}
</defs>${dungeonFloor(level,layout)}
<g id="missing-routes" pointer-events="none">${blockerFieldMarkup(missingEdges,xy,step,0,reduced.matches)}</g><g id="projection"><use href="#silhouette" fill="#000000" opacity=".9"/></g><g id="extra-projections"></g><g id="shadow-connections" pointer-events="none"></g><g id="connections"></g><g id="burn-wave" pointer-events="none"></g><g id="nodes"></g>
<g id="lamp" aria-label="落地高蜡烛台"><g id="sunOff">${candleMarkup}</g><g id="bulb">${candleMarkup}</g></g>`;
svg.insertAdjacentHTML('beforeend',`<g id="illegal-hand" pointer-events="none" opacity="0"><g id="illegal-hand-art" data-asset-slot="shadow-hand"></g></g><g id="invalid-feedback" opacity="0" pointer-events="none" aria-hidden="true"><g id="invalid-mark"><image href="/assets/error-cross-paint.png" x="-20" y="-20" width="40" height="40"/></g></g>`);
extraLights.forEach((_,i)=>svg.insertAdjacentHTML('beforeend',`<g id="extra-lamp-${i}" aria-label="落地高蜡烛台"><g id="extra-off-${i}">${candleMarkup}</g><g id="extra-bulb-${i}">${candleMarkup}</g></g>`));
$('nodes').innerHTML=ids.map((id,i)=>{const p=xy(id);return `<g class="eye" data-eye="${id}" role="button" tabindex="-1" aria-label="${label(id)}" transform="translate(${p.x} ${p.y})"><g id="body${i}"><circle id="skin${i}" r="24" fill="url(#eyeSkin${i})"/><path id="glint${i}" d="M-10-17Q0-22 10-17Q7-12 0-12Q-7-12-10-17Z" fill="#fff3a0"/><g clip-path="url(#lid${i})"><g id="sclera${i}" transform="scale(.36) translate(-216 -239)"><path id="scleraBase${i}" fill="#f5f4ef" d="M180 192C210 177 245 184 262 210C279 237 271 269 248 283C219 301 185 291 170 267C153 242 158 208 180 192Z"/><g clip-path="url(#whiteBounds${i})"><g id="whiteLight${i}"><path fill="#ffffff" d="M182 202C199 187 229 186 247 203C222 198 198 211 188 229C179 244 179 257 183 273C163 256 164 220 182 202Z"/></g></g></g><g id="veins${i}" class="eye-veins" data-eye-veins="${id}" opacity="0"></g><g id="gaze${i}"><g id="normalPupil${i}">${level.triggers[id]?`<g fill="none" stroke="#202621" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${iconPaths(level.triggers[id])}</g>`:`<ellipse cx="0" cy="0" rx="9.72" ry="10.8" fill="#202621"/>`}</g><path id="catPupil${i}" d="M0-14L4 0L0 14L-4 0Z" fill="#202621" opacity="0"/><path id="hintPupil${i}" d="M-5-12H5V0H10L0 12L-10 0H-5Z" fill="#202621" opacity="0"/><path id="invalidPupil${i}" d="M-7-11L0-4L7-11L11-7L4 0L11 7L7 11L0 4L-7 11L-11 7L-4 0L-11-7Z" fill="#8e171e" opacity="0"/></g></g><path id="upper${i}" stroke="#1f2816" stroke-opacity=".38" stroke-width="2" fill="none" stroke-linecap="round"/><path id="lower${i}" stroke="#e9ecbd" stroke-opacity=".24" stroke-width="1" fill="none" stroke-linecap="round"/></g><circle r="${Math.max(22,radius)}" fill="transparent"/></g>`;}).join('');

// Candidate art is preview-only until selected; production has empty asset slots.
if(new URLSearchParams(location.search).get('feedbackPreview')==='1'){
 ids.forEach((_,i)=>$('veins'+i).innerHTML='<image href="./previews/feedback/eye-veins.png" x="-22" y="-22" width="44" height="44"/><image href="./previews/feedback/eye-veins.png" x="-20" y="-20" width="40" height="40" transform="rotate(48)" opacity=".8"/>');
 $('illegal-hand-art').innerHTML=`<image href="./previews/feedback/shadow-hand.png" x="-20" y="-37" width="40" height="40" transform="rotate(90)"/>`;
}

$('nodes').insertAdjacentHTML('afterend',`<g id="properties" pointer-events="none">${level.exact.map(rule=>{const p=xy(rule.node);return `<text x="${p.x}" y="${p.y-radius-5}" text-anchor="middle" fill="#46583a" font-size="11">${rule.order}</text>`;}).join('')}</g>`);

function redraw(dt,now){
 time=now/1000;
 let seating=0;
 if(autoStroke){
  const age=now-autoStroke.start,q=reduced.matches?1:Math.min(1,age/180);
  const travel=q,f=Math.max(0,Math.min(1,(age-55)/125));seating=reduced.matches?1:f*f*(3-2*f);
  strokeTarget={x:autoStroke.headFrom.x+(autoStroke.to.x-autoStroke.headFrom.x)*travel,y:autoStroke.headFrom.y+(autoStroke.to.y-autoStroke.headFrom.y)*travel};
  tail={...strokeTarget};
  if(reduced.matches||age>=180){const next=autoStroke.next;autoStroke=null;choose(next);}
 }
 let blockMotion=null;
 if(handBlock){
  const age=(now-handBlock.at)/1000,enter=Math.max(0,Math.min(1,age/.22)),exit=Math.max(0,Math.min(1,(age-.36)/.32));
  const reach=enter*enter*(3-2*enter),retreat=exit*exit*(3-2*exit),extension=reach*(1-retreat);
  blockMotion={...handBlock,extension,reach,retreat,age};
  $('illegal-hand').setAttribute('opacity',Math.min(1,extension*4));$('illegal-hand').setAttribute('data-reveal',extension.toFixed(4));
  const length=Math.hypot(handBlock.contact.x-handBlock.root.x,handBlock.contact.y-handBlock.root.y);
  $('illegal-hand').setAttribute('transform',`translate(${handBlock.root.x} ${handBlock.root.y}) rotate(${handBlock.angle}) scale(${Math.max(.001,length/34*extension)} ${radius/24})`);
  errorPosition=handBlock.contact;errorVisible=age>=.18&&age<.6;
  if(age>=.68){handBlock=null;errorVisible=false;$('illegal-hand').setAttribute('opacity','0');}
 }
 const errorElapsed=(now-errorAt)/1000,errorAge=errorElapsed%2.6;
 if(errorPosition&&errorVisible){
   const at=errorPosition,offset=0;
   let scale=1,tilt=0,jitterX=0,jitterY=0;
   if(!reduced.matches){
     // Held rejection keeps moving; this visual loop never emits audio.
     const tick=Math.floor(errorElapsed*14);
     jitterX=Math.sin(tick*2.399)*.65;
     jitterY=Math.sin(tick*4.113)*.5;
     tilt=Math.sin(tick*1.731)*3;
   }
   if(!reduced.matches&&errorAge<.32){
     if(errorAge<.1)scale=1+.22*(1-Math.pow(1-errorAge/.1,3));
     else if(errorAge<.22)scale=1.22-.26*(1-Math.pow(1-(errorAge-.1)/.12,3));
     else scale=.96+.04*(errorAge-.22)/.1;
     tilt+=Math.sin(errorAge*48)*4*Math.exp(-errorAge*7);
   }
   $('invalid-feedback').setAttribute('transform',`translate(${Math.max(27,Math.min(366,at.x))} ${Math.max(27,Math.min(763,at.y+offset))})`);
   $('invalid-feedback').setAttribute('opacity','1');
   $('invalid-mark').setAttribute('transform',`translate(${jitterX} ${jitterY}) rotate(${tilt}) scale(${scale})`);
 }else $('invalid-feedback').setAttribute('opacity','0');
 if(reduced.matches){angle=target;power=on?1:0;}else{velocity+=(145*(target-angle)-25*velocity)*dt;angle+=velocity*dt;power+=((on?1:0)-power)*(1-Math.exp(-10*dt));}
 if(Math.abs(angle-target)<.0001&&Math.abs(velocity)<.001){angle=target;velocity=0;}
 const a=angle*Math.PI/4,ux=Math.sin(a),uy=-Math.cos(a),f=((angle%8)+8)%8,k=Math.floor(f),t=f-k,d=directions[k],e=directions[(k+1)%8];
 const sx=-(d[0]*(1-t)+e[0]*t)*step,sy=-(d[1]*(1-t)+e[1]*t)*step;
 $('lamp').style.display=level.lamps.length?'':'none';$('lamp').setAttribute('transform',`translate(${layout.lampPoints[k].x*(1-t)+layout.lampPoints[(k+1)%8].x*t} ${layout.lampPoints[k].y*(1-t)+layout.lampPoints[(k+1)%8].y*t})`);$('sunOff').setAttribute('opacity',.24*(1-power));$('bulb').setAttribute('opacity',power);$('bulb').setAttribute('transform','scale(1)');$('lamp').setAttribute('aria-pressed',String(on));
 for(const id of ['skinYellow','skinBlack','green']){$(id).setAttribute('cx',`${50+ux*30*power}%`);$(id).setAttribute('cy',`${50+uy*30*power}%`);}
 const hand=new Set(run.path);let silhouette='',paths='';
 const anchor=xy(run.path.at(-1));let aim=pointerId===null&&!autoStroke?anchor:strokeTarget;
 if(pointerId===null&&!autoStroke&&!finished&&pointerType==='mouse'&&hover&&legalNext.has(hover)){
  const next=xy(hover),dx=next.x-anchor.x,dy=next.y-anchor.y,length=Math.hypot(dx,dy);
  const reach=Math.min(length*.57,radius*1.22+12);
  aim={x:anchor.x+dx/length*reach,y:anchor.y+dy/length*reach};
 }

 if(blockedSince){const age=(now-blockedSince)/1000,amount=Math.max(0,1-Math.max(0,age-.12)/.25);aim={x:anchor.x+(aim.x-anchor.x)*amount,y:anchor.y+(aim.y-anchor.y)*amount};}
 if(blockMotion){const f=blockMotion.reach*(1-blockMotion.retreat);aim={x:anchor.x+(blockMotion.contact.x-anchor.x)*f,y:anchor.y+(blockMotion.contact.y-anchor.y)*f};}
 const followTail=blockMotion||reduced.matches||autoStroke||pointerId!==null?1:1-Math.exp(-28*dt);tail.x+=(aim.x-tail.x)*followTail;tail.y+=(aim.y-tail.y)*followTail;
 let risingTarget=null,riseProgress=0;
 if(autoStroke){
  risingTarget=autoStroke.next;retractingEye=risingTarget;
  const q=Math.max(0,Math.min(1,(now-autoStroke.start)/180));
  riseProgress=autoStroke.startLift+(1-autoStroke.startLift)*q;
 }else if(pointerId!==null||retractingEye){
  const intent=dragIntent({from:anchor,pointer:tail,step,radius,current:run.path.at(-1),reasonFor:invalidReason});
  if(intent.next&&!intent.reason&&legalNext.has(intent.next)){
   risingTarget=intent.next;retractingEye=intent.next;riseProgress=Math.max(0,Math.min(1,(Math.hypot(tail.x-anchor.x,tail.y-anchor.y)-radius*.55)/(step-radius-radius*.55)));
  }
 }
 if(Math.hypot(tail.x-anchor.x,tail.y-anchor.y)<.6)retractingEye=null;
 for(const id of ids){const state=eyeStates.get(id);
  if(hand.has(id)){const age=(now-state.settleAt)/1000;const q=Math.max(0,Math.min(1,age/.16)),ease=q*q*(3-2*q);state.lift=reduced.matches?1:state.settleFrom+(1-state.settleFrom)*ease+(age>1?0:.09*Math.exp(-7*age)*Math.sin(22*age)*ease);}
  else if(id===risingTarget)state.lift=riseProgress;
  else{state.lift*=reduced.matches?0:Math.exp(-14*dt);if(state.lift<.0001)state.lift=0;}
 }
 for(let i=1;i<run.path.length;i++){const path=ribbon(xy(run.path[i-1]),xy(run.path[i]),radius*.67);silhouette+=`<g opacity="${burn&&reduced.matches?Math.max(0,1-(now-burn.start)/1000):1}">`+shadowRibbon(xy(run.path[i-1]),xy(run.path[i]),sx,sy,radius*.67,false,0,eyeStates.get(run.path[i-1]).lift,eyeStates.get(run.path[i]).lift,...(burn&&!reduced.matches?unburnedRange(burn.plan,run.path[i-1],run.path[i],(now-burn.start)/1000):[0,1]))+`</g>`;const line=`<path d="${path}" fill="url(#tendon)"/>`;paths+=burn?burnClip(burn.plan,run.path[i-1],run.path[i],(now-burn.start)/1000,xy,line,`burn-line-${i}`,reduced.matches):line;}
 if(Math.hypot(tail.x-anchor.x,tail.y-anchor.y)>.6){const path=autoStroke?seatingRibbon(anchor,tail,radius*.67,seating):liveRibbon(anchor,tail,radius*.67);silhouette+=shadowRibbon(anchor,tail,sx,sy,radius*.67,true,seating,eyeStates.get(run.path.at(-1)).lift,risingTarget?eyeStates.get(risingTarget).lift:eyeStates.get(run.path.at(-1)).lift);paths+=`<path d="${path}" fill="url(#tendon)"/>`;}

 for(const id of ids){const p=xy(id);const state=eyeStates.get(id),scale=1+state.lift*.28+state.selected*.04;silhouette+=risingEyeShadow(p,radius*scale,sx,sy,state.lift);}
 if(previousSilhouette!==silhouette){$('silhouette').innerHTML=silhouette;previousSilhouette=silhouette;}if(previousPaths!==paths){$('connections').innerHTML=paths;previousPaths=paths;}$('projection').setAttribute('transform',`translate(${sx} ${sy})`);$('projection').setAttribute('opacity',level.lamps.length?power:0);
 let extraProjection='';
 extraLights.forEach((light,i)=>{
  const lamp=run.lamps[i+1];let delta=lamp.direction-((light.target%8)+8)%8;if(delta>4)delta-=8;if(delta<-4)delta+=8;light.target+=delta;
  if(reduced.matches){light.angle=light.target;light.power=lamp.on?1:0;}else{light.velocity+=(145*(light.target-light.angle)-25*light.velocity)*dt;light.angle+=light.velocity*dt;light.power+=((lamp.on?1:0)-light.power)*(1-Math.exp(-10*dt));}
  const f=((light.angle%8)+8)%8,k=Math.floor(f),t=f-k,d=directions[k],e=directions[(k+1)%8],sx=-(d[0]*(1-t)+e[0]*t)*step,sy=-(d[1]*(1-t)+e[1]*t)*step;
  $(`extra-lamp-${i}`).setAttribute('transform',`translate(${layout.lampPoints[k].x*(1-t)+layout.lampPoints[(k+1)%8].x*t} ${layout.lampPoints[k].y*(1-t)+layout.lampPoints[(k+1)%8].y*t})`);
  $(`extra-off-${i}`).setAttribute('opacity',.24*(1-light.power));$(`extra-bulb-${i}`).setAttribute('opacity',light.power);
  let shape='';
  for(let j=1;j<run.path.length;j++){const a=run.path[j-1],b=run.path[j];shape+=`<g opacity="${burn&&reduced.matches?Math.max(0,1-(now-burn.start)/1000):1}">`+shadowRibbon(xy(a),xy(b),sx,sy,radius*.67,false,0,eyeStates.get(a).lift,eyeStates.get(b).lift,...(burn&&!reduced.matches?unburnedRange(burn.plan,a,b,(now-burn.start)/1000):[0,1]))+'</g>';}
  if(Math.hypot(tail.x-anchor.x,tail.y-anchor.y)>.6)shape+=shadowRibbon(anchor,tail,sx,sy,radius*.67,true,seating,eyeStates.get(run.path.at(-1)).lift,risingTarget?eyeStates.get(risingTarget).lift:eyeStates.get(run.path.at(-1)).lift);
  for(const id of ids){const state=eyeStates.get(id);shape+=risingEyeShadow(xy(id),radius*(1+state.lift*.28+state.selected*.04),sx,sy,state.lift);}
  extraProjection+=`<g data-lamp-shadow="${i+1}" transform="translate(${sx} ${sy})" fill="#000000" opacity="${.9*light.power}">${shape}</g>`;
 });
 $('extra-projections').innerHTML=extraProjection;
 $('missing-routes').innerHTML=blockerFieldMarkup(missingEdges,xy,step,time,reduced.matches);
 const cover=coverage(level,run),mutualGaze=finished?new Map():missingConnectionGaze(ids,cover,level.triggers),shadow=cover.shadow,shades=new Set([...shadow.edges].flatMap(edge=>edge.split('|')));let darkPaths='';
 for(const [a,b] of level.edges){const key=edgeKey(a,b),wanted=shadow.edges.has(key);
 const motion=updateShadowLink(shadowLinks.get(key),wanted,dt,reduced.matches);shadowLinks.set(key,motion);
 if(motion.progress>0)darkPaths+=`<g data-shadow-edge="${key}" data-progress="${motion.progress.toFixed(3)}" data-releasing="${motion.releasing}">${burn?burnClip(burn.plan,a,b,(now-burn.start)/1000,xy,shadowLinkMarkup(xy(a),xy(b),radius*.67,motion),`burn-shadow-${key}`,reduced.matches):shadowLinkMarkup(xy(a),xy(b),radius*.67,motion)}</g>`;
 }
 if(previousDarkPaths!==darkPaths){$('shadow-connections').innerHTML=darkPaths;previousDarkPaths=darkPaths;}
 if(burn)$('burn-wave').innerHTML=burnMarkup(burn.plan,Math.min(1,(now-burn.start)/1000),radius*.67,reduced.matches);
 ids.forEach((id,i)=>{const state=eyeStates.get(id),p=xy(id),active=hand.has(id),lit=shades.has(id),focus=hover===id,isPressed=pressed===id,current=id===run.path.at(-1)&&!finished;const mechanism=!!level.triggers[id];let opening=active||lit||mechanism?1:0;
 const invalid=(errorVisible||!!handBlock)&&rejectedTarget===`${run.path.at(-1)}>${id}`;state.invalid+=((invalid?1:0)-state.invalid)*(reduced.matches?1:1-Math.exp(-20*dt));if(invalid)opening=1;
 const nextHint=legalNext.has(id);if(state.peekStart===null)state.peekStart=time+(i%7)*.65;
 const glance=!reduced.matches?eyePeek(time-state.peekStart):{open:0,gaze:0},peek=glance.open;
 if(!active&&!lit&&!mechanism)opening=Math.max(opening,peek*.32);
 if(focus)opening=1;if(isPressed)opening=1;
 const blink=!reduced.matches&&active&&!mechanism&&!focus&&!isPressed?Math.pow(Math.max(0,Math.cos(time*1.1+state.phase)),240):0;
 opening*=1-blink;state.open+=(opening-state.open)*(1-Math.exp(-18*dt));state.pop*=Math.exp(-11*dt);
 const o=Math.max(0,Math.min(1,state.open)),lidEase=o,lidX=17+2*o,lidY=-2*(1-o),upperControl=12-49*o,lowerControl=12+25*o;
 const upperLid=`M${-lidX} ${lidY}Q0 ${upperControl} ${lidX} ${lidY}`;
 $('opening'+i).setAttribute('d',`${upperLid}Q0 ${lowerControl} ${-lidX} ${lidY}Z`);$('upper'+i).setAttribute('d',upperLid);$('upper'+i).setAttribute('stroke',mixSkin([100,115,94],[173,116,97],Math.max(0,Math.min(1,state.lift))));$('upper'+i).setAttribute('stroke-opacity',String(.85-.35*lidEase));$('upper'+i).setAttribute('stroke-width',String(3-lidEase));$('lower'+i).setAttribute('d',`M${-lidX} ${lidY}Q0 ${lowerControl} ${lidX} ${lidY}`);$('lower'+i).setAttribute('opacity',o);$('skin'+i).setAttribute('fill',`url(#eyeSkin${i})`);
 state.selected+=((current?1:0)-state.selected)*(reduced.matches?1:1-Math.exp(-18*dt));
 $('scleraBase'+i).setAttribute('fill',mixSkin([245,244,239],[201,44,54],state.selected));
 const tremor=current&&!reduced.matches?Math.sin(time*35)*Math.pow(Math.max(0,Math.cos(time*2.6)),12)*2:0;
 const wobble=tremor+(reduced.matches?0:(focus?Math.sin(time*7)*1.3:Math.sin(time*1.4+state.phase)*.45)),s=1+state.lift*.28+state.pop*.12+state.selected*.12;
 const eye=$('body'+i).parentElement;eye.dataset.current=String(current);eye.dataset.next=String(nextHint);eye.dataset.lift=state.lift.toFixed(4);state.veins+=((current?1:0)-state.veins)*(reduced.matches?1:1-Math.exp(-(current?1.5:5)*dt));$('veins'+i).setAttribute('opacity',state.veins.toFixed(4));$('veins'+i).setAttribute('data-reveal',state.veins.toFixed(4));
 $('body'+i).setAttribute('transform',`rotate(${wobble}) scale(${s*radius/24} ${(1+state.lift*.28-state.pop*.05+state.selected*.12)*radius/24})`);
 let gx=5.4,gy=0;if(lookPoint){const dx=lookPoint.x-p.x,dy=lookPoint.y-p.y,l=Math.max(70,Math.hypot(dx,dy));gx=dx/l*6;gy=dy/l*5;}else if(!reduced.matches){gx+=Math.sin(time*.65+state.phase)*1.5;gy=Math.sin(time*.4+state.phase)*1.5;}
 if(!lookPoint&&!reduced.matches){gx=glance.gaze*6;gy=0;}
 if(current){gx=0;gy=0;}
 if(mechanism){gx*=.4;gy*=.4;}
 const partner=mutualGaze.get(id);state.hint+=((partner?1:0)-state.hint)*(reduced.matches?1:1-Math.exp(-12*dt));
 eye.dataset.gazePartner=partner||'';
 if(partner){const target=xy(partner);state.hintAngle=Math.atan2(target.y-p.y,target.x-p.x)*180/Math.PI-90;gx=0;gy=0;}
 if(invalid){gx=0;gy=0;}
 const follow=reduced.matches?1:1-Math.exp(-20*dt);state.gx+=(gx-state.gx)*follow;state.gy+=(gy-state.gy)*follow;
 const lightLift=Math.max(0,Math.min(1.08,state.lift)),skinLift=Math.min(1,lightLift);
 $('skinLight'+i).setAttribute('stop-color',mixSkin([52,60,53],[230,180,158],skinLift));$('skinShade'+i).setAttribute('stop-color',mixSkin([32,40,32],[185,127,108],skinLift));
 $('eyeSkin'+i).setAttribute('cx',`${50+ux*30*power}%`);$('eyeSkin'+i).setAttribute('cy',`${50+uy*30*power}%`);
 $('whiteLight'+i).setAttribute('transform',`translate(${ux*lightLift*5} ${uy*lightLift*5}) rotate(${angle*45+45} 216 239)`);$('whiteLight'+i).setAttribute('opacity',(level.lamps.length?power:1)*(.48+.48*lightLift));
 $('glint'+i).setAttribute('transform',`rotate(${angle*45}) translate(0 ${-lightLift*1.5})`);$('glint'+i).setAttribute('fill',mixSkin([100,115,94],[255,225,208],skinLift));$('glint'+i).setAttribute('opacity',power*(.45+.5*lightLift));
 $('whiteLight'+i).firstElementChild.setAttribute('fill',mixSkin([255,255,255],[255,126,133],state.selected));
 const normal=(1-state.invalid)*(1-state.hint);
 $('normalPupil'+i).setAttribute('opacity',String(normal*(1-state.selected)));
 $('catPupil'+i).setAttribute('opacity',String(normal*state.selected));
 $('hintPupil'+i).setAttribute('opacity',String(state.hint*(1-state.invalid)));
 $('hintPupil'+i).setAttribute('transform',`rotate(${state.hintAngle})`);
 $('invalidPupil'+i).setAttribute('opacity',String(state.invalid));
 eye.dataset.feedback=invalid?'invalid':partner?'missing':current?'selected':'normal';
 $('gaze'+i).setAttribute('opacity','1');
 $('gaze'+i).setAttribute('transform',`translate(${state.gx} ${state.gy}) scale(${mechanism?1:1+state.selected*.25})`);
 });
}
function tick(now){const dt=Math.min((now-last)/1000||.016,.033);last=now;redraw(dt,now);frame=requestAnimationFrame(tick);}
function start(){cancelAnimationFrame(frame);last=performance.now();frame=requestAnimationFrame(tick);}listen(document,'visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(frame);else start();});

function sync(){
 const lamp=run.lamps[0];on=!!lamp?.on;
 if(lamp){let delta=lamp.direction-((target%8)+8)%8;if(delta>4)delta-=8;if(delta<-4)delta+=8;target+=delta;}
 svg.dataset.path=JSON.stringify(run.path);svg.dataset.covered=String(coverage(level,run).coveredEdges.size);
 svg.dataset.won=String(coverage(level,run).won);svg.setAttribute('aria-label',`第 ${level.title} 关，${label(run.path.at(-1))}`);
 legalNext=new Set(ids.filter(id=>id!==run.path.at(-1)&&advance(level,run,id).ok));
 onEvent(run.lastEvent);
 if(coverage(level,run).won&&!finished){finished=true;burn={start:performance.now(),plan:burnPlan([...coverage(level,run).coveredEdges].map(key=>key.split('|')),level.start,xy)};legalNext.clear();pointerId=null;pressed=null;onWin({node:run.path.at(-1)});}
}
function pos(e){const r=svg.getBoundingClientRect();return{x:(e.clientX-r.left)*393/r.width,y:(e.clientY-r.top)*790/r.height};}
function hit(p){return ids.find(id=>{const q=xy(id);return Math.hypot(p.x-q.x,p.y-q.y)<Math.min(step*.46,Math.max(baseRadius,26));});}
function invalidReason(next){
 if(finished||!next||next===run.path.at(-1)||(next===run.path.at(-2)&&history.length))return '';
 const result=advance(level,run,next);return result.ok?'':result.reason;
}
function indicate(next,reason){
 if(!reason||!ids.includes(next)||!invalidReason(next)){errorVisible=false;rejectedTarget=null;return;}
 const key=`${run.path.at(-1)}>${next}`;
 if(!errorVisible||rejectedTarget!==key)errorAt=performance.now();
 rejectedTarget=key;errorVisible=!handBlock;errorPosition=handBlock?handBlock.contact:{...xy(next)};
}
function reportRejection(next,reason){
 if(!handBlock&&missingEdges.length){
 const a=xy(run.path.at(-1)),b=next&&ids.includes(next)?xy(next):cursor,dx=b.x-a.x,dy=b.y-a.y,length=Math.max(1,Math.hypot(dx,dy)),reach=Math.min(length*.46,radius+step*.16);
 const contact={x:a.x+dx/length*reach,y:a.y+dy/length*reach};
 const centers=missingEdges.map(([u,v])=>{u=xy(u);v=xy(v);return{x:(u.x+v.x)/2,y:(u.y+v.y)/2}});
 const source=centers.reduce((u,v)=>Math.hypot(v.x-contact.x,v.y-contact.y)<Math.hypot(u.x-contact.x,u.y-contact.y)?v:u);
 if(Math.hypot(source.x-contact.x,source.y-contact.y)<step*.7){
 const away=Math.hypot(source.x-a.x,source.y-a.y)||1,root={x:source.x+(source.x-a.x)/away*step*.2,y:source.y+(source.y-a.y)/away*step*.2};
 handBlock={at:performance.now(),root,contact,angle:Math.atan2(contact.y-root.y,contact.x-root.x)*180/Math.PI};
 }
 }
 indicate(next,reason);onEvent(reason);
 if(!errorSoundPlayed){errorSoundPlayed=true;onInvalid(reason);}
}
function choose(next){
 if(finished)return;
 if(!next||next===run.path.at(-1)){indicate(null,'');return;}
 const undo=next===run.path.at(-2)&&history.length>0;
 if(undo)run=history.pop();
 else{const result=advance(level,run,next);if(!result.ok){reportRejection(next,result.reason);return;}history.push(clone(run));run=result.state;}
 handBlock=null;$('illegal-hand').setAttribute('opacity','0');indicate(null,'');pressed=run.path.at(-1);eyeStates.get(pressed).pop=0;if(!undo){const state=eyeStates.get(pressed);state.settleFrom=state.lift;state.settleAt=performance.now();}tail=xy(pressed);retractingEye=null;strokeTarget={...tail};blockedSince=0;onStep({undo,run:clone(run)});sync();
}
listen(document,'pointermove',e=>{lookPoint=pos(e);});
listen(document.documentElement,'pointerleave',()=>{lookPoint=null;errorVisible=false;});
listen(document,'pointerup',e=>{if(e.pointerType==='touch'){lookPoint=null;errorVisible=false;}});
listen(svg,'pointerdown',e=>{
 svg.dataset.pointer='true';if(finished||autoStroke||tapCandidate||pointerId!==null||e.button!==0)return;
 cursor=pos(e);pointerType=e.pointerType;errorSoundPlayed=false;const id=hit(cursor);
 if(id!==run.path.at(-1)){const reason=invalidReason(id);if(reason)reportRejection(id,reason);else if(id){tapCandidate={id,pointerId:e.pointerId,x:e.clientX,y:e.clientY,moved:false};svg.setPointerCapture(e.pointerId);e.preventDefault();}return;}
 indicate(null,'');pointerId=e.pointerId;pressed=id;tail=xy(id);strokeTarget={...tail};blockedSince=0;eyeStates.get(id).pop=reduced.matches?0:1.4;svg.setPointerCapture(pointerId);e.preventDefault();
});
listen(svg,'pointermove',e=>{
 if(autoStroke)return;
 if(tapCandidate){if(e.pointerId===tapCandidate.pointerId&&Math.hypot(e.clientX-tapCandidate.x,e.clientY-tapCandidate.y)>8)tapCandidate.moved=true;return;}
 if(pointerId!==null&&e.pointerId!==pointerId)return;
 const old=cursor;cursor=pos(e);pointerType=e.pointerType;const id=hit(cursor);
 if(id!==hover&&id)eyeStates.get(id).pop=reduced.matches?0:.6;hover=id;
 if(e.pointerId!==pointerId||finished){indicate(id,invalidReason(id));return;}
 const count=Math.max(1,Math.ceil(Math.hypot(cursor.x-old.x,cursor.y-old.y)/6));
 for(let n=1;n<=count&&!finished;n++){
  const sample={x:old.x+(cursor.x-old.x)*n/count,y:old.y+(cursor.y-old.y)*n/count},current=run.path.at(-1);
  const intent=dragIntent({from:xy(current),pointer:sample,step,radius,current,reasonFor:invalidReason});
  strokeTarget=intent.point;
  if(intent.reason){if(!blockedSince)blockedSince=performance.now();reportRejection(intent.next,intent.reason);continue;}
  blockedSince=0;handBlock=null;$('illegal-hand').setAttribute('opacity','0');indicate(null,'');
  if(intent.next&&hit(intent.point)===intent.next)choose(intent.next);
 }
 if(id&&invalidReason(id))reportRejection(id,invalidReason(id));
});
function release(e){
 if(tapCandidate&&e.pointerId===tapCandidate.pointerId){const tap=tapCandidate;tapCandidate=null;if(e.type==='pointerup'&&!tap.moved&&hit(pos(e))===tap.id&&!invalidReason(tap.id)){const from=xy(run.path.at(-1));const headFrom={...tail};strokeTarget={...tail};blockedSince=0;autoStroke={from,headFrom,startLift:eyeStates.get(tap.id).lift,to:xy(tap.id),next:tap.id,start:performance.now()};}return;}
if(e.pointerId===pointerId){pointerId=null;pressed=null;blockedSince=0;strokeTarget=xy(run.path.at(-1));}if(e.pointerType==='touch'||e.type==='pointercancel')errorVisible=false;}
listen(svg,'pointerup',release);listen(svg,'pointercancel',release);listen(svg,'lostpointercapture',release);
listen(svg,'pointerleave',()=>{hover=null;if(pointerId===null)errorVisible=false;});
listen(svg,'keydown',e=>{delete svg.dataset.pointer;const dirs={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]};if(!dirs[e.key]||finished||autoStroke)return;e.preventDefault();if(!e.repeat)errorSoundPlayed=false;pointerType='keyboard';const [x,y]=point(run.path.at(-1)),[dx,dy]=dirs[e.key];choose(`${x+dx},${y+dy}`);pressed=null;});
listen(svg,'blur',e=>{if(pointerId===null&&!svg.contains(e.relatedTarget))errorVisible=false;});
sync();start();
return {destroy(){abort.abort();cancelAnimationFrame(frame);},getState:()=>clone(run),getIris(node=run.path.at(-1)){
 const i=ids.indexOf(node),g=$('gaze'+i),r=g.getBoundingClientRect(),host=svg.getBoundingClientRect(),p=xy(node);
 return {x:r.width?r.left+r.width/2:host.left+p.x/393*host.width,y:r.height?r.top+r.height/2:host.top+p.y/790*host.height,r:Math.max(3,Math.min(r.width,r.height)/2)};
}};
}
