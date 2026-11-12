'use strict';
const $=id=>document.getElementById(id);
const lock=$('lock'),board=$('board'),line=$('line');
let unlocked=false,unlockPointer=null,originY=0,drag=0,pointer=null,points=[],won=false,keyPoint=null,frame=0;
// One progress value drives separate layers; spring keeps release velocity continuous.
const screen=$('screen'),game=$('game'),clock=$('clock');
const wallpaper=lock.querySelector('.wallpaper'),status=lock.querySelector('.status-icons');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let progress=0,motionFrame=0,motionVelocity=0,lastY=0,lastTime=0,travel=1,originProgress=0,committing=false;
const clamp=v=>Math.max(0,Math.min(1,v));
function paintUnlock(p){
  progress=clamp(p);
  const q=progress,quiet=reduced.matches;
  clock.style.transform=quiet?'none':`translateY(${-140*q}px) scale(${1-.08*q})`;
  clock.style.opacity=String(1-clamp(q*2));
  status.style.opacity=String(1-clamp(q*2));
  wallpaper.style.transform=quiet?'none':`scale(${1+.08*q})`;
  lock.style.opacity=String(1-q);
  $('unlock').style.opacity=String(1-clamp(q*2.5));
  board.style.transform=quiet?'none':`scale(${1+.16*(1-q)})`;
  game.style.opacity=String(q);
}
function completeUnlock(){
  paintUnlock(1);unlocked=true;committing=false;lock.hidden=true;lock.style.display='none';
  lock.inert=true;game.inert=false;screen.classList.remove('unlock-moving');
  board.style.transform='';game.style.opacity='1';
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
function enter(velocity=0){if(unlocked||committing)return;committing=true;settle(1,velocity);}
lock.addEventListener('pointerdown',e=>{
  if(unlocked||committing||unlockPointer!==null||e.button!==0)return;
  cancelAnimationFrame(motionFrame);unlockPointer=e.pointerId;originY=lastY=e.clientY;
  originProgress=progress;lastTime=e.timeStamp;motionVelocity=0;drag=0;
  travel=Math.max(160,lock.clientHeight*.5);screen.classList.add('unlock-moving');lock.setPointerCapture(e.pointerId);
});
lock.addEventListener('pointermove',e=>{
  if(e.pointerId!==unlockPointer)return;
  const dt=Math.max(1,e.timeStamp-lastTime);
  motionVelocity=(lastY-e.clientY)/dt*1000/travel;
  lastY=e.clientY;lastTime=e.timeStamp;drag=originY-e.clientY;
  paintUnlock(originProgress+drag/travel);
});
function releaseUnlock(e){
  if(e.pointerId!==unlockPointer)return;unlockPointer=null;
  const v=e.timeStamp-lastTime>90?0:motionVelocity;
  if(e.type==='pointerup'&&(progress>.34||(progress>.055&&v>1.5)))enter(Math.max(0,v));else settle(0,v);
}
lock.addEventListener('pointerup',releaseUnlock);lock.addEventListener('pointercancel',releaseUnlock);
lock.addEventListener('lostpointercapture',e=>{if(e.pointerId===unlockPointer){unlockPointer=null;settle(0);}});
$('unlock').addEventListener('click',e=>{if(e.detail===0)enter();});
window.addEventListener('resize',()=>{if(!unlocked&&!committing){unlockPointer=null;settle(0);}});
paintUnlock(0);
function point(e){const r=board.getBoundingClientRect();return{x:(e.clientX-r.left)*1000/r.width,y:(e.clientY-r.top)*500/r.height};}
function near(p,x,y){const r=board.getBoundingClientRect();return Math.hypot((p.x-x)*r.width/1000,(p.y-y)*r.height/500)<Math.max(24,35*r.width/1000);}
function render(){frame=0;line.setAttribute('d',points.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));}
function schedule(){if(!frame)frame=requestAnimationFrame(render);}
function reset(){pointer=null;points=[];keyPoint=null;won=false;line.setAttribute('d','');$('endFace').setAttribute('fill','#303337');$('result').hidden=true;$('instruction').textContent='从黄色圆，一笔连到黑色圆';$('accessible').textContent='';}
function finish(){won=true;pointer=null;points.push({x:880,y:250});schedule();$('endFace').setAttribute('fill','#ffc800');$('instruction').textContent='第一关完成';$('result').hidden=false;$('accessible').textContent='第一关完成';}
board.addEventListener('pointerdown',e=>{if(!unlocked||won||pointer!==null||e.button!==0)return;const p=point(e);if(!near(p,120,250))return;e.preventDefault();pointer=e.pointerId;points=[{x:120,y:250},p];board.setPointerCapture(pointer);schedule();});
board.addEventListener('pointermove',e=>{if(e.pointerId!==pointer||won)return;const samples=e.getCoalescedEvents?.()||[e];for(const sample of samples.length?samples:[e]){const p=point(sample);if(p.x<0||p.x>1000||p.y<0||p.y>500){reset();return;}points.push(p);if(near(p,880,250)){finish();return;}}schedule();});
board.addEventListener('pointerup',e=>{if(e.pointerId!==pointer)return;if(near(point(e),880,250))finish();else reset();});
board.addEventListener('pointercancel',()=>{if(!won)reset();});
board.addEventListener('lostpointercapture',()=>{if(pointer!==null&&!won)reset();});
$('replay').addEventListener('click',reset);
$('keyboard').addEventListener('click',()=>{if(won)reset();keyPoint={x:120,y:250};points=[{...keyPoint}];schedule();$('accessible').textContent='连线已开始，使用方向键移动到右侧圆';});
$('keyboard').addEventListener('keydown',e=>{if(e.key==='Escape'){reset();return;}if(!keyPoint||won)return;const d={ArrowRight:[20,0],ArrowLeft:[-20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];if(!d)return;e.preventDefault();keyPoint={x:Math.max(0,Math.min(1000,keyPoint.x+d[0])),y:Math.max(0,Math.min(500,keyPoint.y+d[1]))};points.push({...keyPoint});if(near(keyPoint,880,250))finish();else schedule();});
window.addEventListener('resize',()=>{if(pointer!==null)reset();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&pointer!==null)reset();});
