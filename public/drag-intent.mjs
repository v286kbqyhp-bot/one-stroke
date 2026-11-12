// Constrain the live stroke to one cardinal rail before committing a node.
export function dragIntent({from,pointer,step,radius,current,reasonFor}){
 const dx=pointer.x-from.x,dy=pointer.y-from.y,distance=Math.hypot(dx,dy);
 if(distance<radius*.55)return {point:from,next:null,reason:''};
 const horizontal=Math.abs(dx)>=Math.abs(dy),sign=Math.sign(horizontal?dx:dy);
 const axis={x:horizontal?sign:0,y:horizontal?0:sign};
 const [x,y]=current.split(',').map(Number),next=`${x+axis.x},${y+axis.y}`;
 const along=horizontal?Math.abs(dx):Math.abs(dy),across=horizontal?Math.abs(dy):Math.abs(dx);
 const reason=across>Math.max(radius*.75,along*.32)?'只能沿现有短线拖动。':reasonFor(next);
 const reach=reason?Math.min(along,radius+Math.min(12,step*.16)):Math.min(step,along);
 return {point:{x:from.x+axis.x*reach,y:from.y+axis.y*reach},next,reason,along};
}
