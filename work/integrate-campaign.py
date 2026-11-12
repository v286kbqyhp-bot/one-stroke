from pathlib import Path
p=Path('public/app.js');s=p.read_text();s=s[:s.index('function point(e)')];s=s.replace("'use strict';", "import {mountArtGame} from './game.mjs';\nimport {normalizeLevel,validateForPlay} from './editor/engine.mjs';\nimport {createSwipeOutro} from './editor/swipe.mjs';")
s=s.replace("const lock=$('lock'),board=$('board'),line=$('line');", "const lock=$('lock'),board=$('board');")
s=s.replace("let unlocked=false,unlockPointer=null,originY=0,drag=0,pointer=null,points=[],won=false,keyPoint=null,frame=0;", "let unlocked=false,unlockPointer=null,originY=0,drag=0;")
s=s.replace("board.style.transform='';game.style.opacity='1';", "board.style.transform='';game.style.opacity='1';board.focus({preventScroll:true});")
s+='''
let levels=[],index=0,art=null,nextTimer=0;
const outro=createSwipeOutro({wrap:game,page:$('play-page'),next:$('next-scene'),prompt:$('outro-prompt'),onComplete(){art?.destroy();$('accessible').textContent='八关完成';window.dispatchEvent(new CustomEvent('one-line:swipe-up-complete',{detail:{levelId:index+1,title:levels[index].title,container:$('next-scene')}}));}});
function loadLevel(n){
 clearTimeout(nextTimer);outro.setReady(false);art?.destroy();index=n;
 game.dataset.level=String(n+1);game.setAttribute('aria-label',`一笔画第 ${n+1} 关`);
 art=mountArtGame({level:levels[n],svg:board,onEvent:text=>{$('accessible').textContent=text;},onWin(){
   $('accessible').textContent=`第 ${index+1} 关完成`;
   if(levels[index].outro==='swipe-up'||index===levels.length-1)outro.setReady(true);
   else nextTimer=setTimeout(()=>{if(!$('panel').open)loadLevel(index+1);},750);
 }});
 if(unlocked)board.focus({preventScroll:true});
}
$('reset').onclick=()=>loadLevel(index);
$('outro-prompt').onclick=()=>outro.complete();
game.addEventListener('keydown',e=>{if(outro.active()&&e.key==='ArrowUp'){e.preventDefault();outro.complete();}});
function placePanel(){const r=game.getBoundingClientRect(),panel=$('panel');panel.style.left=`${r.left+r.width/2}px`;panel.style.top=`${r.top+r.height/2}px`;panel.style.width=`${Math.min(280,r.width-40)}px`;}
$('settings').onclick=()=>{placePanel();$('panel').showModal();};
$('close').onclick=()=>$('panel').close();
$('panel').addEventListener('close',()=>{if(board.dataset.won==='true'&&index<levels.length-1&&!outro.active())nextTimer=setTimeout(()=>loadLevel(index+1),300);});
window.addEventListener('resize',()=>{if($('panel').open)placePanel();});
for(const id of ['sound','music']){try{$(id).checked=localStorage.getItem(`one-line-${id}`)!=='off';}catch{}$(id).onchange=()=>{try{localStorage.setItem(`one-line-${id}`,$(id).checked?'on':'off');}catch{}};}
try{
 const response=await fetch('./levels.json');if(!response.ok)throw new Error('关卡文件加载失败');
 const data=await response.json();levels=(Array.isArray(data)?data:data.levels).map(item=>normalizeLevel(item.level||item));
 if(levels.length!==8)throw new Error('需要完整的八关数据');
 for(const level of levels){const errors=validateForPlay(level);if(errors.length)throw new Error(`${level.title}: ${errors.join('；')}`);}
 loadLevel(0);
}catch(error){$('accessible').classList.remove('sr-only');$('accessible').textContent=`关卡加载失败，请刷新重试。${error.message}`;console.error(error);}
'''
p.write_text(s)
p=Path('public/index.html');s=p.read_text();a=s.index('<main id="game"');b=s.index('<section id="lock"',a)
pre=Path('public/previews/light.html').read_text();i=pre.index('<button id="settings"');j=pre.index('<section class="notes">');controls=pre[i:j].removesuffix('</div>');controls=controls.replace('重置预览','重置本关')
s=s[:a]+'''<main id="game" aria-label="一笔画" inert><div id="play-page">
<svg id="board" viewBox="0 0 393 790" preserveAspectRatio="none" tabindex="0" role="group" aria-label="一笔画关卡"></svg>
'''+controls+'''<button id="outro-prompt" hidden aria-label="向上滑进入下一幕"><span></span></button></div>
<section id="next-scene" hidden inert tabindex="-1" aria-label="下一幕" aria-hidden="true"></section>
<p id="accessible" class="sr-only" aria-live="polite"></p></main>
'''+s[b:]
s=s.replace('<script src="app.js?v=unlock-2"></script>', '''<dialog id="panel"><h2>设置</h2><label>音效<input id="sound" type="checkbox" checked aria-label="音效"></label><label>音乐<input id="music" type="checkbox" checked aria-label="音乐"></label><button id="close">关闭</button></dialog>
<script type="module" src="app.js?v=campaign-1"></script>''').replace('style.css?v=unlock-2','style.css?v=campaign-1')
p.write_text(s)
p=Path('public/style.css');s=p.read_text();s+='''
/* Campaign uses the approved SVG art within the existing lock-screen shell. */
#game{padding:0;display:block;overflow:hidden;touch-action:none}#play-page,#next-scene{position:absolute;inset:0;background:white}#board{width:100%;height:100%;aspect-ratio:auto;overflow:hidden;outline-offset:-4px}#board:focus:not(:focus-visible){outline:none}
#next-scene[hidden],#outro-prompt[hidden]{display:none}#next-scene{z-index:2;outline:0}
#settings,#reset{position:absolute;width:46px;height:46px;display:grid;place-items:center;border-radius:50%;background:#f0f4e7;box-shadow:none;color:#46583a;border:1px solid #e2e9d5;padding:10px}
#settings{right:7%;top:max(8%,env(safe-area-inset-top))}#reset{left:50%;bottom:max(8%,env(safe-area-inset-bottom));transform:translateX(-50%)}#settings svg,#reset svg{width:23px;height:23px;stroke-width:2.4}#settings:hover,#reset:hover{background:#e1eccb}#settings:active{transform:scale(.94)}#reset:active{transform:translateX(-50%) scale(.94)}
#outro-prompt{position:absolute;bottom:max(8px,env(safe-area-inset-bottom));left:25%;width:50%;height:36px;background:transparent;border:0;display:grid;place-items:center;padding:0}#outro-prompt span{width:70%;height:5px;border-radius:4px;background:#303337}
dialog{position:fixed;margin:0;transform:translate(-50%,-50%);background:#fff;border:1px solid #dce5cd;border-radius:22px;box-shadow:none;color:#35422d;padding:24px;max-width:calc(100vw - 40px)}dialog::backdrop{background:#20262166}dialog h2{margin:0 0 20px;font-size:20px}dialog label{display:flex;align-items:center;justify-content:space-between;margin:20px 0}dialog button{background:#f0f4e7;border:1px solid #dce5cd;border-radius:12px;color:#35422d;padding:10px 16px;min-height:44px}
dialog input{appearance:none;width:46px;height:28px;border-radius:20px;background:#d3dcc7;position:relative;cursor:pointer}dialog input:before{content:'';position:absolute;left:3px;top:3px;width:22px;height:22px;background:white;border-radius:50%;transition:transform .15s}dialog input:checked{background:#a7c95a}dialog input:checked:before{transform:translateX(18px)}dialog input:focus-visible{outline:3px solid #596b3c;outline-offset:3px}.eye{cursor:grab}.eye:active{cursor:grabbing}
@media(prefers-reduced-motion:reduce){dialog input:before{transition:none}}
''';p.write_text(s)
