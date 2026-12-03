import {ribbonWidth,liveRibbonWidth,ribbonAlong} from '../elastic-geometry.mjs';
// Parallel light projected onto z=0: (x,y,z) -> (x+sx*z/H,y+sy*z/H).
// The caller translates the group by (sx,sy), keeping centers at rule positions.
// H is the shared elevation of the eye centers and elastic connections.
export const HEIGHT=96;
export function shadowBall(p,r,sx,sy){
  const stretch=Math.hypot(1,Math.hypot(sx,sy)/HEIGHT);
  const angle=Math.atan2(sy,sx)*180/Math.PI;
  return `<ellipse cx="${p.x}" cy="${p.y}" rx="${r*stretch}" ry="${r}" transform="rotate(${angle} ${p.x} ${p.y})"/>`;
}
// Height zero is a small contact ellipse; height one matches rule projection.
export function risingEyeShadow(p,r,sx,sy,height){
 const h=Math.max(0,Math.min(1.08,height));
 const distance=Math.hypot(sx,sy),vx=distance?sx/distance:0,vy=distance?sy/distance:1;
 const stretch=1+.35*(Math.hypot(1,distance/HEIGHT)-1);
 const progress=Math.min(1,h),raised=progress*progress*(3-2*progress),ground=1-raised;
 const contact=1-progress;
 const x=p.x+sx*(h-1)+vx*r*.98*contact,y=p.y+sy*(h-1)+vy*r*.98*contact;
 // Morph the ellipse's axes as a matrix, not by spinning a flat contact
 // decal through the light angle. The same contour samples persist throughout.
 const length=Math.hypot(sx,sy),ux=length?sx/length:1,uy=length?sy/length:0,points=[];
 for(let i=0;i<64;i++){
  const a=i*Math.PI/32,c=Math.cos(a),s=Math.sin(a),dot=ux*c+uy*s;
  const tx=.76*(c+(stretch-1)*ux*dot),ty=.76*(s+(stretch-1)*uy*dot);
  // Contact ellipse is broad across the light direction and shallow along it.
  const gx=.5*c+(.32-.5)*ux*dot,gy=.5*s+(.32-.5)*uy*dot;
  points.push(`${(x+r*(ground*gx+raised*tx)).toFixed(3)},${(y+r*(ground*gy+raised*ty)).toFixed(3)}`);
 }
 return `<path data-eye-shadow="true" d="M${points.join('L')}Z"/>`;
}
export function shadowRibbon(a,b,sx,sy,width=16,tapered=false,blend=0,heightA=1,heightB=1,start=0,end=1){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
  if(len<1||end<=start)return '';
  const nx=-dy/len,ny=dx/len;
  // Project the tube cross-section onto the plane. Its silhouette support in
  // the ribbon-normal direction includes both width and vertical relief.
  // Join both sampled boundaries as ONE filled path to avoid seams/overdraw.
  const count=Math.max(16,Math.ceil(len/3)),upper=[],lower=[];
  for(let i=0;i<=count;i++){
    const at=start+(end-start)*i/count;
    let lo=0,hi=1;for(let k=0;k<20;k++){const m=(lo+hi)/2,v=tapered?m+(ribbonAlong(m)-m)*blend:ribbonAlong(m);if(v<at)lo=m;else hi=m;}
    const t=start===0&&end===1?i/count:(lo+hi)/2;
    const along=tapered?t+(ribbonAlong(t)-t)*blend:ribbonAlong(t);
    const w=tapered?liveRibbonWidth(t,width)+(ribbonWidth(t,width,len)-liveRibbonWidth(t,width))*blend:ribbonWidth(t,width,len);
    const h=heightA+(heightB-heightA)*along;
    const x=a.x+dx*along+sx*(h-1),y=a.y+dy*along+sy*(h-1);
    const qx=sx/HEIGHT*w*.55*h,qy=sy/HEIGHT*w*.55*h;
    const dot=nx*qx+ny*qy,denom=Math.hypot(w,dot);
    const ox=(nx*w*w+qx*dot)/denom,oy=(ny*w*w+qy*dot)/denom;
    upper.push(`${x+ox},${y+oy}`);lower.push(`${x-ox},${y-oy}`);
  }
  return `<path d="M${upper.join('L')}L${lower.reverse().join('L')}Z"/>`;
}
