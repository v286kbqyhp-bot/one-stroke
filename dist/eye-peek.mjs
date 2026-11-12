const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
// Holds exclude the short transitions: left 1s, right 1.5s, left 2s.
export function eyePeek(elapsed){
 if(elapsed<0)return {open:0,gaze:-1};
 const t=elapsed%9;
 const open=t<.45?ease(t/.45):t<5.65?1:t<6.1?1-ease((t-5.65)/.45):0;
 const gaze=t<1.45?-1:t<1.8?-1+2*ease((t-1.45)/.35):t<3.3?1:t<3.65?1-2*ease((t-3.3)/.35):-1;
 return {open,gaze};
}
