// One iris surface covers the scene swap, then contracts onto the next eye.
export function createIrisTransition(host){
 const layer=document.createElement('div');layer.id='iris-transition';layer.hidden=true;layer.setAttribute('aria-hidden','true');
 layer.innerHTML='<svg width="100%" height="100%"><circle fill="#06060b"/></svg>';host.append(layer);
 const circle=layer.querySelector('circle'),quiet=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0,token=0,resolveFrame=null;
 function cancel(){token++;cancelAnimationFrame(frame);resolveFrame?.(false);resolveFrame=null;layer.hidden=true;host.classList.remove('iris-moving');host.inert=false;}
 function paint(p,r){circle.setAttribute('cx',p.x);circle.setAttribute('cy',p.y);circle.setAttribute('r',Math.max(0,r));}
 function move(from,to,duration,point,own){return new Promise(resolve=>{
  resolveFrame=resolve;const start=performance.now();
  const tick=now=>{if(own!==token){resolve(false);return;}const p=Math.min(1,(now-start)/duration),q=p*p*(3-2*p);paint(point,from+(to-from)*q);
   if(p<1)frame=requestAnimationFrame(tick);else{resolveFrame=null;resolve(true);}};
  frame=requestAnimationFrame(tick);
 });}
 return {cancel,async play(source,swap,destination){
  cancel();const own=token,bounds=host.getBoundingClientRect();
  const local=p=>({x:p.x-bounds.left,y:p.y-bounds.top});
  const cover=p=>Math.max(...[[0,0],[bounds.width,0],[0,bounds.height],[bounds.width,bounds.height]].map(([x,y])=>Math.hypot(x-p.x,y-p.y)))+4;
  host.classList.add('iris-moving');host.inert=true;layer.hidden=false;const from=local(source);paint(from,source.r);
  if(!await move(source.r,cover(from),quiet.matches?100:720,from,own))return;
  swap();
  // Wait for the new eye's SVG layout while the screen remains completely covered.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(own!==token)return;
  const target=destination(),to=local(target);paint(to,cover(to));
  if(!await move(cover(to),target.r,quiet.matches?100:780,to,own))return;
  layer.hidden=true;host.classList.remove('iris-moving');host.inert=false;
  (host.querySelector('#settlement:not([hidden])')||host.querySelector('#board'))?.focus({preventScroll:true});
 }};
}
