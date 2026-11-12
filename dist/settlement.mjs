export function createSettlement({host,onContinue}){
 const el=document.createElement('section');el.id='settlement';el.tabIndex=-1;el.hidden=true;el.setAttribute('aria-label','通关');
 el.innerHTML=`<div class="win-wash"></div><h1 class="win-title" data-title="WIN">WIN</h1><div class="win-cast" aria-hidden="true"><img class="win-side win-left" src="./assets/settlement/wave-traced.svg" alt=""><img class="win-side win-right" src="./assets/settlement/wave-traced.svg" alt=""><img class="win-center" src="./assets/settlement/laugh-traced.svg" alt=""></div><button class="win-next" type="button">下一关</button><p class="copy-status" role="status" hidden></p>`;
 host.append(el);const button=el.querySelector('button');const title=el.querySelector('h1'),copyStatus=el.querySelector('.copy-status');let readyTimer=0,token=0,busy=false,isFinal=false;
 const quiet=matchMedia('(prefers-reduced-motion: reduce)');
 button.addEventListener('click',async()=>{
  if(busy||button.disabled)return;
  if(isFinal){
   busy=true;const own=token;button.setAttribute('aria-busy','true');
   try{await onContinue();if(own!==token)return;button.classList.add('confirmed');button.innerHTML='<span class="hire-check" aria-hidden="true">✓</span>';button.setAttribute('aria-label','Email copied');button.setAttribute('aria-disabled','true');copyStatus.textContent='Email copied to clipboard!';copyStatus.hidden=false;}
   catch{if(own===token){busy=false;button.textContent='Copy failed — try again';}}
   finally{if(own===token)button.removeAttribute('aria-busy');}return;
  }
  onContinue();
 });
 return {
  show(final=false){copyStatus.hidden=true;copyStatus.textContent='';isFinal=final;el.classList.toggle('final-settlement',final);title.textContent=final?'Thanks for playing!':'WIN';title.dataset.title=title.textContent;button.classList.remove('confirmed');button.removeAttribute('aria-label');button.removeAttribute('aria-disabled');button.removeAttribute('aria-busy');clearTimeout(readyTimer);token++;busy=false;el.hidden=false;el.classList.remove('leaving');el.classList.add('arriving');button.textContent=final?'Hire Me To Unlock More Skills':'下一关';button.disabled=true;
   readyTimer=setTimeout(()=>{el.classList.remove('arriving');button.disabled=false;el.focus({preventScroll:true});},quiet.matches?150:1200);
  },
  async leave(){if(busy)return false;busy=true;button.disabled=true;const own=++token;el.classList.remove('arriving');el.classList.add('leaving');
   await new Promise(resolve=>setTimeout(resolve,quiet.matches?80:460));return own===token;
  },
  hide(){token++;clearTimeout(readyTimer);busy=false;el.hidden=true;el.classList.remove('arriving','leaving');},
  visible:()=>!el.hidden,
 };
}
