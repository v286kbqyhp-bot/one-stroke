const root=new URL('./assets/audio/',import.meta.url);
const cues={ui:'ui-click.mp3',select:'select.mp3',wrong:'select.mp3',undo:'undo-pop.wav',invalid:'red-cross.wav',victory:'victory.mp3'};
export function createGameAudio({sound=true,music=true}={}){
 let soundOn=sound,musicOn=music,context=null,started=false,track=0,hidden=document.hidden,epoch=0,selectionEpoch=0;
 const buffers=new Map(),voices=new Set(),tracks=new Map();let preloadTask=null;
 const report=state=>document.documentElement.dataset.musicState=state;
 const bgm=new Audio();bgm.preload='auto';bgm.volume=.23;bgm.setAttribute('playsinline','');
 // Prefer the original Vorbis loop; retain MP3 compatibility for older Safari.
 const playlist=[bgm.canPlayType('audio/ogg; codecs="vorbis"')?'dark-shrine.ogg':'dark-shrine.mp3'];
 bgm.loop=true;
 function load(file){
  if(!buffers.has(file))buffers.set(file,fetch(new URL(file,root),{signal:AbortSignal.timeout(90000)}).then(r=>{if(!r.ok)throw new Error(`Audio ${r.status}`);return r.arrayBuffer();}).then(data=>context.decodeAudioData(data)).catch(error=>{buffers.delete(file);throw error;}));
  return buffers.get(file);
 }
 function prepare(resume=true){
  if(!context){const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return false;context=new AudioContext();}
  if(resume&&context.state!=='running'&&context.state!=='closed'){void context.resume().catch(error=>console.warn('音频恢复等待下一次操作',error));}
  return true;
 }
 function musicSource(){return tracks.get(playlist[track])||new URL(playlist[track],root).href;}
 function playMusic(){
  if(!started||!musicOn||hidden)return;
  if(!bgm.getAttribute('src'))bgm.src=musicSource();
  if(!bgm.paused)return;
  void bgm.play().then(()=>report('playing')).catch(error=>{report('needs-gesture');console.warn('音乐播放等待下一次操作',error);});
 }
 bgm.addEventListener('ended',()=>{track=(track+1)%playlist.length;bgm.src=musicSource();playMusic();});
 function stopVoice(voice){try{voice.source.stop();}catch{}voices.delete(voice);}
 function stopEffects(){for(const voice of [...voices])stopVoice(voice);}
 async function play(name,{force=false}={}){
  if((!soundOn&&!force)||hidden||!cues[name]||!prepare())return;
  const selection=name==='select'||name==='wrong'||name==='undo';
  const selectionToken=selection||name==='victory'?++selectionEpoch:selectionEpoch;
  const requested=performance.now(),own=epoch;
  try{
   const buffer=await load(cues[name]);
   if((!soundOn&&!force)||hidden||own!==epoch||performance.now()-requested>450)return;
   if(selection&&selectionToken!==selectionEpoch)return;
   const group=selection?'selection':name;
   for(const voice of [...voices])if(voice.group===group||(name==='victory'&&voice.group==='selection'))stopVoice(voice);
   const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;
   gain.gain.value=name==='ui'?.55:name==='invalid'?.65:name==='victory'?.6:.45;
   // Keep the same timbre and volume; a tiny pitch change must not reveal the solution.
   if(name==='wrong')source.playbackRate.value=.985;
   source.connect(gain);
   gain.connect(context.destination);
   const voice={source,group};voices.add(voice);source.onended=()=>{voices.delete(voice);source.disconnect();gain.disconnect();};source.start();
  }catch(error){console.warn('音效加载失败',name,error);}
 }
 async function preload(onProgress=()=>{}){
  if(preloadTask)return preloadTask;
  if(!prepare(false))throw new Error('浏览器不支持音频');
  const effects=[...new Set(Object.values(cues))];let done=0;const total=effects.length+playlist.length;
  const complete=()=>onProgress(++done,total);
  preloadTask=Promise.allSettled([
   ...effects.map(async file=>{await load(file);complete();}),
   ...playlist.map(async file=>{
    if(!tracks.has(file)){const response=await fetch(new URL(file,root),{signal:AbortSignal.timeout(90000)});if(!response.ok)throw new Error(`Music ${response.status}`);const blob=await response.blob();tracks.set(file,URL.createObjectURL(blob));}complete();
   })
  ]).then(results=>{const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason;bgm.src=musicSource();bgm.load();report('ready');}).catch(error=>{preloadTask=null;throw error;});
  return preloadTask;
 }
 function unlock(){
  started=true;
  if(prepare())for(const file of new Set(Object.values(cues)))void load(file).catch(()=>{});
  playMusic();
 }
 function setSound(value){soundOn=value;if(!value){epoch++;stopEffects();}}
 function setMusic(value){musicOn=value;if(value){started=true;prepare();playMusic();}else{bgm.pause();report('off');}}
 function restore(){hidden=document.hidden;if(!started||hidden)return;prepare();playMusic();}
 document.addEventListener('visibilitychange',()=>{hidden=document.hidden;if(hidden){epoch++;bgm.pause();stopEffects();}else restore();});
 window.addEventListener('pageshow',restore);window.addEventListener('focus',restore);
 // Run inside real gestures, including the first touch after an iOS audio interruption.
 document.addEventListener('touchend',restore,{capture:true,passive:true});
 document.addEventListener('pointerup',restore,{capture:true,passive:true});
 document.addEventListener('keydown',restore,{capture:true});
 return {unlock,preload,play,setSound,setMusic,preloadAssetCount:new Set(Object.values(cues)).size+playlist.length};
}
