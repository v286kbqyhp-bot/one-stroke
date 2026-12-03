// CRT compositing pass. Noise/interlace math adapted from PixiJS CRTFilter (MIT).
// See assets/licenses/pixi-filters.txt and work/ui-candidates/crt-reference.frag.
// This is a transparent optical overlay over the live SVG/HTML, not a screen capture.
export function mountCRT(host){
 const canvas=document.createElement('canvas');canvas.className='crt-screen';canvas.setAttribute('aria-hidden','true');host.append(canvas);
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,depth:false,powerPreference:'low-power'});
 if(!gl){canvas.remove();return {setEnabled(){},destroy(){},supported:false};}
 const vert=`attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
 const frag=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;uniform vec2 resolution;uniform float time;
 float rand(vec2 co){return fract(sin(mod(dot(mod(co,64.),vec2(12.9898,78.233)),6.2831853))*4093.);}
 void main(){
 vec2 pixel=uv*resolution;
 float grain=rand(floor(pixel/1.5)+mod(floor(time*12.),64.));
 float scan=.5+.5*cos(pixel.y*2.0943951);
 vec2 edge=abs(uv-.5)*2.;
 float vignette=pow(max(edge.x,edge.y),4.);
 float band=.5+.5*sin(uv.y*8.-time*.32);
 float alpha=.018+scan*.047+grain*.022+vignette*.065+band*.006;
 gl_FragColor=vec4(vec3(.19,.13,.035)*alpha,alpha);
 }`;
 let program,buffer,frame=0,last=0,enabled=true,lost=false;
 const shaders=[];
 function init(){
  const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));shaders.push(shader);return shader;};
  program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vert));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const p=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
 }
 try{init();}catch(error){console.warn('CRT unavailable:',error);canvas.remove();return {setEnabled(){},destroy(){},supported:false};}
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const uResolution=gl.getUniformLocation(program,'resolution'),uTime=gl.getUniformLocation(program,'time');
 function draw(now=0){
  if(!enabled||lost||document.hidden)return;
  const r=host.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,1.5),w=Math.max(1,Math.round(r.width*ratio)),h=Math.max(1,Math.round(r.height*ratio));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
  gl.uniform2f(uResolution,r.width,r.height);gl.uniform1f(uTime,reduce.matches?0:now/1000);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 }
 function tick(now){frame=0;if(!enabled||lost||document.hidden||reduce.matches)return;if(now-last>=1000/30){draw(now);last=now;}frame=requestAnimationFrame(tick);}
 function resume(){cancelAnimationFrame(frame);draw(performance.now());if(enabled&&!document.hidden&&!reduce.matches&&!lost)frame=requestAnimationFrame(tick);}
 const observer=new ResizeObserver(resume);observer.observe(host);document.addEventListener('visibilitychange',resume);reduce.addEventListener('change',resume);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;canvas.hidden=true;cancelAnimationFrame(frame);});
 // Optional effect safely stays off after context loss; gameplay is independent.
 resume();
 return {supported:true,setEnabled(value){enabled=value;canvas.hidden=!enabled||lost;resume();},destroy(){cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',resume);reduce.removeEventListener('change',resume);gl.deleteBuffer(buffer);gl.deleteProgram(program);shaders.forEach(s=>gl.deleteShader(s));canvas.remove();}};
}
