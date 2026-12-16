let towerData;
function prepareTower(){
 if(!towerData){
  const load=location.protocol==='file:'?new Promise((resolve,reject)=>{
   const tag=document.createElement('script');
   window.receiveCellarTower=data=>{
    try{resolve(Uint8Array.fromBase64?Uint8Array.fromBase64(data).buffer:Uint8Array.from(atob(data),x=>x.charCodeAt(0)).buffer)}
    catch(error){reject(error)}
   };
   tag.src='images/cellar-optimized/tower-file.js';
   tag.onerror=()=>reject(Error('Model unavailable'));

   document.head.append(tag);
   tag.onload=()=>{tag.remove();delete window.receiveCellarTower};
  }):fetch('images/cellar-optimized/tower.glb').then(response=>{
   if(!response.ok)throw Error(response.status);
   return response.arrayBuffer();
  });
  towerData=load.catch(error=>{towerData=null;throw error});
 }
 return towerData;
}
async function mountRitualTower(host,signal,showFlatTower){
 const art=host.querySelector('.ritual-tower-art'),canvas=document.createElement('canvas');
 const textures=[];let gl,buffer,program,observer,frame;
 function dispose(){
  cancelAnimationFrame(frame);observer?.disconnect();
  canvas.remove();host.classList.remove('sculpted');art.hidden=false;
  if(buffer)gl.deleteBuffer(buffer);
  textures.forEach(t=>gl.deleteTexture(t));
  if(program)gl.deleteProgram(program);
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
 }
 signal.addEventListener('abort',dispose,{once:true});
 try{
 const bytes=await prepareTower(),dv=new DataView(bytes),len=dv.getUint32(12,true);
 const model=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,len)));
 const offset=28+len;
 if(signal.aborted)return;
 gl=canvas.getContext('webgl',{alpha:true,antialias:true});
 if(!gl)throw Error('WebGL unavailable');
 program=gl.createProgram();
 function shader(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program,s);gl.deleteShader(s);
 }
 shader(gl.VERTEX_SHADER,`
 attribute vec3 pos,nor;
 attribute vec2 uv;
 uniform vec2 rot,scale,localRot;
 uniform vec4 placement;
 varying vec3 world;
 vec3 orient(vec3 p){return vec3(localRot.x*p.x+localRot.y*p.z,p.y,localRot.x*p.z-localRot.y*p.x);}
 varying vec2 v;
 varying vec3 n;
 vec3 turn(vec3 p){
  float z=rot.x*p.z-rot.y*p.x;
  return vec3(rot.x*p.x+rot.y*p.z,.994*p.y-.109*z,.109*p.y+.994*z);
 }
 void main(){
  world=orient(pos)*placement.w+placement.xyz;vec3 p=turn(world);
  gl_Position=vec4(p.xy*scale,-p.z,1.);
  v=uv;n=turn(orient(nor));
 }`);
 shader(gl.FRAGMENT_SHADER,`
 precision mediump float;
 varying vec2 v;
 varying vec3 n;
 uniform sampler2D surface;
 uniform float bronze;
 varying vec3 world;
 float shadow(vec2 p,vec2 center,float size){return 1.-smoothstep(.0,size,length((p-center)*vec2(.8,1.)));}
 void main(){
  vec3 c=texture2D(surface,v).rgb;
  if(bronze<.5){
   vec3 q=world*700.;vec2 b=abs(q.xz);
   float shade=0.;
   if(abs(q.y+180.)<1.)shade=shadow(b,vec2(136.,65.),31.)+shadow(b,vec2(46.,116.),31.);
   if(abs(q.y+51.)<1.)shade=shadow(b,vec2(95.,54.),34.)+shadow(b,vec2(0.,100.),34.);
   if(abs(q.y-65.)<1.)shade=shadow(b,vec2(54.,56.),31.);
   if(abs(q.y-172.)<1.)shade=shadow(q.xz,vec2(27.,57.),25.);
   c*=1.-.66*shade;
  }
  vec3 N=normalize(n);if(N.z<0.)N=-N;
  vec3 L=normalize(vec3(-.55,.72,.65));
  float diffuse=max(dot(N,L),0.);
  float shine=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),22.);
  gl_FragColor=vec4(c*(.76+.48*diffuse-bronze*.03)+vec3(1.,.74,.42)*shine*.105,1.);
 }`);
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 const geometry=model.accessors.filter((_,i)=>i%3===0).map(a=>model.bufferViews[a.bufferView]);
 gl.bufferData(gl.ARRAY_BUFFER,geometry.reduce((n,v)=>n+v.byteLength,0),gl.STATIC_DRAW);
 let cursor=0;
 for(const v of geometry){
  gl.bufferSubData(gl.ARRAY_BUFFER,cursor,new Uint8Array(bytes,offset+v.byteOffset,v.byteLength));
  v.byteOffset=cursor;cursor+=v.byteLength;
 }
 ['pos','nor','uv'].forEach((key,i)=>{
  gl.enableVertexAttribArray(gl.getAttribLocation(program,key));
 });
 for(const img of model.images){
  const tex=model.bufferViews[img.bufferView];
  const bitmap=await createImageBitmap(new Blob([new Uint8Array(bytes,offset+tex.byteOffset,tex.byteLength)],{type:img.mimeType}));
  if(signal.aborted){bitmap.close();return}
  const texture=gl.createTexture();textures.push(texture);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);bitmap.close();
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
 }
 const attrs=['pos','nor','uv'].map(key=>gl.getAttribLocation(program,key));
 const uniforms=['localRot','placement','bronze'].map(key=>gl.getUniformLocation(program,key));
 function paint(node){
  const i=node.mesh,q=node.rotation||[0,0,0,1],view=model.bufferViews[model.accessors[i*3].bufferView];
  gl.uniform2f(uniforms[0],1-2*q[1]*q[1],2*q[1]*q[3]);
  gl.uniform4f(uniforms[1],...(node.translation||[0,0,0]),node.scale?.[0]||1);
  gl.uniform1f(uniforms[2],i?1:0);
  attrs.forEach((loc,j)=>gl.vertexAttribPointer(loc,j===2?2:3,gl.FLOAT,false,32,view.byteOffset+j*12));
  gl.bindTexture(gl.TEXTURE_2D,textures[i]);
  gl.drawArrays(gl.TRIANGLES,0,model.accessors[i*3].count);
 }
 gl.enable(gl.DEPTH_TEST);
 let angle=.055,solo=0;
 host.addEventListener('inspect-model',event=>{solo=event.detail;angle=solo?0:.055;draw()},{signal});
 const rot=gl.getUniformLocation(program,'rot'),scale=gl.getUniformLocation(program,'scale');
 function draw(){
  const ratio=canvas.height/canvas.width;
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform2f(rot,Math.cos(angle),Math.sin(angle));
  const k=solo?Math.min(1.68,1.52/ratio):Math.min(1.96,2.53/ratio);
  gl.uniform2f(scale,k*ratio,k);if(solo)paint({mesh:solo,translation:[0,-.5,0]});else model.nodes.forEach(paint);
  if(host.style.getPropertyValue('--fit')!==String(k/2))host.style.setProperty('--fit',k/2);
 }
 function resize(){
  const pixel=Math.min(2,devicePixelRatio);
  if(canvas.width===Math.round(host.clientWidth*pixel)&&canvas.height===Math.round(host.clientHeight*pixel))return;
  canvas.width=Math.max(1,Math.round(host.clientWidth*pixel));canvas.height=Math.max(1,Math.round(host.clientHeight*pixel));draw();
 }
 canvas.className='ritual-model';canvas.setAttribute('aria-hidden','true');
 host.prepend(canvas);host.classList.add('sculpted');art.hidden=true;
 observer=new ResizeObserver(resize);observer.observe(host);resize();
 let drag=null,swiped=false;
 host.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  swiped=false;drag={x:e.clientX,y:e.clientY,angle,id:e.pointerId};
 },{signal});
 host.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x;
  if(!swiped){
   if(Math.abs(dx)<5||Math.abs(dx)<Math.abs(e.clientY-drag.y))return;
   swiped=true;host.setPointerCapture(e.pointerId);host.classList.add('turning');
  }
  angle=drag.angle+dx*5/host.clientWidth;
  cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);
 },{signal});
 function end(){drag=null;host.classList.remove('turning')}
 for(const type of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(type,end,{signal});
 host.addEventListener('touchend',e=>{if(swiped)e.stopPropagation()},{signal});
 host.addEventListener('click',e=>{if(swiped&&e.detail){e.preventDefault();e.stopPropagation();swiped=false}},{capture:true,signal});
 }catch(err){if(!signal.aborted){console.warn('Tower fallback',err);signal.removeEventListener('abort',dispose);dispose();showFlatTower()}}
}
