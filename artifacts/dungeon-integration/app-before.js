import {mountArtGame} from './game.mjs?v=continuous-lift-local-33';
import {normalizeLevel,validateForPlay} from './editor/engine.mjs';
import {createSwipeOutro} from './editor/swipe.mjs?v=buttons-1';
import {mountCRT} from './crt.mjs?v=warm-1';
import {createSettlement} from './settlement.mjs?v=continuous-lift-local-33';
import {createGameAudio} from './audio.mjs?v=mobile-preload-1';
import {createRouteJudge} from './route-judge.mjs';
const $=id=>document.getElementById(id);
for(const id of ['sound','music']){try{$(id).checked=localStorage.getItem(`one-line-${id}`)!=='off';}catch{}}
const audio=createGameAudio({sound:$('sound').checked,music:$('music').checked});
const lock=$('lock'),board=$('board');
let assetsReady=false,loadingAssets=false,unlocked=false,unlockPointer=null,originY=0,originX=0,drag=0,tapUnlock=false,unlockClickBlocked=false;
// One progress value drives separate layers; spring keeps release velocity continuous.
const screen=$('screen'),game=$('game'),clock=$('clock');
const crt=mountCRT(game);
crt.setEnabled(false);
const wallpaper=lock.querySelector('.wallpaper');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let progress=0,motionFrame=0,motionVelocity=0,lastY=0,lastTime=0,travel=1,originProgress=0,committing=false;
const clamp=v=>Math.max(0,Math.min(1,v));
function paintUnlock(p){
  progress=clamp(p);
  const q=progress,quiet=reduced.matches;
  clock.style.transform=quiet?'none':`translateY(${-140*q}px) scale(${1-.08*q})`;
  clock.style.opacity=String(1-clamp(q*2));
  wallpaper.style.transform=quiet?'none':`scale(${1+.08*q})`;
  lock.style.opacity=String(1-q);
  $('unlock').style.opacity=String(1-clamp(q*2.5));
  board.style.transform=quiet?'none':`scale(${1+.16*(1-q)})`;
  game.style.opacity=String(q);
}
function completeUnlock(){
  crt.setEnabled(true);
  paintUnlock(1);unlocked=true;committing=false;lock.hidden=true;lock.style.display='none';
  lock.inert=true;game.inert=false;screen.classList.remove('unlock-moving');
  board.style.transform='';game.style.opacity='1';board.focus({preventScroll:true});
}
function settle(target,velocity=0){
  cancelAnimationFrame(motionFrame);screen.classList.add('unlock-moving');
  if(reduced.matches){paintUnlock(target);if(target)completeUnlock();else screen.classList.remove('unlock-moving');return;}
  let position=progress,v=velocity,previous=performance.now();
  function tick(now){
    const dt=Math.min((now-previous)/1000,1/30);previous=now;
    v+=(190*(target-position)-27*v)*dt;position+=v*dt;
    paintUnlock(position);
    if(Math.abs(target-position)<.001&&Math.abs(v)<.008){
      paintUnlock(target);motionFrame=0;screen.classList.remove('unlock-moving');if(target)completeUnlock();return;
    }
    motionFrame=requestAnimationFrame(tick);
  }
  motionFrame=requestAnimationFrame(tick);
}
function enter(velocity=0){if(!assetsReady||unlocked||committing)return;audio.unlock();void audio.play('ui');committing=true;settle(1,velocity);}
lock.addEventListener('pointerdown',e=>{
  if(!assetsReady||unlocked||committing||unlockPointer!==null||e.button!==0)return;
  cancelAnimationFrame(motionFrame);unlockPointer=e.pointerId;originY=lastY=e.clientY;
  originX=e.clientX;tapUnlock=$('unlock').contains(e.target);unlockClickBlocked=false;
  originProgress=progress;lastTime=e.timeStamp;motionVelocity=0;drag=0;
  travel=Math.max(160,lock.clientHeight*.5);screen.classList.add('unlock-moving');lock.setPointerCapture(e.pointerId);
});
lock.addEventListener('pointermove',e=>{
  if(e.pointerId!==unlockPointer)return;
  if(Math.hypot(e.clientX-originX,e.clientY-originY)>10){tapUnlock=false;unlockClickBlocked=true;}
  const dt=Math.max(1,e.timeStamp-lastTime);
  motionVelocity=(lastY-e.clientY)/dt*1000/travel;
  lastY=e.clientY;lastTime=e.timeStamp;drag=originY-e.clientY;
  paintUnlock(originProgress+drag/travel);
});
function releaseUnlock(e){
  if(e.pointerId!==unlockPointer)return;unlockPointer=null;
  const v=e.timeStamp-lastTime>90?0:motionVelocity;
  const hit=$('unlock').getBoundingClientRect();
  const tapped=tapUnlock&&Math.hypot(e.clientX-originX,e.clientY-originY)<=10&&e.clientX>=hit.left&&e.clientX<=hit.right&&e.clientY>=hit.top&&e.clientY<=hit.bottom;
  tapUnlock=false;
  if(e.type==='pointerup'&&(tapped||progress>.34||(progress>.055&&v>1.5)))enter(Math.max(0,v));else settle(0,v);
}
lock.addEventListener('pointerup',releaseUnlock);lock.addEventListener('pointercancel',releaseUnlock);
lock.addEventListener('lostpointercapture',e=>{if(e.pointerId===unlockPointer){unlockPointer=null;settle(0);}});
$('unlock').addEventListener('click',e=>{if(e.detail===0||!unlockClickBlocked)enter();});
window.addEventListener('resize',()=>{if(!unlocked&&!committing){unlockPointer=null;settle(0);}});
paintUnlock(0);

