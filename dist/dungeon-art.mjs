import {ribbon} from './elastic-geometry.mjs';
// Reuses approved dungeon-floor.svg stones/candlestick and six approved blocker paths.
const tiles=["<g xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"47\" height=\"47\" rx=\"2\" fill=\"#56636b\" /><path d=\"M2 45V2H45\" fill=\"none\" stroke=\"#77807a\" stroke-opacity=\".16\" stroke-width=\".7\" /><path d=\"M2 46H46V3\" fill=\"none\" stroke=\"#0c171e\" stroke-width=\"1\" /><path d=\"M11.4 19.8l5.1 -2 7.6 3 -2 7.6 -5.1 4.1 -7.6 -2Z\" fill=\"#101f2a\" opacity=\"0.037\" /><path d=\"M15.4 16.9l6.6 -2 9.8 3 -2 7.7 -6.6 4.1 -9.8 -2Z\" fill=\"#62717a\" opacity=\"0.075\" /><path d=\"M12.1 25.0l8.0 -2 12.0 3 -2 5.1 -8.0 2.8 -12.0 -2Z\" fill=\"#62717a\" opacity=\"0.040\" /><path d=\"M12.4 13.5l6.1 -2 9.1 3 -2 5.9 -6.1 3.2 -9.1 -2Z\" fill=\"#62717a\" opacity=\"0.065\" /></g>", "<g xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"47\" height=\"47\" rx=\"2\" fill=\"#505f69\" /><path d=\"M2 45V2H45\" fill=\"none\" stroke=\"#77807a\" stroke-opacity=\".16\" stroke-width=\".7\" /><path d=\"M2 46H46V3\" fill=\"none\" stroke=\"#0c171e\" stroke-width=\"1\" /><path d=\"M6.5 6.2l5.3 -2 8.0 3 -2 4.6 -5.3 2.5 -8.0 -2Z\" fill=\"#101f2a\" opacity=\"0.040\" /><path d=\"M17.2 10.4l5.7 -2 8.6 3 -2 6.3 -5.7 3.4 -8.6 -2Z\" fill=\"#101f2a\" opacity=\"0.062\" /><path d=\"M14.9 7.9l6.2 -2 9.3 3 -2 7.6 -6.2 4.1 -9.3 -2Z\" fill=\"#62717a\" opacity=\"0.056\" /><path d=\"M8.1 19.9l6.1 -2 9.1 3 -2 7.8 -6.1 4.2 -9.1 -2Z\" fill=\"#8c8e82\" opacity=\"0.043\" /></g>", "<g xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"47\" height=\"47\" rx=\"2\" fill=\"#53616b\" /><path d=\"M2 45V2H45\" fill=\"none\" stroke=\"#77807a\" stroke-opacity=\".16\" stroke-width=\".7\" /><path d=\"M2 46H46V3\" fill=\"none\" stroke=\"#0c171e\" stroke-width=\"1\" /><path d=\"M17.7 22.4l4.9 -2 7.3 3 -2 7.9 -4.9 4.2 -7.3 -2Z\" fill=\"#62717a\" opacity=\"0.081\" /><path d=\"M16.7 23.9l9.6 -2 14.4 3 -2 7.0 -9.6 3.8 -14.4 -2Z\" fill=\"#8c8e82\" opacity=\"0.047\" /><path d=\"M6.5 13.7l8.4 -2 12.6 3 -2 4.8 -8.4 2.6 -12.6 -2Z\" fill=\"#62717a\" opacity=\"0.038\" /><path d=\"M11.6 4.1l6.8 -2 10.2 3 -2 8.7 -6.8 4.7 -10.2 -2Z\" fill=\"#62717a\" opacity=\"0.072\" /><path d=\"M16.2 0l4 1-2 2-4-1Z\" fill=\"#889087\" opacity=\".25\" /></g>", "<g xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"47\" height=\"47\" rx=\"2\" fill=\"#4c5b65\" /><path d=\"M2 45V2H45\" fill=\"none\" stroke=\"#77807a\" stroke-opacity=\".16\" stroke-width=\".7\" /><path d=\"M2 46H46V3\" fill=\"none\" stroke=\"#0c171e\" stroke-width=\"1\" /><path d=\"M15.1 4.6l5.2 -2 7.8 3 -2 7.6 -5.2 4.1 -7.8 -2Z\" fill=\"#62717a\" opacity=\"0.090\" /><path d=\"M8.9 6.9l5.7 -2 8.6 3 -2 6.7 -5.7 3.6 -8.6 -2Z\" fill=\"#62717a\" opacity=\"0.048\" /><path d=\"M4.7 15.5l10.0 -2 15.0 3 -2 4.4 -10.0 2.4 -15.0 -2Z\" fill=\"#62717a\" opacity=\"0.059\" /><path d=\"M10.6 19.2l4.7 -2 7.1 3 -2 6.1 -4.7 3.3 -7.1 -2Z\" fill=\"#101f2a\" opacity=\"0.084\" /><path d=\"M12.1 0l4 1-2 2-4-1Z\" fill=\"#889087\" opacity=\".25\" /></g>", "<g xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"47\" height=\"47\" rx=\"2\" fill=\"#505f69\" /><path d=\"M2 45V2H45\" fill=\"none\" stroke=\"#77807a\" stroke-opacity=\".16\" stroke-width=\".7\" /><path d=\"M2 46H46V3\" fill=\"none\" stroke=\"#0c171e\" stroke-width=\"1\" /><path d=\"M14.0 11.1l6.3 -2 9.4 3 -2 4.8 -6.3 2.6 -9.4 -2Z\" fill=\"#62717a\" opacity=\"0.067\" /><path d=\"M19.6 8.6l6.4 -2 9.7 3 -2 9.0 -6.4 4.8 -9.7 -2Z\" fill=\"#62717a\" opacity=\"0.042\" /><path d=\"M4.8 14.0l10.0 -2 15.0 3 -2 6.1 -10.0 3.3 -15.0 -2Z\" fill=\"#62717a\" opacity=\"0.048\" /><path d=\"M14.7 8.9l6.7 -2 10.0 3 -2 4.5 -6.7 2.4 -10.0 -2Z\" fill=\"#62717a\" opacity=\"0.067\" /></g>", "<g xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"47\" height=\"47\" rx=\"2\" fill=\"#505f69\" /><path d=\"M2 45V2H45\" fill=\"none\" stroke=\"#77807a\" stroke-opacity=\".16\" stroke-width=\".7\" /><path d=\"M2 46H46V3\" fill=\"none\" stroke=\"#0c171e\" stroke-width=\"1\" /><path d=\"M15.5 5.0l9.9 -2 14.8 3 -2 6.6 -9.9 3.6 -14.8 -2Z\" fill=\"#101f2a\" opacity=\"0.049\" /><path d=\"M19.7 17.9l9.7 -2 14.6 3 -2 4.6 -9.7 2.5 -14.6 -2Z\" fill=\"#101f2a\" opacity=\"0.059\" /><path d=\"M15.8 16.8l6.0 -2 9.0 3 -2 7.0 -6.0 3.8 -9.0 -2Z\" fill=\"#62717a\" opacity=\"0.055\" /><path d=\"M18.7 22.3l7.3 -2 10.9 3 -2 9.0 -7.3 4.9 -10.9 -2Z\" fill=\"#101f2a\" opacity=\"0.050\" /></g>"];
const shapes=["M72.49 48.0L76.93 58.53L70.67 66.7L64.06 74.06L54.7 76.06L45.57 79.06L35.79 77.5L25.94 73.4L18.13 65.14L17.38 53.42L20.24 43.09L19.79 31.82L27.68 24.6L36.98 21.36L45.58 16.98L54.85 19.31L63.06 23.57L74.96 25.76L78.41 36.93Z", "M75.2 48.0L73.23 58.55L69.02 67.93L58.14 66.91L54.49 79.2L45.62 83.05L35.84 81.77L28.52 73.78L25.4 62.9L24.68 52.74L23.12 42.94L22.08 30.91L30.96 25.45L36.75 16.74L45.56 12.06L54.54 16.54L62.44 21.06L68.42 28.63L71.04 38.36Z", "M84.39 48.0L77.35 57.53L74.26 67.34L64.64 72.1L55.95 77.71L44.83 84.22L38.85 67.74L22.45 74.27L13.6 65.62L17.82 52.77L15.15 42.81L21.27 34.31L24.3 23.63L33.13 15.91L45.19 15.93L56.76 15.25L68.9 17.72L77.42 26.33L81.29 37.19Z", "M78.22 48.0L76.17 55.65L76.22 64.93L66.93 68.89L60.12 75.18L50.15 73.28L40.65 76.34L32.23 72.03L24.07 67.54L27.55 56.67L18.52 51.91L17.8 43.99L18.64 35.56L23.51 28.0L34.28 27.08L41.56 23.17L50.03 24.16L60.39 20.22L67.59 26.38L71.66 33.8L77.25 40.06Z", "M72.37 48.0L72.33 56.45L66.68 62.7L62.65 70.69L53.83 71.29L45.75 75.51L36.95 73.49L31.67 65.94L25.53 60.3L19.02 52.89L19.62 43.21L24.32 35.04L32.55 31.03L37.65 24.14L45.84 21.63L54.1 23.63L63.72 23.66L71.4 29.58L76.52 38.1Z", "M81.27 48.0L82.13 57.21L73.24 63.43L69.37 73.7L55.86 72.4L45.39 72.74L34.24 72.65L24.49 68.06L20.81 59.56L11.32 52.81L13.4 43.46L18.61 35.5L24.76 28.17L34.97 24.66L45.05 20.03L53.93 29.59L65.32 27.18L77.99 29.66L79.01 39.63Z"];
export const dungeonDefs=`<radialGradient xmlns="http://www.w3.org/2000/svg" id="light" cx="50%" cy="12%" r="85%"><stop stop-color="#fcb84c" stop-opacity=".5" /><stop offset=".32" stop-color="#c18435" stop-opacity=".15" /><stop offset="1" stop-color="#111c26" stop-opacity="0" /></radialGradient>
<linearGradient xmlns="http://www.w3.org/2000/svg" id="metal"><stop stop-color="#302c24" /><stop offset=".35" stop-color="#8e7950" /><stop offset=".52" stop-color="#b7a06b" /><stop offset=".68" stop-color="#66583b" /><stop offset="1" stop-color="#242820" /></linearGradient>
<linearGradient xmlns="http://www.w3.org/2000/svg" id="wax"><stop stop-color="#9a7541" /><stop offset=".45" stop-color="#e2bc76" /><stop offset="1" stop-color="#b58c4c" /></linearGradient>
<radialGradient xmlns="http://www.w3.org/2000/svg" id="flameGlow"><stop stop-color="#ffcf70" stop-opacity=".4" /><stop offset="1" stop-color="#ffa52b" stop-opacity="0" /></radialGradient>
<linearGradient xmlns="http://www.w3.org/2000/svg" id="vignette" x2="0" y2="1"><stop stop-color="#02060a" stop-opacity="0" /><stop offset="1" stop-color="#02060a" stop-opacity=".35" /></linearGradient>
<filter id="block-glow" x="-70%" y="-70%" width="240%" height="240%"><feGaussianBlur stdDeviation="5"/></filter>${shapes.map((d,i)=>`<path id="block-${i}" d="${d}"/>`).join('')}`;
export const candleMarkup=`<g transform="scale(.54) translate(-210 -174)"><ellipse cx="210" cy="174" rx="27" ry="11" fill="#050d12" opacity=".7"/>
<path d="M186 172Q210 155 234 172L230 180Q210 188 190 180Z" fill="url(#metal)" stroke="#242c29" stroke-width="1.5"/>
<ellipse cx="210" cy="171" rx="24" ry="8" fill="#6a6047"/><ellipse cx="210" cy="170" rx="17" ry="5" fill="#3d4034"/>
<path d="M197 169L205 154V112H215V154L223 169Q210 177 197 169Z" fill="url(#metal)"/>
<ellipse cx="210" cy="132" rx="8" ry="4" fill="#8b7950"/><path d="M205 133V111H215V133" fill="url(#metal)"/>
<path d="M188 102Q210 112 232 102L226 113Q210 120 194 113Z" fill="url(#metal)"/>
<ellipse cx="210" cy="102" rx="22" ry="6" fill="#a18a5b"/><ellipse cx="210" cy="101" rx="17" ry="4" fill="#66583c"/>
<path d="M203 101V75Q210 71 217 75V101Q210 105 203 101Z" fill="url(#wax)"/><ellipse cx="210" cy="75" rx="7" ry="3" fill="#f2d49a"/>
<path d="M204 78V87Q206 91 207 86V79M215 78V94" fill="none" stroke="#e6c78a" stroke-width="2" stroke-linecap="round"/>
<circle cx="210" cy="64" r="53" fill="url(#flameGlow)"/>
<path d="M210 75C199 67 208 59 212 47C209 59 224 67 210 75Z" fill="#ffb632"/><path d="M210 73C205 68 210 64 211 59Q218 69 210 73Z" fill="#fff3c4"/>
</g>`;
export function dungeonLayout(level){
 const points=level.active.map(id=>id.split(',').map(Number));
 const minX=Math.min(...points.map(p=>p[0]))-1,minY=Math.min(...points.map(p=>p[1]))-1;
 const cols=Math.max(4,Math.max(...points.map(p=>p[0]))-minX+2),rows=Math.max(4,Math.max(...points.map(p=>p[1]))-minY+2);
 const step=Math.min(70,352/cols,420/rows),left=196.5-cols*step/2,top=395-rows*step/2;
 const xy=id=>{const [x,y]=id.split(',').map(Number);return {x:left+(x-minX+.5)*step,y:top+(y-minY+.5)*step}};
 const occupied=new Set(level.active),perimeter=[];
 for(let y=minY;y<minY+rows;y++)for(let x=minX;x<minX+cols;x++)if((x===minX||y===minY||x===minX+cols-1||y===minY+rows-1)&&!occupied.has(`${x},${y}`))perimeter.push({x,y});
 const lampPoints=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]].map(([dx,dy])=>{
 const tx=minX+(cols-1)*(dx+1)/2,ty=minY+(rows-1)*(dy+1)/2;
 const closest=perimeter.reduce((a,b)=>Math.hypot(b.x-tx,b.y-ty)<Math.hypot(a.x-tx,a.y-ty)?b:a);
 return xy(`${closest.x},${closest.y}`);
 });
 return {step,left,top,tile:step-7,xy,lampPoints,minX,minY,cols,rows};
}
export function dungeonFloor(level,layout){
 const {step,left,top,tile,minX,minY,cols,rows}=layout,w=cols*step,h=rows*step,active=new Set(level.active);
 let html=`<rect width="393" height="790" fill="#0a1016"/><rect x="${left-10}" y="${top-10}" width="${w+20}" height="${h+20}" rx="3" fill="#424c50"/><rect x="${left-3}" y="${top-3}" width="${w+6}" height="${h+6}" fill="#303b44"/>`;
 for(let y=minY;y<minY+rows;y++)for(let x=minX;x<minX+cols;x++){
 const id=`${x},${y}`,p=layout.xy(id),lit=active.has(id);
 html+=`<g data-tile="${id}" data-route="${lit}" transform="translate(${p.x-tile/2} ${p.y-tile/2}) scale(${tile/47})" opacity="${lit?1:.62}">${tiles[((x+y*3)%tiles.length+tiles.length)%tiles.length]}</g>`;
 }
 return html;
}
export function blockerMarkup(a,b,step,index,progress,time,quiet){
 const size=(step-7)/63,phase=quiet?0:time*.85+index*1.39,x=quiet?0:Math.sin(phase)*2.4,y=quiet?0:Math.sin(phase*.73+1.7)*1.8;
 return `<g transform="translate(${(a.x+b.x)/2} ${(a.y+b.y)/2}) scale(${size*(.78+.22*progress)}) translate(-48 -48)" opacity="${progress}"><use href="#block-${index%6}" fill="#542879" stroke="#8436da" stroke-width="${8+Math.sin(phase*1.17)*2}" opacity="${.7+Math.sin(phase*.91)*.18}" filter="url(#block-glow)" transform="translate(${x} ${y})"/><use href="#block-${index%6}" fill="#06060b" stroke="#08070e" stroke-width="4" stroke-linejoin="round"/><use href="#block-${index%6}" fill="none" stroke="#a864ec" stroke-width="1.1" opacity=".24"/></g>`;
}

