import {advance,coverage} from './editor/engine.mjs';

// Unknown is never reported as a wrong route. Backtracking is handled by the player.
export function createRouteJudge(level,{maxStates=12000,timeLimit=12}={}){
 const cache=new Map(),neighbors=new Map();
 for(const [a,b] of level.edges){
  if(!neighbors.has(a))neighbors.set(a,[]);if(!neighbors.has(b))neighbors.set(b,[]);
  neighbors.get(a).push(b);neighbors.get(b).push(a);
 }
 return run=>{
  let states=0;const deadline=performance.now()+timeLimit;
  function visit(state){
   const key=state.path.join('|');
   if(cache.has(key))return cache.get(key);
   if(++states>maxStates||performance.now()>deadline)return null;
   if(coverage(level,state).won){cache.set(key,true);return true;}
   let unknown=false;
   for(const next of neighbors.get(state.path.at(-1))||[]){
    const step=advance(level,state,next);if(!step.ok)continue;
    const result=visit(step.state);
    if(result===true){cache.set(key,true);return true;}
    if(result===null)unknown=true;
   }
   if(unknown)return null;
   cache.set(key,false);return false;
  }
  return visit(run);
 };
}
