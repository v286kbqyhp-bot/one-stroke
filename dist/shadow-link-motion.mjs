import {ribbon,liveRibbon,ribbonAlong,ribbonWidth} from './elastic-geometry.mjs';
const clamp=v=>Math.max(0,Math.min(1,v));
const ease=v=>{v=clamp(v);return v*v*(3-2*v);};
export function updateShadowLink(state,wanted,dt,reduced=false){
 state??={progress:0,releasing:false,release:0};
 if(reduced)return {progress:wanted?1:0,releasing:false,release:0};
 if(wanted){
  if(state.releasing){state.progress*=1-ease((state.release-.36)/.28);state.releasing=false;state.release=0;}
  state.progress=Math.min(1,state.progress+dt/1.2);
 }else if(state.progress>0){
  state.releasing=true;state.release+=dt;
  if(state.release>=.64){state.progress=0;state.releasing=false;state.release=0;}
 }
 return state;
}
function strands(a,b,width,reach,age,opacity=1){
 if(reach<=0||opacity<=0)return '';
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
 let paths='';
 const root=Math.min(.32,width/.67*.85/len);
 const tuft=Math.min(10,len*.12)/len;
 const stemReach=Math.max(0,reach-tuft);
 for(let side=0;side<2;side++){
  const from=side?b:a,sign=side?-1:1;
  const tip={x:from.x+dx*sign*stemReach,y:from.y+dy*sign*stemReach};
  if(stemReach>0)paths+=`<path d="${liveRibbon(from,tip,width)}" fill="#202820" opacity="${opacity}"/>`;
 }
 for(let side=0;side<2;side++)for(let j=0;j<4;j++){
  const count=28,points=[],r=clamp(reach-j*.012);
  for(let k=0;k<=count;k++){
   const t=k/count,base=Math.max(root,stemReach-.015),u=base+(r-base)*t,along=side?1-u:u;
   const spread=(j-1.5)*width*.17*Math.sin(Math.PI*t);
   // A travelling arch lifts each filament, settles it, then advances the tip.
   const lift=Math.sin(Math.PI*t)*Math.sin(t*Math.PI*3-age*6+j*.9)*width*.2;
   points.push(`${(a.x+dx*along+nx*spread).toFixed(2)},${(a.y+dy*along+ny*spread-lift).toFixed(2)}`);
  }
  paths+=`<path d="M${points.join('L')}" fill="none" stroke="#202820" stroke-width="${1.25+j*.22}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`;
 }
 return paths;
}
function neck(a,b,width,t){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len,upper=[],lower=[];
 for(let i=0;i<=40;i++){
  const u=i/40,w=ribbonWidth(u,width,len)*(1-.97*ease(t)*Math.pow(Math.sin(Math.PI*u),.6));
  const x=a.x+dx*ribbonAlong(u),y=a.y+dy*ribbonAlong(u);
  upper.push(`${(x+nx*w).toFixed(2)},${(y+ny*w).toFixed(2)}`);lower.push(`${(x-nx*w).toFixed(2)},${(y-ny*w).toFixed(2)}`);
 }
 return `M${upper.join('L')}L${lower.reverse().join('L')}Z`;
}
export function shadowLinkMarkup(a,b,width,state){
 if(!state||state.progress<=0)return '';
 const p=state.progress,age=p*1.2,contact=clamp(p/.8),fuse=ease((p-.8)/.2);
 if(state.releasing){
  const t=state.release;
  if(t<.36&&fuse>0)return `<path d="${neck(a,b,width*(.08+.92*fuse),t/.36)}" fill="#202820"/>`;
  const recoil=1-ease((t-.36)/.28);
  return strands(a,b,width,contact*.52*recoil,age+t,recoil);
 }
 if(p>=1)return `<path d="${ribbon(a,b,width)}" fill="#202820"/>`;
 const body=fuse?`<path d="${ribbon(a,b,width*(.08+.92*fuse))}" fill="#202820" opacity="${ease(fuse*3)}"/>`:'';
 const root=Math.min(.32,width/.67*.85/Math.hypot(b.x-a.x,b.y-a.y));
 return body+strands(a,b,width,root+ease(contact)*(.54-root),age,1-fuse);
}
