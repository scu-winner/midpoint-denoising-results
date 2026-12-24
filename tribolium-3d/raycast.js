/* All views share camera, unshaded front-to-back integration and opacity per index unit. */
'use strict';
function volumeRenderer(model) {
 const {width:W,height:H,depth:Z,lut,transfer:tf}=model;
 const plus=(a,b,t=1)=>a.map((x,i)=>x+t*b[i]),dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
 const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 const delta=.25,lo=tf.otf[0][0],hi=tf.otf.at(-1)[0],factor=1023/(hi-lo);
 const curve=new Uint8Array(1024*4);
 for(let i=0;i<1024;i++){
  const value=lo+i/factor;
  const c=lut[clamp(Math.floor(256*(value-tf.clim[0])/(tf.clim[1]-tf.clim[0])),0,255)];
  let w=0;
  for(let j=1;j<tf.otf.length;j++){
   const [a,x]=tf.otf[j-1],[b,y]=tf.otf[j];
   w=x+clamp((value-a)/(b-a),0,1)*(y-x);if(value<=b)break;
  }
  curve.set([...c,Math.round(255*w)],4*i);
 }
 function geometry(state,aspect){
  let {azimuth,altitude,full,z}=state;
  let s=clamp(z-8,0,28);
  const min=full?[0,0,0]:[20,0,s],max=full?[99,79,47]:[99,79,s+19];
  const center=min.map((x,i)=>(x+max[i])*.5);
  const a=(azimuth-90)*Math.PI/180,b=altitude*Math.PI/180;
  // Figure 2b orients row zero toward the back and the earliest optical plane at the top.
  const right=[-Math.sin(a),-Math.cos(a),0],up=[-Math.cos(a)*Math.sin(b),Math.sin(a)*Math.sin(b),-Math.cos(b)];
  const fwd=[-Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b)];
  const radius=2*Math.hypot(...plus(max,min,-1));
  let eye=plus(center,fwd,-radius);
  const corners=Array.from({length:8},(_,j)=>min.map((x,i)=>(j&(1<<i))?max[i]:x));
  const toPlane=(v)=>{
    const d=plus(v,eye,-1),h=dot(d,fwd);
    return [dot(d,right)/h,dot(d,up)/h];
  };
  for(let pass=0;pass<12;pass++){
    const c=corners.map(toPlane),xs=c.map(v=>v[0]),ys=c.map(v=>v[1]);
    const dx=.5*(Math.max(...xs)+Math.min(...xs))*radius,dy=.5*(Math.max(...ys)+Math.min(...ys))*radius;
    eye=plus(plus(eye,right,dx),up,dy);
    if(Math.hypot(dx,dy)<1.e-5)break;
  }
  const bounds=corners.map(toPlane),half=Math.max(...bounds.map(p=>Math.max(Math.abs(p[0])/(aspect*.93),Math.abs(p[1])/.91)));
  const project=v=>{const p=toPlane(v);return [.5+.5*p[0]/(half*aspect),.5-.5*p[1]/half]};
  return {min,max,eye,fwd,right:right.map(x=>x*half*aspect),up:up.map(x=>x*half),corners,project};
 }
 const surf=document.createElement('canvas');
 let gl=null,paint=null;const maps=new Map();
 function setup(){
  gl=surf.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true});
  if(!gl)throw Error('No WebGL2');
  function shader(stage,s){
    const sh=gl.createShader(stage);gl.shaderSource(sh,s);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;
  }
  const main=gl.createProgram();
  gl.attachShader(main,shader(gl.VERTEX_SHADER,`#version 300 es
  precision highp float;
  out vec2 screen;
  void main(){vec2 xy=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
    screen=xy;gl_Position=vec4(xy,0.,1.);}`));
  gl.attachShader(main,shader(gl.FRAGMENT_SHADER,`#version 300 es
  precision highp float;
  precision highp sampler3D;
  in vec2 screen;
  out vec4 frag;
  uniform vec3 eye, fwd, right, up, boxMin, boxMax, dims;
  uniform float low, rangeScale, delta;
  uniform sampler3D volume;
  uniform sampler2D transfer;
  void main(){
    vec3 dir=normalize(fwd+screen.x*right+screen.y*up);
    vec3 inv=1./(dir+vec3(1e-10));
    vec3 d1=(boxMin-eye)*inv,d2=(boxMax-eye)*inv;
    vec3 near3=min(d1,d2),far3=max(d1,d2);
    float near=max(near3.x,max(near3.y,near3.z)),far=min(far3.x,min(far3.y,far3.z));
    vec3 rgb=vec3(0.);float remain=1.;
    if(near<far){
     vec3 p=(eye+dir*(near+delta*.5)+.5)/dims,inc=dir*delta/dims;
     float dist=near+delta*.5;
     for(int i=0;i<640;i++){
      if(dist>=far||remain<.002)break;
      vec2 bytes=texture(volume,p).rg;
      float value=dot(bytes,vec2(255.,255./256.))-16.;
      if(value>low){
       int id=int(clamp(floor((value-low)*rangeScale+.5),0.,1023.));
       vec4 q=texelFetch(transfer,ivec2(id,0),0);
       float alpha=1.-pow(1.-q.a,delta);
       rgb+=q.rgb*(remain*alpha);remain*=1.-alpha;
      }
      p+=inc;dist+=delta;
     }
    }
    frag=vec4(rgb,1.);
  }`));
  gl.linkProgram(main);
  if(!gl.getProgramParameter(main,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(main));
  gl.useProgram(main);
  const ui=t=>gl.getUniformLocation(main,t);
  const texture=(kind,unit)=>{
    const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(kind,tex);
    for(const mode of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(kind,mode,kind===gl.TEXTURE_2D?gl.NEAREST:gl.LINEAR);
    for(const mode of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(kind,mode,gl.CLAMP_TO_EDGE);
    return tex;
  };
  const transfer=texture(gl.TEXTURE_2D,1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1024,1,0,gl.RGBA,gl.UNSIGNED_BYTE,curve);
  gl.uniform1i(ui('volume'),0);gl.uniform1i(ui('transfer'),1);gl.uniform3f(ui('dims'),W,H,Z);
  gl.uniform1f(ui('low'),lo);gl.uniform1f(ui('rangeScale'),factor);
  paint=(model,key,g,w,h,step)=>{
    if(gl.isContextLost())throw Error('Context unavailable');
    if(!maps.has(key)){
      const tex=texture(gl.TEXTURE_3D,0);maps.set(key,tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
      gl.texImage3D(gl.TEXTURE_3D,0,gl.RGB8,W,H,Z,0,gl.RGB,gl.UNSIGNED_BYTE,model);
    }
    if(surf.width!==w||surf.height!==h){surf.width=w;surf.height=h}
    gl.viewport(0,0,w,h);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_3D,maps.get(key));
    for(const k of ['eye','fwd','right','up'])gl.uniform3fv(ui(k),g[k]);
    gl.uniform3fv(ui('boxMin'),g.min);gl.uniform3fv(ui('boxMax'),g.max);
    gl.uniform1f(ui('delta'),step);gl.drawArrays(gl.TRIANGLES,0,3);
    if(gl.getError()!==gl.NO_ERROR)throw Error('Rendering error');
    return surf;
  };
 }
 // The CPU implementation uses the same rays, trilinear reconstruction and transfer values.
 const floats=new Map();
 const alphaTables=new Map();
 function cpu(model,key,g,w,h,step,ctx){
  const M=W*H,N=M*Z;
  if(!floats.has(key)){
   const values=new Float32Array(N);
   for(let j=0;j<N;j++)values[j]=model[3*j]+model[3*j+1]/256-16;
   floats.set(key,values);
  }
  const v=floats.get(key);
  if(!alphaTables.has(step))alphaTables.set(step,Float32Array.from({length:1024},(_,k)=>1-Math.pow(1-curve[4*k+3]/255,step)));
  const as=alphaTables.get(step);
  const img=ctx.createImageData(w,h),pixels=img.data;
  const [ox,oy,oz]=g.eye;
  for(let j=0,k=0;j<h;j++){
   const y=1-2*(j+.5)/h;
   let fx=g.fwd[0]+y*g.up[0],fy=g.fwd[1]+y*g.up[1],fz=g.fwd[2]+y*g.up[2];
   for(let i=0;i<w;i++){
    const x=2*(i+.5)/w-1;
    let dx=fx+x*g.right[0]+1.e-10,dy=fy+x*g.right[1]+1.e-10,dz=fz+x*g.right[2]+1.e-10;
    const r=1/Math.sqrt(dx*dx+dy*dy+dz*dz);dx*=r;dy*=r;dz*=r;
    const ax=(g.min[0]-ox)/dx,bx=(g.max[0]-ox)/dx,ay=(g.min[1]-oy)/dy,by=(g.max[1]-oy)/dy,az=(g.min[2]-oz)/dz,bz=(g.max[2]-oz)/dz;
    const near=Math.max(Math.min(ax,bx),Math.min(ay,by),Math.min(az,bz)),far=Math.min(Math.max(ax,bx),Math.max(ay,by),Math.max(az,bz));
    let R=0,G=0,B=0,remain=1;
    for(let d=near+.5*step;d<far&&remain>.002;d+=step){
     const a=ox+dx*d,b=oy+dy*d,c=oz+dz*d;
     const u=Math.min(W-2,Math.max(0,a|0)),s=Math.min(H-2,Math.max(0,b|0)),l=Math.min(Z-2,Math.max(0,c|0));
     const n=u+W*s+M*l,X=a-u,Y=b-s,T=c-l;
     const r0=(v[n]*(1-X)+v[n+1]*X)*(1-Y)+(v[n+W]*(1-X)+v[n+W+1]*X)*Y;
     const r1=(v[n+M]*(1-X)+v[n+M+1]*X)*(1-Y)+(v[n+W+M]*(1-X)+v[n+W+M+1]*X)*Y;
     const raw=r0*(1-T)+r1*T;if(raw<=lo)continue;
     const t=Math.min(1023,((raw-lo)*factor+.5)|0),off=4*t;
     const alpha=as[t],q=remain*alpha;
     R+=q*curve[off];G+=q*curve[off+1];B+=q*curve[off+2];remain*=1-alpha;
    }
    pixels[k++]=R;pixels[k++]=G;pixels[k++]=B;pixels[k++]=255;
   }
  }
  ctx.putImageData(img,0,0)
 }
 if(!new URLSearchParams(location.search).has('cpu')){
  try{setup()}catch{paint=null}
 }
 function lines(ctx,pts,col,lw,closed){
  ctx.beginPath();ctx.moveTo(...pts[0]);
  for(const p of pts.slice(1))ctx.lineTo(...p);
  if(closed)ctx.closePath();ctx.lineWidth=lw;ctx.strokeStyle=col;ctx.stroke();
 }
 return function draw(canvas,key,vol,view,fast){
   let width=fast?(paint?222:104):(paint?480:304),height=Math.round(width*.76);
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
   const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
   const g=geometry(view,width/height),step=fast ? .85 : delta;
   if(paint){
    try{ctx.drawImage(paint(vol,key,g,width,height,step),0,0)}
    catch{paint=null}
   }
   if(!paint)cpu(vol,key,g,width,height,step,ctx);
   const P=p=>{const q=g.project(p);return [width*q[0],height*q[1]]};
   if(view.lines){
    for(let a=0;a<8;a++)for(const bit of [1,2,4])if(!(a&bit))lines(ctx,[P(g.corners[a]),P(g.corners[a|bit])],'rgba(199,221,233,.52)',width/510,false);
    const z=view.z;
    lines(ctx,[[28,8,z],[91,8,z],[91,71,z],[28,71,z]].map(P),'rgba(255,197,71,.91)',width/382,true);
   }
   canvas.dataset.backend=paint?'webgl2':'cpu';canvas.dataset.arm=key;
   canvas.dataset.az=view.azimuth.toFixed(3);canvas.dataset.el=view.altitude.toFixed(3);canvas.dataset.slab=g.min[2]+','+g.max[2];
   canvas.dataset.quality=fast?'preview':'final';
 };
}
