// One material profile for hand strokes, shadow links, and projected strokes.
// Restore the original connected ribbon's cubic controls (.32/.68).
export function ribbonAlong(t){const u=1-t;return 3*u*u*t*.32+3*u*t*t*.68+t*t*t;}
export function ribbonWidth(t,width,length=100){
 const u=1-t,mid=Math.max(2.3,8-length*.045);
 return (u*u*u+t*t*t)*width+3*u*t*mid;
}
export function liveRibbonWidth(t,width){
 const tip=Math.min(2.4,width*.14);
 return tip+(width-tip)*(1-t)*(1-t);
}
function part(a,b,width,reach=1,profile=ribbonWidth,blend=profile===ribbonWidth?1:0){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
 if(len<.01||reach<=0)return '';
 const ux=dx/len,uy=dy/len,nx=-uy,ny=ux;
 const along=t=>t+(ribbonAlong(t)-t)*blend;
 const at=(t,side)=>({x:a.x+dx*along(t)+nx*profile(t,width,len)*side,y:a.y+dy*along(t)+ny*profile(t,width,len)*side});
 const p=q=>`${q.x.toFixed(3)},${q.y.toFixed(3)}`;
 // Keep the same original cubic contour throughout growth and merging.
 const count=Math.max(8,Math.ceil(len*reach/2)),upper=[],lower=[];
 for(let i=0;i<=count;i++){const t=reach*i/count;upper.push(at(t,1));lower.push(at(t,-1));}
 const tip={x:a.x+dx*along(reach),y:a.y+dy*along(reach)},r=profile(reach,width,len),cap={x:tip.x+ux*r,y:tip.y+uy*r};
 // Two cubic quarter circles give a rounded leading edge with tangent continuity.
 const k=.55228475,U=upper.at(-1),L=lower.at(-1);
 return `M${p(upper[0])}L${upper.slice(1).map(p).join('L')}C${p({x:U.x+ux*k*r,y:U.y+uy*k*r})} ${p({x:cap.x+nx*k*r,y:cap.y+ny*k*r})} ${p(cap)}C${p({x:cap.x-nx*k*r,y:cap.y-ny*k*r})} ${p({x:L.x+ux*k*r,y:L.y+uy*k*r})} ${p(L)}L${lower.slice(0,-1).reverse().map(p).join('L')}Z`;
}
export function liveRibbon(a,b,width=16){return part(a,b,width,1,liveRibbonWidth);}
export function ribbon(a,b,width=16){return part(a,b,width);}
export function mergingRibbon(a,b,width,progress){
 const t=Math.max(0,Math.min(1,progress)),q=t*t*(3-2*t);
 // The fronts slightly overlap as their round tips meet. At full growth both
 // caps are inside the opposite half: the union is the unchanged full profile.
 return part(a,b,width,q*.5)+' '+part(b,a,width,q*.5);
}

// Continuously seat a tapered moving tip into the existing connected profile.
export function seatingRibbon(a,b,width,blend=0){
 const q=Math.max(0,Math.min(1,blend));
 if(q===1)return ribbon(a,b,width);
 const profile=(t,w,len)=>liveRibbonWidth(t,w)+(ribbonWidth(t,w,len)-liveRibbonWidth(t,w))*q;
 return part(a,b,width,1,profile,q);
}
