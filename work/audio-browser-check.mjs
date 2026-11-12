import {chromium} from '/Applications/ChatGPT.app/Contents/Resources/cua_node/lib/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {normalizeLevel} from '../public/editor/engine.mjs';
import {solveDesign} from './design-next-levels.mjs';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const page=await browser.newPage({viewport:{width:1100,height:1000},reducedMotion:'reduce'});
const errors=[],failed=[];page.on('pageerror',e=>errors.push(String(e)));
page.on('response',r=>{if(r.status()>=400)failed.push([r.status(),r.url()]);});
await page.addInitScript(()=>{
 const NativeAudio=window.Audio;window.__tracks=[];window.__starts=[];window.__events=[];
 window.Audio=function(...args){const a=new NativeAudio(...args);window.__tracks.push(a);return a;};
 const native=AudioContext.prototype.createBufferSource;
 AudioContext.prototype.createBufferSource=function(){const s=native.call(this),start=s.start.bind(s);
  s.start=(...args)=>{window.__starts.push({duration:s.buffer?.duration,rate:s.playbackRate.value});return start(...args);};return s;
 };
 window.addEventListener('one-line:audio',e=>window.__events.push(e.detail));
});
try{
 await page.goto('http://127.0.0.1:4173/?audio-qa=1');
 await page.locator('#board .eye').first().waitFor();
 assert.equal(await page.evaluate(()=>window.__tracks[0].getAttribute('src')),null);
 await page.locator('#unlock').click();await page.waitForFunction(()=>document.querySelector('#lock').hidden);
 await page.waitForFunction(()=>window.__tracks[0].currentTime>0&&window.__starts.length>0);
 // Boundary events are simulated; each resulting track must actually load and play.
 const playlist=[];
 for(let i=0;i<3;i++){
  await page.waitForFunction(()=>{const a=window.__tracks[0];return Number.isFinite(a.duration)&&a.duration>0&&a.readyState>=3&&a.currentTime>0&&!a.paused;});
  playlist.push(await page.evaluate(()=>window.__tracks[0].src.split('/').at(-1)));
  const before=await page.evaluate(()=>window.__tracks[0].src);
  await page.evaluate(()=>window.__tracks[0].dispatchEvent(new Event('ended')));
  await page.waitForFunction(before=>window.__tracks[0].src!==before,before,{timeout:8000}).catch(async error=>{console.log('BGM STATE',i,await page.evaluate(()=>{const a=window.__tracks[0];return {src:a.src,time:a.currentTime,duration:a.duration,paused:a.paused,ended:a.ended,seeking:a.seeking,ready:a.readyState,error:a.error?.message};}));throw error;});
  console.log('BGM ended',playlist.at(-1));
 }
 assert.deepEqual(playlist,['Baguira.mp3','Boy.mp3','Sudo.mp3']);
 assert.ok((await page.evaluate(()=>window.__tracks[0].src)).endsWith('/Baguira.mp3'));
 await page.locator('#settings').click();await page.locator('#music').uncheck();
 assert.equal(await page.evaluate(()=>window.__tracks[0].paused),true);
 await page.locator('#music').check();await page.waitForFunction(()=>!window.__tracks[0].paused);
 await page.locator('#sound').uncheck();await page.waitForTimeout(150);
 assert.equal(await page.evaluate(()=>window.__tracks[0].paused),false);
 await page.locator('#close').click();const count=await page.evaluate(()=>window.__starts.length);
 await page.locator('#settings').click();await page.waitForTimeout(150);
 assert.equal(await page.evaluate(()=>window.__starts.length),count,'muted settings button is silent');
 await page.locator('#sound').check();await page.locator('#close').click();
 const data=JSON.parse(fs.readFileSync(new URL('../public/levels.json',import.meta.url)));
 const levels=(Array.isArray(data)?data:data.levels).map(x=>normalizeLevel(x.level||x));
 const arrow=(a,b)=>{const [x,y]=a.split(',').map(Number),[u,v]=b.split(',').map(Number);return u>x?'ArrowRight':u<x?'ArrowLeft':v>y?'ArrowDown':'ArrowUp';};
 let checkedWrong=false;
 for(let i=0;i<levels.length;i++){
  const level=levels[i],solved=solveDesign(level);
  assert.equal(await page.locator('#game').getAttribute('data-level'),String(i+1));
  if(!checkedWrong&&solved.failures.length){
   const bad=solved.failures[0].path;await page.evaluate(()=>window.__events=[]);
   for(let n=1;n<bad.length;n++)await page.locator('#board').press(arrow(bad[n-1],bad[n]));
   assert.ok(await page.evaluate(()=>window.__events.some(e=>e.name==='wrong-route')));
   await page.waitForTimeout(100);
   assert.ok(await page.evaluate(()=>window.__starts.some(s=>Math.abs(s.rate-.985)<.0001)),'wrong selection uses a subtle score variant');
   await page.locator('#reset').click();checkedWrong=true;
  }
  const win=solved.wins[0].path;await page.evaluate(()=>window.__events=[]);
  if(i===1){
   await page.locator('#board').press(arrow(win[0],win[1]));
   await page.waitForTimeout(80);
   const beforeUndo=await page.evaluate(()=>window.__starts.length);
   await page.evaluate(()=>window.__events=[]);
   await page.locator('#board').press(arrow(win[1],win[0]));
   await page.waitForTimeout(100);
   assert.equal(await page.locator('#board').getAttribute('data-path'),JSON.stringify([win[0]]));
   assert.deepEqual(await page.evaluate(()=>window.__events.map(e=>e.name)),['undo']);
   assert.ok(await page.evaluate(n=>window.__starts.slice(n).some(s=>s.duration>.04&&s.duration<.08),beforeUndo),'selected bubble audio plays on backtracking');
  }
  // A forbidden move must use the rejection sound; holding the same key does not repeat it.
  if(i===0){await page.locator('#board').focus();await page.keyboard.down('ArrowLeft');await page.keyboard.down('ArrowLeft');await page.keyboard.up('ArrowLeft');
   assert.equal(await page.evaluate(()=>window.__events.filter(e=>e.name==='invalid').length),1);
  }
  for(let n=1;n<win.length;n++)await page.locator('#board').press(arrow(win[n-1],win[n]));
  assert.equal(await page.locator('#board').getAttribute('data-won'),'true');
  assert.equal(await page.evaluate(()=>window.__events.filter(e=>['level-complete','final-complete'].includes(e.name)).length),1);
  if(i<levels.length-1){await page.locator('#settlement button').click();await page.waitForFunction(n=>document.querySelector('#game').dataset.level===String(n),i+2);}
 }
 assert.ok(checkedWrong);
 await page.waitForTimeout(200);
 assert.ok(await page.evaluate(()=>window.__starts.some(s=>s.duration>2.6&&s.duration<3)),'victory audio decoded and played');
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 const report={playlist,playlistBoundary:'simulated ended events, actual track loading/playback verified',allEightLevelsWon:true,bubbleUndo:true,wrongRouteVariant:true,muteAndMusicControls:true,redCrossOncePerGesture:true,pageErrors:errors,failedResponses:failed,sourceStarts:await page.evaluate(()=>window.__starts)};
 fs.writeFileSync(new URL('../artifacts/audio-candidates-20261111/browser-check.json',import.meta.url),JSON.stringify(report,null,2));
 console.log(JSON.stringify({...report,sourceStarts:report.sourceStarts.length},null,2));
}finally{await browser.close();}