// One silhouette/glow for the whole field: overlapping blockers have no inner rims.
export function blockerFieldMarkup(edges,xy,step,time,quiet){
 if(!edges.length)return '';
 const centers=edges.map(([a,b])=>{a=xy(a);b=xy(b);return{x:(a.x+b.x)/2,y:(a.y+b.y)/2}});
 const size=(step-7)/63;
 let body=centers.map((p,i)=>`<use href="#block-${i%6}" transform="translate(${p.x} ${p.y}) scale(${size}) translate(-48 -48)"/>`).join('');
 for(const points of blockerJoins(edges,xy,step))for(let i=1;i<points.length;i++)body+=`<path d="${ribbon(points[i-1],points[i],step*.32)}" fill="currentColor"/>`;
 const phase=quiet?0:time*.85,dx=quiet?0:Math.sin(phase)*1.6,dy=quiet?0:Math.sin(phase*.73)*1.2;
 return `<defs><g id="missing-field-body">${body}</g></defs><g data-missing-count="${edges.length}"><use href="#missing-field-body" color="#542879" fill="#542879" stroke="#8436da" stroke-width="5" opacity=".7" filter="url(#block-glow)" transform="translate(${dx} ${dy})"/><use href="#missing-field-body" color="#000000" fill="#000000" opacity=".9"/></g>`;
}

// Connect blocker centers through empty cell corners, never across an eye.
export function blockerJoins(edges,xy,step){
 const centers=edges.map(([a,b])=>{a=xy(a);b=xy(b);return{x:(a.x+b.x)/2,y:(a.y+b.y)/2}}),joins=[];
 const near=(a,b)=>Math.abs(a-b)<.001;
 for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++){
  const a=centers[i],b=centers[j],dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
  const shared=edges[i].find(id=>edges[j].includes(id));
  if(shared&&near(dx,step/2)&&near(dy,step/2)){
   const eye=xy(shared);joins.push([a,{x:a.x+b.x-eye.x,y:a.y+b.y-eye.y},b]);
  }else if(!shared&&((near(dx,0)&&near(dy,step))||(near(dy,0)&&near(dx,step)))){
   const u=xy(edges[i][0]),v=xy(edges[i][1]);
   // Parallel blockers join along their boundary, not through the intervening eye.
   if((near(dx,0)&&near(u.y,v.y))||(near(dy,0)&&near(u.x,v.x)))joins.push([a,b]);
  }
 }
 return joins;
}
