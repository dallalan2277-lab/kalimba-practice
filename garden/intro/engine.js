/* Kalimba Garden / public intro only. Every surface shares one pitch geometry.
   Blender geometry is merged once on CPU: 1 draw, one UV atlas; no RAF at rest. */
import modelURL from './kalimba.glb';
import stillURL from './assets/kalimba-front.webp';
export const NOTE_ORDER = Object.freeze([16,14,12,10,8,6,4,2,1,3,5,7,9,11,13,15,17]);
const MIDI = [60,62,64,65,67,69,71,72,74,76,77,79,81,83,84,86,88];
const COLORS = ['#89f4dc','#8fbfff','#ffd478','#c69dff','#ff95b7','#8fe7fb','#ffd6ae'];
const NAMES = ['도','레','미','파','솔','라','시'];
const PITCH=.00695, SLOW='kalimbaGardenSlow_v1', PERF='kalimbaGardenPerf_v1', STILL='kalimbaGardenFlat_v1';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), hz=n=>440*2**((MIDI[n-1]-69)/12);
const help=n=>NAMES[(n-1)%7]+' '+(1+(n-1)%7)+'번'+(n>14?' · 두 옥타브 위':n>7?' · 한 옥타브 위':'');
function stored(store,k){try{return window[store].getItem(k)}catch{return null}}
function save(store,k,v){try{window[store].setItem(k,v)}catch{}}
function quat(v,r){if(!r)return v;const [x,y,z]=v,[a,b,c,w]=r;const i=2*(b*z-c*y),j=2*(c*x-a*z),k=2*(a*y-b*x);return [x+w*i+b*k-c*j,y+w*j+c*i-a*k,z+w*k+a*j-b*i]}
const shaderV=`
attribute vec3 p,n,c;attribute vec2 uv;attribute float mat,tine;
uniform vec2 factor,offset;uniform vec4 basis;uniform float now;uniform float pulse[18];
varying vec3 N,C,P;varying vec2 T;varying float M;
void main(){
 vec3 point=p,norm=n; if(tine>.5){float a=(now-pulse[int(tine)]); if(a>=0.&&a<.65){float bend=sin(a*93.)*exp(-a*8.)*.036; float dy=p.y-.0376;point.z+=dy*bend;norm.y-=bend*norm.z;}}
 float X=point.x*basis.x+point.z*basis.y, Z=-point.x*basis.y+point.z*basis.x;
 float Y=point.y*basis.z+Z*basis.w; Z=-point.y*basis.w+Z*basis.z;
 gl_Position=vec4(X*factor.x+offset.x,Y*factor.y+offset.y,-Z*4.,1.);
 N=norm; P=point; C=c;T=uv;M=mat;
}`;
const shaderF=`
precision mediump float; varying vec3 N,C,P;varying vec2 T;varying float M;uniform sampler2D wood;
void main(){
 vec3 n=normalize(N),l=normalize(vec3(-.45,.7,1.)),v=normalize(vec3(-.12,.16,1.));
 float incidence=max(dot(n,l),0.),gloss=max(dot(n,normalize(l+v)),0.);
 vec3 color=pow(max(C,vec3(.001)),vec3(.4545));
 if(M>2.5&&M<3.5){color=texture2D(wood,T).rgb*(.68+.42*incidence)+vec3(.065,.046,.024)*pow(gloss,28.);}
 else if(M>3.5){float rim=smoothstep(.012,.0185,length(P.xy-vec2(0.,-.039))); color=mix(vec3(.023,.013,.020),vec3(.19,.083,.046),(.18+.55*rim)*incidence);}
 else if(M>.5){
   vec3 r=reflect(-v,n);
   float panel=.30+.28*incidence+.28*smoothstep(-.4,.58,r.y)+.22*pow(gloss,24.);
   float softbox=exp(-14.*abs(r.x+.19+.7*r.y+P.x*.9))* .30;
   float band=.085*sin((P.y*67.+P.x*9.)+r.y*1.8);
   color=color*(panel+softbox+band)+vec3(.049,.061,.09)*(1.-incidence)+vec3(.095,.043,.015)*max(-r.y,0.);
 }else color=color*(.52+.48*incidence);
 gl_FragColor=vec4(clamp(color,0.,1.),1.);
}`;
async function makeGPU(canvas,signal){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power',depth:true});
 if(!gl)throw new Error('webgl unavailable');
 const buffers=[],shaders=[]; let prog,tex,bitmap,disposed=false;
 function destroy(){if(disposed)return;disposed=true;bitmap?.close?.();buffers.forEach(b=>gl.deleteBuffer(b));if(tex)gl.deleteTexture(tex);if(prog)gl.deleteProgram(prog);shaders.forEach(s=>gl.deleteShader(s));}
 try{
 const sh=(kind,src)=>{const s=gl.createShader(kind);shaders.push(s);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s};
 prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,shaderV));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,shaderF));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error('GL program');gl.useProgram(prog);
 const response=await fetch(modelURL,{signal});if(!response.ok)throw new Error('model HTTP '+response.status);
 const raw=await response.arrayBuffer();if(signal.aborted)throw new Error('aborted');
 const view=new DataView(raw),le=i=>view.getUint32(i,true);
 if(le(0)!==0x46546c67||le(4)!==2)throw new Error('invalid GLB header');
 const end=20+le(12),bin=end+8,j=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,end-20)));
 const read=(id)=>{const a=j.accessors[id],bv=j.bufferViews[a.bufferView],component=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array})[a.componentType],size=({SCALAR:1,VEC2:2,VEC3:3,VEC4:4})[a.type];
   if(!component||!size||bv.byteStride)throw new Error('unsupported accessor');
   return new component(raw,bin+(bv.byteOffset||0)+(a.byteOffset||0),a.count*size)};
 const pack=[],ind=[];
 for(const node of j.nodes){if(node.mesh==null)continue;const no=Number((/^Tine_(\d+)$/.exec(node.name)||[])[1])||0;
 for(const pr of j.meshes[node.mesh].primitives){const a=pr.attributes,ps=read(a.POSITION),ns=read(a.NORMAL),uv=a.TEXCOORD_0!=null?read(a.TEXCOORD_0):null,vs=a.COLOR_0!=null?read(a.COLOR_0):null,base=pack.length/13,m=j.materials[pr.material].pbrMetallicRoughness.baseColorFactor||[1,1,1,1],t=node.translation||[0,0,0];
 for(let i=0;i<ps.length/3;i++){const pos=quat([ps[i*3],ps[i*3+1],ps[i*3+2]],node.rotation),nm=quat([ns[i*3],ns[i*3+1],ns[i*3+2]],node.rotation);
 pack.push(pos[0]+t[0],pos[1]+t[1],pos[2]+t[2],...nm,...[0,1,2].map(k=>vs?m[k]*vs[i*4+k]/255:m[k]),uv?uv[i*2]:0,uv?uv[i*2+1]:0,pr.material,no);}
 for(const x of read(pr.indices))ind.push(base+x);
 }}
 if(pack.length/13>65535)throw new Error('mesh index range');
 const vbo=gl.createBuffer();buffers.push(vbo);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pack),gl.STATIC_DRAW);
 for(const [name,num,off] of [['p',3,0],['n',3,3],['c',3,6],['uv',2,9],['mat',1,11],['tine',1,12]]){const i=gl.getAttribLocation(prog,name);if(i>=0){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,num,gl.FLOAT,false,52,off*4)}}
 const ibo=gl.createBuffer();buffers.push(ibo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ind),gl.STATIC_DRAW);
 const im=j.images[0],bv=j.bufferViews[im.bufferView],blob=new Blob([new Uint8Array(raw,bin+bv.byteOffset,bv.byteLength)],{type:im.mimeType});
 if(typeof createImageBitmap==='function'){bitmap=await createImageBitmap(blob)}else{const obj=URL.createObjectURL(blob);try{bitmap=new Image();bitmap.src=obj;await bitmap.decode()}finally{URL.revokeObjectURL(obj)}}
 if(signal.aborted)throw new Error('aborted');tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,bitmap);
 const pot=(n)=>(n&(n-1))===0;
 if(pot(bitmap.width)&&pot(bitmap.height)){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
 else{for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)}
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 const uniform=k=>gl.getUniformLocation(prog,k),u=['factor','offset','basis','now','pulse[0]'].map(uniform);
 return {destroy,draw(g,t,pulses){gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform2f(u[0],2*g.s/g.w,2*g.s/g.h);gl.uniform2f(u[1],2*g.cx/g.w-1,1-2*g.cy/g.h);gl.uniform4fv(u[2],g.basis);gl.uniform1f(u[3],t/1000);gl.uniform1fv(u[4],pulses);gl.drawElements(gl.TRIANGLES,ind.length,gl.UNSIGNED_SHORT,0);}};
 }catch(e){destroy();throw e}
}
const TIP=[-.01665,-.014321,-.012074,-.009909,-.007826,-.005825,-.003906,-.002069,-.000314,.001359,.00295,.004459,.005886,.007231,.008494,.009675,.010774];
const PX_PER_M=3488;
// Silhouette traced around the Blender studio plate, not mapped onto 3D geometry.
const outline2D=new Path2D('M 248 140 Q 244 122 248 99 Q 254 48 287 41 Q 308 34 449 35 Q 608 35 666 42 Q 699 47 706 75 Q 721 124 710 190 C 699 272 678 393 680 481 C 679 531 678 555 680 594 Q 683 645 658 667 Q 646 683 594 683 L 346 683 Q 305 682 296 663 Q 277 642 280 588 L 292 464 Q 297 407 287 357 Q 279 296 267 225 Q 253 168 248 140 Z');
function outlineMeter(ctx,s,cx,cy){ctx.translate(cx,cy);ctx.scale(s/PX_PER_M,s/PX_PER_M);ctx.translate(-480,-358)}
// Blend skin-friendly studio fallback and projected labels using one coordinate map.
function flat(ctx,g,photo){
 ctx.save();outlineMeter(ctx,g.s,g.cx,g.cy);
 if(photo?.complete&&photo.naturalWidth){
  // Inset clip ~1.2% inward to trim any studio backdrop anti-alias fringe around the wood silhouette.
  ctx.translate(480,358);ctx.scale(.988,.988);ctx.translate(-480,-358);ctx.clip(outline2D);
  ctx.translate(480,358);ctx.scale(1/.988,1/.988);ctx.translate(-480,-358);
  ctx.drawImage(photo,0,0);ctx.restore();return
 }
 const grad=ctx.createLinearGradient(250,35,700,655);grad.addColorStop(0,'#be8257');grad.addColorStop(.39,'#8b5138');grad.addColorStop(1,'#543327');
 ctx.fillStyle=grad;ctx.fill(outline2D);ctx.save();ctx.clip(outline2D);
 ctx.strokeStyle='rgba(252,204,135,.27)';ctx.lineWidth=2;
 for(let i=0;i<45;i++){const x=246+i*11;ctx.beginPath();ctx.moveTo(x,32);ctx.bezierCurveTo(x-14,240,x+17,425,x-7,690);ctx.stroke()}
 ctx.restore();for(const [r,c] of [[83,'#d4ac67'],[78,'#56372b'],[73,'#e6ba74'],[67,'#181725']]){ctx.beginPath();ctx.arc(480,493,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
 for(let i=0;i<17;i++){const n=NOTE_ORDER[i],x=480+(i-8)*PITCH*PX_PER_M,tip=358-TIP[n-1]*PX_PER_M;
 const bar=ctx.createLinearGradient(x-10,0,x+10,0);bar.addColorStop(0,'#8493a2');bar.addColorStop(.26,'#e5e7e9');bar.addColorStop(.73,'#b2bbc7');bar.addColorStop(1,'#687484');ctx.fillStyle=bar;ctx.fillRect(x-8,92,16,tip-92)}
 for(const [y,h,c] of [[153,36,'#c49c60'],[160,22,'#bac3cb'],[220,8,'#e5c892']]){ctx.fillStyle=c;ctx.fillRect(263,y,435,h)}
 for(const x of [274,370,480,589,684]){ctx.fillStyle='#bd955a';ctx.beginPath();ctx.arc(x,176,7,0,6.29);ctx.fill();ctx.fillStyle='#493525';ctx.fillRect(x-4,175,8,2);ctx.fillRect(x-1,172,2,8)}
 ctx.restore()
}
function soundBank(state){
 let ac=null,master=null,voices=[],closed=false,pending=null;
 const end=(voice,early)=>{if(!voice||voice.dead)return;voice.dead=true;for(const o of voice.osc)try{o.stop(early?ac.currentTime+.02:ac.currentTime)}catch{}};
 const ensure=()=>{
  if(closed)return null;
  if(!ac){const Ct=window.AudioContext||window.webkitAudioContext;if(!Ct){state('unavailable');return null}
   ac=new Ct({latencyHint:'interactive'});master=ac.createGain();master.gain.value=.6;master.connect(ac.destination)}
  return ac;
 };
 const trigger=n=>{
  if(!ac||closed)return;
  const t=ac.currentTime,f=hz(n),d=Math.sqrt(330/f);
  voices=voices.filter(v=>!v.dead&&v.until>=t);if(voices.length>=7)end(voices.shift(),true);
  const voice={osc:[],until:t+1.8*d+.05,dead:false};voices.push(voice);
  for(const [ratio,amp,span,drift] of [[1,.305,1.78,0],[2.007,.049,.52,.007],[5.91,.057,.24,.012],[8.32,.019,.09,0],[.5,.042,.155,.25]]){
   const o=ac.createOscillator(),v=ac.createGain(),duration=span*d;
   o.frequency.setValueAtTime(f*ratio*(1+drift),t);o.frequency.exponentialRampToValueAtTime(f*ratio,t+Math.min(.034,duration*.25));
   v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(amp,t+.005);v.gain.exponentialRampToValueAtTime(.0001,t+duration);
   o.connect(v);v.connect(master);o.onended=()=>{o.disconnect();v.disconnect()};o.start(t);o.stop(t+duration+.008);voice.osc.push(o);
  }
 };
 const unlock=()=>{
  try{
   const ctx=ensure();if(!ctx)return;
   if(ctx.state==='suspended'){
    ctx.resume().then(()=>{
     if(closed)return;state(ctx.state);
     if(ctx.state==='running'&&pending&&performance.now()-pending.at<700){const p=pending.n;pending=null;trigger(p)}
    }).catch(()=>state('blocked'));
   }else{state(ctx.state)}
  }catch{state('blocked')}
 };
 const blip=n=>{
  try{
   const ctx=ensure();if(!ctx)return;
   if(ctx.state==='running'){pending=null;state('running');trigger(n);return}
   pending={n,at:performance.now()};state(ctx.state);unlock();
  }catch{state('blocked')}
 };
 return {blip,unlock,dispose(){closed=true;pending=null;if(ac){voices.forEach(v=>end(v,false));ac.close().catch(()=>{})}voices=[]}};
}
const absLayer={position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'};
export function mountKalimba(host,{onNote=()=>{},onMode=()=>{}}={}){
 if(!host)throw new Error('instrument host required');
 const overlay=document.createElement('canvas');overlay.setAttribute('aria-hidden','true');Object.assign(overlay.style,absLayer);host.append(overlay);
 const ctx=overlay.getContext('2d');const area=document.createElement('div');area.className='kg-keybed';area.setAttribute('role','group');area.setAttribute('aria-label','칼림바 17개 건반. 좌우 화살표로 건반 이동, 엔터 또는 스페이스로 연주.');Object.assign(area.style,absLayer);host.append(area);
 const media=matchMedia('(prefers-reduced-motion: reduce)'), abort=new AbortController(),ev={signal:abort.signal};
 let preference='auto',mode='still',cpuSlow=stored('sessionStorage',SLOW)==='1', glFailed=false, dead=false,visible=true, gpu=null,gpuCanvas=null,job=null, photo=null,g=null,keys=[],count=0,target=null,focusSlot=8,raf=0,lastDraw=0,pendingSlow=0,prevRAF=0,currentT=0;
 const pulses=new Float32Array(18).fill(-1000),rings=[],sparks=[],held=new Map(), sound=soundBank(state=>host.dataset.audioState=state);
 let holePulse=-1000,holeColor='#89f4dc';
 const boot=performance.now(),time=()=>performance.now()-boot;
 const selectPref=()=>{const s=stored('localStorage',PERF);return s==='lite'?(stored('localStorage',STILL)==='1'?'still':'low'):s==='normal'?'full':'auto'};
 preference=selectPref();
 const effective=()=>media.matches||glFailed||preference==='still'?'still':preference==='low'?'low':preference==='full'?'full':
 ((navigator.deviceMemory&&navigator.deviceMemory<=2)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=2))?'still':
 cpuSlow||(navigator.deviceMemory&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)?'low':'full';
 const info=()=>({mode,preference,target,noteCount:count,dpr:g?.dpr||1,rafActive:!!raf,webgl:!!gpu,audioState:host.dataset.audioState||'idle',drawCalls:gpu?1:0});
 function project(x,y,z=.025){
 const [a,b,c,d]=g.basis,X=x*a+z*b,Z=-x*b+z*a;return {x:g.cx+X*g.s,y:g.cy-(y*c+Z*d)*g.s}}
 function points(n){const s=NOTE_ORDER.indexOf(n),x=(s-8)*PITCH;return [project(x,.073),project(x,TIP[n-1])]}
 function resize(){
 const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
 const narrow=window.innerWidth<=600&&w<=550;
 // Keep every tine physically reachable. In a narrow landscape/phone frame we crop wood, not the key bed.
 const s=narrow?Math.min(21.5/PITCH,(w-6)/(17*PITCH)):Math.min((w-12)/.145,(h-8)/.188);
 const dpr=Math.min(window.devicePixelRatio||1,mode==='full'?1.5:1);
 const a=mode==='full'?-.065:0,b=mode==='full'?.075:0;
 const cy=narrow?clamp(h*.52,.093*s+4,Math.max(.093*s+4,h-.065*s)):h*.50;
 g={w,h,s,dpr,cx:w/2+(mode==='full'?.001*s:0),cy,basis:[Math.cos(a),Math.sin(a),Math.cos(b),Math.sin(b)]};
 for(const layer of [overlay,gpuCanvas]){if(!layer)continue;let W=Math.max(1,Math.round(w*dpr)),H=Math.max(1,Math.round(h*dpr));if(layer.width!==W)layer.width=W;if(layer.height!==H)layer.height=H}
 host.dataset.dpr=String(dpr);
 for(const [i,el] of keys.entries()){const n=NOTE_ORDER[i],[top,tip]=points(n),pitch=PITCH*s*g.basis[0],end=tip.y+Math.max(32,Math.min(51,s*.014));const start=Math.max(0,top.y-6);
 Object.assign(el.style,{left:(tip.x-pitch*.5)+'px',top:start+'px',width:pitch+'px',height:Math.max(44,Math.min(h,end)-start)+'px'})}
 draw(time())
 }
 function draw(t){
 if(dead||!visible||!g||document.hidden||!ctx)return; currentT=t;
 if(gpu)gpu.draw(g,t,pulses);host.dataset.drawCalls=gpu?'1':'0';
 const {w,h,dpr,s}=g;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);if(!gpu)flat(ctx,g,photo);
 const now=t/1000;ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle';
 for(let i=0;i<17;i++){const n=NOTE_ORDER[i],[a,b]=points(n),c=COLORS[(n-1)%7],age=now-pulses[n],lit=age>=0&&age<(media.matches ? .20 : .61),guide=n===target,oct=Math.floor((n-1)/7),bw=Math.max(6,.0047*s),bodyTop=project((i-8)*PITCH,.0365);
 if(lit||guide){ctx.fillStyle=guide?'rgba(255,215,123,.57)':'rgba(137,244,220,.64)';ctx.fillRect(b.x-bw/2,bodyTop.y,bw,b.y-bodyTop.y);ctx.strokeStyle=guide?'#ffdf86':'#a9ffe9';ctx.lineWidth=1.5;ctx.strokeRect(b.x-bw/2,bodyTop.y,bw,Math.max(1,b.y-bodyTop.y))}
 // Permanent scale-degree paint and raised octave dots. Distinct for repeats of a pitch name.
 const y=b.y+12;ctx.fillStyle='rgba(12,18,40,.88)';ctx.beginPath();ctx.roundRect?.(b.x-8,y-7,16,16,5);if(!ctx.roundRect)ctx.rect(b.x-8,y-7,16,16);ctx.fill();ctx.fillStyle=c;ctx.font='700 13px system-ui,sans-serif';ctx.fillText(String(1+(n-1)%7),b.x,y+.6);
 if(oct){ctx.fillStyle='#19223b';ctx.font='900 13px system-ui,sans-serif';ctx.fillText(oct===2?'••':'•',b.x,b.y-7)}
 if(guide){ctx.beginPath();ctx.moveTo(b.x,y+12);ctx.lineTo(b.x-5,y+19);ctx.lineTo(b.x+5,y+19);ctx.closePath();ctx.fillStyle='#ffdc87';ctx.fill()}
 }
 for(let i=rings.length-1;i>=0;i--){const r=rings[i],age=t-r.t,life=media.matches?195:640;if(age>life){rings.splice(i,1);continue}
 const [,tip]=points(r.n),p=age/life,ease=1-(1-p)*(1-p);ctx.strokeStyle=COLORS[(r.n-1)%7];ctx.globalAlpha=.88*(1-p);ctx.lineWidth=media.matches?2:1.6;
 ctx.beginPath();ctx.ellipse(tip.x,tip.y,media.matches?7:8+ease*44,media.matches?4:3+ease*16,0,0,Math.PI*2);ctx.stroke();
 if(!media.matches&&mode==='full'){ctx.globalAlpha=.42*(1-p);ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(tip.x,tip.y,5+ease*24,2+ease*9,0,0,Math.PI*2);ctx.stroke()}
 ctx.globalAlpha=1}
 if(!media.matches){
 const holeAge=t-holePulse;
 if(holeAge>=0&&holeAge<560){
  const hp=holeAge/560,he=1-(1-hp)*(1-hp),hc=project(0,-.039,.016),hr=.018*s;
  ctx.save();ctx.strokeStyle=holeColor;ctx.globalAlpha=.52*(1-hp);ctx.lineWidth=1.8;
  ctx.beginPath();ctx.arc(hc.x,hc.y,hr*(1+he*.62),0,Math.PI*2);ctx.stroke();
  if(mode==='full'){const rg=ctx.createRadialGradient(hc.x,hc.y,hr*.15,hc.x,hc.y,hr*1.25);rg.addColorStop(0,holeColor);rg.addColorStop(1,'transparent');ctx.globalAlpha=.24*(1-hp);ctx.fillStyle=rg;ctx.beginPath();ctx.arc(hc.x,hc.y,hr*1.25,0,Math.PI*2);ctx.fill()}
  ctx.restore();
 }
 for(let i=sparks.length-1;i>=0;i--){
  const sp=sparks[i],age=t-sp.t;if(age>sp.life){sparks.splice(i,1);continue}
  const p=age/sp.life,ease=1-(1-p)*(1-p),[,tip]=points(sp.n);
  const sx=tip.x+sp.dx*ease,sy=tip.y-sp.dy*ease;
  ctx.save();ctx.globalAlpha=(1-p)*.9;ctx.fillStyle=sp.c;ctx.beginPath();ctx.arc(sx,sy,sp.r*(1-p*.45),0,Math.PI*2);ctx.fill();ctx.restore();
 }
 }
 }
 function frame(){
 raf=0;host.dataset.rafActive='0';if(dead||document.hidden||!visible)return;
 const t=time(),dt=prevRAF?t-prevRAF:0;prevRAF=t;
 if(mode==='full'&&gpu&&preference==='auto'&&dt>33.3&&dt<500){if(++pendingSlow>=3){cpuSlow=true;save('sessionStorage',SLOW,'1');choose()}}else if(dt>0&&dt<=33.3){pendingSlow=0}
 if(mode==='full'||t-lastDraw>=32||media.matches){draw(t);lastDraw=t}
 if(rings.length||sparks.length||(t-holePulse<560&&!media.matches))queue();else prevRAF=0
 }
 function queue(){if(!raf&&!dead&&visible&&!document.hidden){raf=requestAnimationFrame(frame);host.dataset.rafActive='1'}}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;prevRAF=0;pendingSlow=0;host.dataset.rafActive='0'}
 function cleanGPU(){if(job){job.abort();job=null}
 if(gpu){gpu.destroy();gpu=null}if(gpuCanvas){const old=gpuCanvas;gpuCanvas=null;const gl=old.getContext('webgl');gl?.getExtension('WEBGL_lose_context')?.loseContext();old.remove()}}
 function choose(){
 if(dead)return;mode=effective();host.dataset.renderMode=mode;host.dataset.pref=preference;
 if(!photo){photo=new Image();photo.onload=()=>{if(!gpu)draw(time())};photo.src=stillURL}
 if(mode!=='full'){cleanGPU()}
 else if(!job&&!gpu&&!gpuCanvas){const el=document.createElement('canvas');gpuCanvas=el;el.setAttribute('aria-hidden','true');Object.assign(el.style,absLayer);host.insertBefore(el,overlay);
 const task=new AbortController();job=task;
 el.addEventListener('webglcontextlost',e=>{if(dead||el!==gpuCanvas)return;e.preventDefault();glFailed=true;choose()},ev);
 makeGPU(el,task.signal).then(res=>{if(dead||task.signal.aborted||el!==gpuCanvas){res.destroy();return}gpu=res;job=null;host.dataset.webglError='';resize()}).catch(error=>{if(dead||task.signal.aborted||el!==gpuCanvas)return;job=null;host.dataset.webglError=String(error?.message||'WebGL unavailable').slice(0,200);glFailed=true;choose()});
 }
 resize();onMode(mode)
 }
 function play(note,meta={}){
 const n=Number(note);if(dead||!Number.isInteger(n)||n<1||n>17)return false;
 const t=time(),slot=NOTE_ORDER.indexOf(n),targetSlot=NOTE_ORDER.indexOf(target);
 pulses[n]=t/1000;rings.push({n,t});if(rings.length>24)rings.shift();
 holePulse=t;holeColor=COLORS[(n-1)%7];
 if(!media.matches&&mode==='full'){
  for(let k=0;k<3;k++){
   const spread=(k-1)*16+((n*7+k*13)%11-5);
   sparks.push({n,t,life:520+k*120,dx:spread,dy:28+k*18,r:k===1?2.6:1.8,c:k===1?'#fff2c2':COLORS[(n-1)%7]});
  }
  if(sparks.length>36)sparks.splice(0,sparks.length-36);
 }
 count++;sound.blip(n);
 host.dataset.noteCount=String(count);host.dataset.lastNote=String(n);
 const detail={note:n,source:meta.source||'api',slot,targetSlot,distance:targetSlot<0?null:Math.abs(slot-targetSlot),frequency:hz(n)};
 if(media.matches){draw(t); // No motion loop: a discrete highlight is removed by a single timeout.
   window.setTimeout(()=>{if(!dead)draw(time())},211)
 }else queue();
 host.dispatchEvent(new CustomEvent('kalimba:pluck',{detail,bubbles:true}));onNote(n,detail);return true
 }
 function setTarget(n){const next=Number.isInteger(n)&&n>=1&&n<=17?n:null;if(next===target)return;target=next;
 host.dataset.targetNote=target?String(target):'';for(const el of keys)el.dataset.target=String(+el.dataset.note===target);if(media.matches||!raf)draw(time())}
 function moveFocus(i){focusSlot=clamp(i,0,16);keys.forEach((b,j)=>b.tabIndex=j===focusSlot?0:-1);keys[focusSlot]?.focus({preventScroll:true})}
 const letters=['q','w','e','a','s','d','f','g','h','j','k','l',';','u','i','o','p'];
 for(const [i,n] of NOTE_ORDER.entries()){
 const el=document.createElement('button');el.type='button';el.className='kg-tine';el.dataset.note=String(n);el.dataset.slot=String(i);
 el.title=help(n);el.setAttribute('aria-label',help(n)+' 건반, 자판 '+letters[i].toUpperCase());el.tabIndex=i===8?0:-1;
 Object.assign(el.style,{position:'absolute',padding:'0',margin:'0',background:'transparent',color:'transparent',border:'0',borderRadius:'4px',fontSize:'13px',pointerEvents:'auto',touchAction:'pan-y pinch-zoom',cursor:'pointer',boxShadow:'none',WebkitTapHighlightColor:'transparent'});
 el.addEventListener('focus',()=>{focusSlot=i;keys.forEach((b,j)=>b.tabIndex=i===j?0:-1)},ev);
 el.addEventListener('click',e=>{if(e.detail===0)play(n,{source:'keyboard'})},ev);area.append(el);keys.push(el)
 }
 area.addEventListener('keydown',e=>{if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;const k=e.key;
 if(k==='ArrowLeft'||k==='ArrowRight'||k==='Home'||k==='End'){e.preventDefault();moveFocus(k==='Home'?0:k==='End'?16:focusSlot+(k==='ArrowLeft'?-1:1));return}
 if(/^[1-7]$/.test(k)){e.preventDefault();if(!e.repeat)play(Number(k),{source:'keyboard'});return}
 const char=e.code==='Semicolon'?';':/^Key[A-Z]$/.test(e.code)?e.code.slice(3).toLowerCase():k.toLowerCase();const i=letters.indexOf(char);if(i>=0){e.preventDefault();if(!e.repeat)play(NOTE_ORDER[i],{source:'keyboard'});return}
 if(k===' '||k==='Enter'){e.preventDefault();if(!e.repeat)play(NOTE_ORDER[focusSlot],{source:'keyboard'})}
 },ev);
 const hit=(x,y)=>{const rect=host.getBoundingClientRect();x-=rect.left;y-=rect.top;
 for(let i=0;i<keys.length;i++){const el=keys[i];if(x>=el.offsetLeft&&x<el.offsetLeft+el.offsetWidth&&y>=el.offsetTop&&y<=el.offsetTop+el.offsetHeight)return i}return -1};
 area.addEventListener('pointerdown',e=>{if(e.button!==0)return;const key=e.target.closest('.kg-tine');if(!key)return;const i=+key.dataset.slot;
 focusSlot=i;keys.forEach((b,j)=>b.tabIndex=j===i?0:-1);
 if(e.pointerType==='touch'){
  // Defer touch pluck until horizontal swipe (glissando) or lift (tap), so vertical page scrolling stays silent and clean.
  held.set(e.pointerId,{slot:i,x0:e.clientX,y0:e.clientY,type:'touch',mode:'pending'});
  return;
 }
 held.set(e.pointerId,{slot:i,x0:e.clientX,y0:e.clientY,type:e.pointerType||'mouse',mode:'mouse'});
 try{key.setPointerCapture(e.pointerId)}catch{}
 sound.unlock();play(NOTE_ORDER[i],{source:e.pointerType||'mouse'})
 },ev);
 area.addEventListener('pointermove',e=>{
 const h=held.get(e.pointerId);if(!h||h.mode==='scroll')return;
 if(h.mode==='pending'){
  const dx=Math.abs(e.clientX-h.x0),dy=Math.abs(e.clientY-h.y0);
  if(dy>=8&&dy>=dx){h.mode='scroll';return}
  if(dx<7||dx<=dy)return;
  h.mode='glissando';sound.unlock();
  play(NOTE_ORDER[h.slot],{source:'touch'});
 }
 const last=h.slot,next=hit(e.clientX,e.clientY);if(next===last)return;
 h.slot=next;if(next<0)return;
 if(last<0){play(NOTE_ORDER[next],{source:h.type});return}
 const direction=Math.sign(next-last);
 // Include crossed physical slots even if the browser coalesces several points.
 for(let i=last+direction;direction>0?i<=next:i>=next;i+=direction)play(NOTE_ORDER[i],{source:h.type})
 },ev);
 area.addEventListener('pointerup',e=>{
 const h=held.get(e.pointerId);held.delete(e.pointerId);
 sound.unlock();
 if(h&&h.mode==='pending'&&Math.hypot(e.clientX-h.x0,e.clientY-h.y0)<14){
  play(NOTE_ORDER[h.slot],{source:'touch'});
 }
 },ev);
 for(const event of ['pointercancel','lostpointercapture'])area.addEventListener(event,e=>held.delete(e.pointerId),ev);
 window.addEventListener('touchend',()=>sound.unlock(),{passive:true,capture:true,signal:abort.signal});
 const resizeObs=new ResizeObserver(resize);resizeObs.observe(host);
 const inter=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{visible=!!entries[0]?.isIntersecting;if(!visible)stop();else{draw(time());if((rings.length||sparks.length)&&!media.matches)queue()}}):null;inter?.observe(host);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();held.clear()}else{draw(time());if((rings.length||sparks.length)&&!media.matches)queue()}},ev);
 window.addEventListener('storage',e=>{if(e.key===PERF||e.key===STILL){preference=selectPref();choose()}},ev);
 const motion=()=>{stop();choose()};media.addEventListener?.('change',motion);
 host.dataset.noteCount='0';host.dataset.rafActive='0';host.dataset.audioState='idle';choose();
 return {play,setTarget,getState:info,setMode(next){
 next=({normal:'full',lite:'low'})[next]||next;if(!['auto','full','low','still'].includes(next))return false;preference=next;
 save('localStorage',PERF,({auto:'auto',full:'normal',low:'lite',still:'lite'})[next]);save('localStorage',STILL,next==='still'?'1':'0');choose();return true
 },dispose(){if(dead)return;dead=true;stop();abort.abort();media.removeEventListener?.('change',motion);resizeObs.disconnect();inter?.disconnect();held.clear();cleanGPU();sound.dispose();area.remove();overlay.remove();if(photo)photo.onload=null}}
}
