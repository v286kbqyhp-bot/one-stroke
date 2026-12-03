import {createIrisTransition} from './iris-transition.mjs?v=1';
import {mountArtGame} from './game.mjs?v=eye-feedback-62';
import {normalizeLevel,validateForPlay} from './editor/engine.mjs';
import {createSwipeOutro} from './editor/swipe.mjs?v=buttons-1';
import {mountCRT} from './crt.mjs?v=alpha-57';
import {createSettlement} from './settlement.mjs?v=dungeon-1';
import {createGameAudio} from './audio.mjs?v=dark-shrine-1';
import {createRouteJudge} from './route-judge.mjs';
const $=id=>document.getElementById(id);
for(const id of ['sound','music']){try{$(id).checked=localStorage.getItem(`one-line-${id}`)!=='off';}catch{}}
const audio=createGameAudio({sound:$('sound').checked,music:$('music').checked});
const board=$('board'),game=$('game');
let assetsReady=false,loadingAssets=false,unlocked=true;
const crt=mountCRT(game);crt.setEnabled(true);
const iris=createIrisTransition(game);
// Audio begins on the first real game gesture; entering the game requires no unlock screen.
for(const event of ['pointerdown','keydown'])game.addEventListener(event,()=>audio.unlock(),{once:true});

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
const outro=createSwipeOutro({wrap:game,page:$('play-page'),next:$('next-scene'),prompt:$('outro-prompt'),onComplete(){art?.destroy();$('accessible').textContent=`${levels.length} 关完成`;window.dispatchEvent(new CustomEvent('one-line:swipe-up-complete',{detail:{levelId:index+1,title:levels[index].title,container:$('next-scene')}}));}});
function loadLevel(n,{withinIris=false}={}){
 if(!withinIris)iris.cancel();
 clearTimeout(nextTimer);settlement.hide();outro.setReady(false);art?.destroy();index=n;
 for(const button of $('level-list').children){if(Number(button.dataset.level)===n)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');}
 game.dataset.level=String(n+1);game.setAttribute('aria-label',`一笔画第 ${n+1} 关`);
 const canFinish=createRouteJudge(levels[n]);
 art=mountArtGame({level:levels[n],svg:board,onEvent:text=>{$('accessible').textContent=text;},onInvalid:reason=>soundEvent('invalid',{reason}),onStep({undo,run}){
   soundEvent(undo?'undo':canFinish(run)===false?'wrong-route':'select');
 },onWin(){
   $('accessible').textContent=`第 ${index+1} 关完成`;
   const final=index===levels.length-1;soundEvent(final?'final-complete':'level-complete',{level:index+1});
   nextTimer=setTimeout(()=>{
     const source=art.getIris();
     if(final){void iris.play(source,()=>settlement.show(true),()=>({x:source.x,y:source.y,r:0}));}
     else{void iris.play(source,()=>loadLevel(index+1,{withinIris:true}),()=>art.getIris(levels[index].start));}
   },1000);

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
 if(loadingAssets||assetsReady)return;loadingAssets=true;startup.disabled=true;startup.textContent='加载资源 0%';$('loading-progress').value=0;$('loading-screen').setAttribute('aria-busy','true');
 let completed=0,audioCompleted=0;const total=6+audio.preloadAssetCount;
 const update=()=>{const percent=Math.min(100,Math.round((completed+audioCompleted)/total*100));startup.textContent=`加载资源 ${percent}%`;$('loading-progress').value=percent;};
 const done=()=>{completed++;update();};
 try{
  const pictures=['./assets/eldritch-cover.svg','./assets/error-cross-paint.png','./assets/settlement/wave-traced.svg','./assets/settlement/laugh-traced.svg'];
  const results=await Promise.allSettled([
   ...pictures.map(async url=>{const image=new Image();image.src=url;await image.decode();preloadedImages.push(image);done();}),
   document.fonts.load('32px WinSpray','WINThanks for playing!').then(done),
   audio.preload(count=>{audioCompleted=count;update();}).then(()=>{audioCompleted=audio.preloadAssetCount;update();}),
   (async()=>{
    const response=await fetch('./levels.json');if(!response.ok)throw new Error('关卡文件加载失败');
    const data=await response.json();levels=(Array.isArray(data)?data:data.levels).map(item=>normalizeLevel(item.level||item));
    if(!levels.length)throw new Error('关卡数据为空');
    for(const level of levels){const errors=validateForPlay(level);if(errors.length)throw new Error(`${level.title}: ${errors.join('；')}`);}
    done();
   })()
  ]);
  const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason;
  $('level-list').replaceChildren();
  for(let n=0;n<levels.length;n++){const button=document.createElement('button');button.type='button';button.dataset.level=String(n);button.textContent=String(n+1);button.setAttribute('aria-label',`第 ${n+1} 关`);$('level-list').append(button);}
  loadLevel(0);assetsReady=true;$('loading-screen').hidden=true;$('loading-screen').setAttribute('aria-busy','false');$('device').inert=false;document.body.classList.remove('loading');game.inert=false;game.style.opacity='1';board.focus({preventScroll:true});
 }catch(error){startup.textContent='加载失败，点击重试';startup.disabled=false;$('loading-screen').setAttribute('aria-busy','false');console.warn('资源准备失败',error);}
 finally{loadingAssets=false;}
}
startup.addEventListener('click',()=>void prepareGame());
void prepareGame();
