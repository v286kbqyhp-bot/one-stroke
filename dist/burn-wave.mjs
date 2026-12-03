import {ribbon} from './elastic-geometry.mjs';
export function burnPlan(edges,start,xy){
 const graph=new Map();
 for(const [a,b] of edges){const p=xy(a),q=xy(b),length=Math.hypot(q.x-p.x,q.y-p.y);for(const [u,v] of [[a,b],[b,a]]){if(!graph.has(u))graph.set(u,[]);graph.get(u).push({node:v,length});}}
 const distance=new Map(),origin=xy(start);
 const flood=(root,initial)=>{distance.set(root,initial);const queue=[root];while(queue.length){queue.sort((a,b)=>distance.get(a)-distance.get(b));const a=queue.shift();for(const {node,length} of graph.get(a)||[]){const d=distance.get(a)+length;if(d<(distance.get(node)??Infinity)){distance.set(node,d);queue.push(node);}}}};
 if(graph.has(start))flood(start,0);
 // Disconnected projected strands ignite after the wave reaches their projected root.
 for(const node of graph.keys())if(!distance.has(node)){const rest=[...graph.keys()].filter(n=>!distance.has(n));rest.sort((a,b)=>Math.hypot(xy(a).x-origin.x,xy(a).y-origin.y)-Math.hypot(xy(b).x-origin.x,xy(b).y-origin.y));const root=rest[0],p=xy(root);flood(root,Math.hypot(p.x-origin.x,p.y-origin.y));}
 const segments=edges.map(([a,b])=>{const p=xy(a),q=xy(b),length=Math.hypot(q.x-p.x,q.y-p.y);return{from:a,to:b,a:p,b:q,length,da:distance.get(a),db:distance.get(b)}});
 const total=Math.max(1,...segments.map(e=>(e.da+e.db+e.length)/2));
 return {segments,total};
}
export function burnMarkup(plan,progress,width,quiet=false){
 const wave=Math.max(0,Math.min(1,progress))*plan.total;let html='';
 plan.segments.forEach((e,i)=>{
 const qa=quiet?1:Math.max(0,Math.min(1,(wave-e.da)/e.length)),qb=quiet?1:Math.max(0,Math.min(1,(wave-e.db)/e.length));
 if(!qa&&!qb)return;
 const p=t=>({x:e.a.x+(e.b.x-e.a.x)*t,y:e.a.y+(e.b.y-e.a.y)*t}),a=p(qa),b=p(1-qb);
 if(!quiet&&qa+qb<1)for(const [q,at] of [[qa,a],[qb,b]])if(q>0&&q<1)html+=`<g data-burn-front="${i}"><circle cx="${at.x}" cy="${at.y}" r="${width*.65}" fill="#ffa52b" opacity=".35" filter="url(#umbra)"/><circle cx="${at.x}" cy="${at.y}" r="${width*.27}" fill="#ffcf70"/><circle cx="${at.x}" cy="${at.y}" r="${width*.12}" fill="#fff3d4"/></g>`;
 });return html;
}

// Remaining source interval, shared with its physical projection.
export function unburnedRange(plan,from,to,progress){
 const e=plan.segments.find(e=>(e.from===from&&e.to===to)||(e.from===to&&e.to===from));
 if(!e)return [0,1];
 const wave=Math.max(0,Math.min(1,progress))*plan.total;
 const a=Math.max(0,Math.min(1,(wave-e.da)/e.length));
 const b=1-Math.max(0,Math.min(1,(wave-e.db)/e.length));
 return e.from===from?[a,b]:[1-b,1-a];
}

export function burnClip(plan,from,to,progress,xy,markup,id,quiet=false){
 if(quiet)return `<g opacity="${Math.max(0,1-progress)}">${markup}</g>`;
 const [lo,hi]=unburnedRange(plan,from,to,progress);
 if(hi<=lo)return '';
 const a=xy(from),b=xy(to),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),nx=-dy/len*100,ny=dx/len*100;
 const p=t=>({x:a.x+dx*t,y:a.y+dy*t}),s=p(lo),e=p(hi);
 return `<clipPath id="${id}"><path d="M${s.x+nx} ${s.y+ny}L${e.x+nx} ${e.y+ny}L${e.x-nx} ${e.y-ny}L${s.x-nx} ${s.y-ny}Z"/></clipPath><g clip-path="url(#${id})">${markup}</g>`;
}
