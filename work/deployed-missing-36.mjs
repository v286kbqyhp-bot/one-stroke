// Static art for absent orthogonal links. This never participates in coverage.
export function missingEyeEdges(level){
 const active=new Set(level.active),key=(a,b)=>[a,b].sort().join('|');
 const connected=new Set(level.edges.map(([a,b])=>key(a,b))),missing=[];
 for(const a of active){const [x,y]=a.split(',').map(Number);
  for(const b of [`${x+1},${y}`,`${x},${y+1}`])
   if(active.has(b)&&!connected.has(key(a,b)))missing.push([a,b]);
 }
 return missing;
}