let levels=[],index=0,art=null,nextTimer=0;
const soundEvent=(name,detail={})=>window.dispatchEvent(new CustomEvent('one-line:audio',{detail:{name,enabled:$('sound').checked,...detail}}));
window.addEventListener('one-line:audio',e=>{
 const names={continue:'ui',reset:'ui',settings:'ui',invalid:'invalid','level-complete':'victory','final-complete':'victory',select:'select','wrong-route':'wrong',undo:'undo'};
 if(names[e.detail.name])void audio.play(names[e.detail.name]);
});
const settlement=createSettlement({host:$('play-page'),async onContinue(){
 soundEvent('continue');
 if(index===levels.length-1){await navigator.clipboard.writeText('1152565889@qq.com');$('accessible').textContent='Email copied';return;}
 const next=index+1;if(await settlement.leave()){loadLevel(next);board.classList.remove('level-enter');void board.getBoundingClientRect();board.classList.add('level-enter');}
}});
const outro=createSwipeOutro({wrap:game,page:$('play-page'),next:$('next-scene'),prompt:$('outro-prompt'),onComplete(){art?.destroy();$('accessible').textContent='八关完成';window.dispatchEvent(new CustomEvent('one-line:swipe-up-complete',{detail:{levelId:index+1,title:levels[index].title,container:$('next-scene')}}));}});
function loadLevel(n){
 clearTimeout(nextTimer);settlement.hide();outro.setReady(false);art?.destroy();index=n;
 for(const button of $('level-list').children){if(Number(button.dataset.level)===n)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');}
 game.dataset.level=String(n+1);game.setAttribute('aria-label',`一笔画第 ${n+1} 关`);
 const canFinish=createRouteJudge(levels[n]);
 art=mountArtGame({level:levels[n],svg:board,onEvent:text=>{$('accessible').textContent=text;},onInvalid:reason=>soundEvent('invalid',{reason}),onStep({undo,run}){
   soundEvent(undo?'undo':canFinish(run)===false?'wrong-route':'select');
 },onWin(){
   $('accessible').textContent=`第 ${index+1} 关完成`;
   const final=index===levels.length-1;soundEvent(final?'final-complete':'level-complete',{level:index+1});
   nextTimer=setTimeout(()=>settlement.show(final),1500);

 }});
 if(unlocked)board.focus({preventScroll:true});
}
$('reset').onclick=()=>{soundEvent('reset');loadLevel(index);};
$('outro-prompt').onclick=()=>outro.complete();
game.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('panel').open){e.preventDefault();loadLevel(index);return;}if(outro.active()&&e.key==='ArrowUp'){e.preventDefault();outro.complete();}});
function placePanel(panel=$('panel')){const r=game.getBoundingClientRect();panel.style.left=`${r.left+r.width/2}px`;panel.style.top=`${r.top+r.height/2}px`;panel.style.width=`${Math.min(280,r.width-40)}px`;}
$('settings').onclick=()=>{soundEvent('settings');placePanel();$('panel').showModal();};
$('close').onclick=()=>{void audio.play('ui');$('panel').close();};
$('restart').onclick=()=>{soundEvent('reset');loadLevel(0);$('panel').close();};
$('map-open').onclick=()=>{soundEvent('settings');placePanel($('map-panel'));$('map-panel').showModal();};
$('map-close').onclick=()=>{void audio.play('ui');$('map-panel').close();};
$('map-panel').addEventListener('close',()=>board.focus({preventScroll:true}));
$('level-list').addEventListener('click',e=>{const button=e.target.closest('button[data-level]');if(!button)return;soundEvent('continue');loadLevel(Number(button.dataset.level));$('map-panel').close();});
$('panel').addEventListener('close',()=>{if(settlement.visible())document.querySelector('#settlement button').focus({preventScroll:true});else board.focus({preventScroll:true});});
window.addEventListener('resize',()=>{for(const id of ['panel','map-panel'])if($(id).open)placePanel($(id));});
for(const id of ['sound','music']){$(id).onchange=()=>{
 audio.unlock();
 if(id==='sound')audio.setSound($(id).checked);else audio.setMusic($(id).checked);
 void audio.play('ui',{force:id==='sound'});
 try{localStorage.setItem(`one-line-${id}`,$(id).checked?'on':'off');}catch{}
};}
const startup=$('startup'),preloadedImages=[];
async function prepareGame(){
 if(loadingAssets||assetsReady)return;loadingAssets=true;startup.disabled=true;startup.textContent='加载资源 0%';
 let completed=0;const total=15,done=()=>{startup.textContent=`加载资源 ${Math.round(++completed/total*100)}%`;};
 try{
  const pictures=['./wallpaper.svg','./assets/sun-white-hot.png','./assets/error-cross-paint.png','./assets/settlement/wave-traced.svg','./assets/settlement/laugh-traced.svg'];
  const results=await Promise.allSettled([
   ...pictures.map(async url=>{const image=new Image();image.src=url;await image.decode();preloadedImages.push(image);done();}),
   document.fonts.load('32px WinSpray','WINThanks for playing!').then(done),
   audio.preload(()=>done()),
   (async()=>{
    const response=await fetch('./levels.json');if(!response.ok)throw new Error('关卡文件加载失败');
    const data=await response.json();levels=(Array.isArray(data)?data:data.levels).map(item=>normalizeLevel(item.level||item));
    if(levels.length!==8)throw new Error('需要完整的八关数据');
    for(const level of levels){const errors=validateForPlay(level);if(errors.length)throw new Error(`${level.title}: ${errors.join('；')}`);}
    done();
   })()
  ]);
  const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason;
  $('level-list').replaceChildren();
  for(let n=0;n<levels.length;n++){const button=document.createElement('button');button.type='button';button.dataset.level=String(n);button.textContent=String(n+1);button.setAttribute('aria-label',`第 ${n+1} 关`);$('level-list').append(button);}
  loadLevel(0);assetsReady=true;$('loading-screen').hidden=true;$('loading-screen').setAttribute('aria-busy','false');$('device').inert=false;document.body.classList.remove('loading');$('unlock').disabled=false;lock.setAttribute('aria-busy','false');
 }catch(error){startup.textContent='加载失败，点击重试';startup.disabled=false;console.warn('资源准备失败',error);}
 finally{loadingAssets=false;}
}
startup.addEventListener('click',()=>void prepareGame());
void prepareGame();
