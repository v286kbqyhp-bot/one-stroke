import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameAudio} from '../public/audio.mjs';
test('preload, gesture playback, interruption recovery, and disabled music',async()=>{
 const events={},windowEvents={};let context,media,requests=0;
 globalThis.document={hidden:false,documentElement:{dataset:{}},addEventListener:(n,fn)=>events[n]=fn};
 globalThis.window={addEventListener:(n,fn)=>windowEvents[n]=fn,AudioContext:class{
  constructor(){context=this;this.state='suspended';this.resumes=0;}
  resume(){this.resumes++;this.state='running';return Promise.resolve();}
  decodeAudioData(){return Promise.resolve({});}
 }};
 globalThis.Audio=class{constructor(){media=this;this.paused=true;this.plays=0;}canPlayType(){return "probably";}setAttribute(){}getAttribute(){return this.src;}load(){}addEventListener(){}play(){this.plays++;this.paused=false;return Promise.resolve();}pause(){this.paused=true;}};
 globalThis.fetch=async()=>{requests++;return{ok:true,arrayBuffer:async()=>new ArrayBuffer(8),blob:async()=>new Blob(['audio'])};};
 const audio=createGameAudio();let count=0;await audio.preload(()=>count++);
 assert.equal(requests,6);assert.equal(count,6);assert.equal(media.loop,true);assert.equal(context.resumes,0);assert.equal(media.plays,0);assert.match(media.src,/^blob:/);
 audio.unlock();await Promise.resolve();assert.equal(media.plays,1);assert.equal(context.state,'running');
 document.hidden=true;events.visibilitychange();assert.equal(media.paused,true);
 context.state='interrupted';document.hidden=false;events.visibilitychange();await Promise.resolve();await Promise.resolve();assert.equal(context.state,'running');assert.equal(media.paused,false);
 audio.setMusic(false);events.touchend();assert.equal(media.paused,true);
 audio.setMusic(true);assert.equal(media.paused,false);
});
