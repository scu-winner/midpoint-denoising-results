/* Orthographic volume integration. Physical positions are measured in lateral
   pixels from the center of the volume. Voxel boundaries are half a step out. */
(() => {
  "use strict";
  const W=256, H=256, D=48, pitch=1.5, half=[128,128,36];
  const clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
  function geometry(az,el,width,height) {
    const a=az*Math.PI/180,b=el*Math.PI/180;
    const c=Math.cos(a),s=Math.sin(a),u=Math.cos(b),v=Math.sin(b);
    const right=[c,-s,0], down=[s*v,c*v,u], dir=[-s*u,-c*u,v];
    const span=r=>2*(Math.abs(r[0])*half[0]+Math.abs(r[1])*half[1]+Math.abs(r[2])*half[2]);
    const unit=Math.max(span(right)/width,span(down)/height)/.93;
    function project(x,y,z){
      const p=[x-127.5,y-127.5,(z-23.5)*pitch];
      const dot=r=>r[0]*p[0]+r[1]*p[1]+r[2]*p[2];
      return [width/2+dot(right)/unit,height/2+dot(down)/unit];
    }
    return {az,el,right,down,dir,unit,width,height,project};
  }
  // The section lookup also supplies color to the ray integral. Opacity is
  // separate, using one fixed curve from the measured higher-power volume.
  function code(x){
    const u=x<7.28 ? x*(.07/7.28) :
      x<25.4 ? .07+(x-7.28)*((.90-.07)/(25.4-7.28)) :
      .90+(x-25.4)*(.10/(150-25.4));
    return Math.min(511,Math.max(0,Math.floor(u*512)));
  }
  function opacity(x,otf){
    if(x<=otf[0][0])return 0;
    if(x>=otf[5][0])return otf[5][1];
    let k=x<otf[2][0]?(x<otf[1][0]?0:1):(x<otf[3][0]?2:x<otf[4][0]?3:4);
    const a=otf[k],b=otf[k+1];
    return a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]);
  }
  function cpuLines(values,g,step,lut,otf,bytes,j0,j1) {
    const {right:r,down:d,dir:f,unit,width,height}=g;
    const dx=f[0],dy=f[1],dz=f[2], ix=1/(dx||1.e-30),iy=1/(dy||1.e-30),iz=1/(dz||1.e-30);
    const zstride=W*H;
    let out=4*width*j0;
    for(let j=j0;j<j1;j++){
      const vv=(j+.5-height/2)*unit;
      for(let i=0;i<width;i++){
        const uu=(i+.5-width/2)*unit;
        const ox=uu*r[0]+vv*d[0], oy=uu*r[1]+vv*d[1], oz=vv*d[2];
        const tx0=(-128-ox)*ix,tx1=(128-ox)*ix,ty0=(-128-oy)*iy,ty1=(128-oy)*iy;
        const tz0=(-36-oz)*iz,tz1=(36-oz)*iz;
        const near=Math.max(Math.min(tx0,tx1),Math.min(ty0,ty1),Math.min(tz0,tz1));
        const far=Math.min(Math.max(tx0,tx1),Math.max(ty0,ty1),Math.max(tz0,tz1));
        let R=0,G=0,B=0,remain=1;
        if(far>near){
          const count=Math.ceil((far-near)/step),ds=(far-near)/count;
          for(let q=0;q<count&&remain>.0005;q++){
            const dist=near+(q+.5)*ds;
            const x=Math.max(0,Math.min(255,ox+dist*dx+127.5));
            const y=Math.max(0,Math.min(255,oy+dist*dy+127.5));
            const z=Math.max(0,Math.min(47,(oz+dist*dz)/pitch+23.5));
            const x0=Math.min(254,x|0),y0=Math.min(254,y|0),z0=Math.min(46,z|0);
            const p=(z0*H+y0)*W+x0, q1=p+zstride;
            const fx=x-x0,fy=y-y0,fz=z-z0,rx=1-fx,ry=1-fy;
            const below=(values[p]*rx+values[p+1]*fx)*ry+(values[p+W]*rx+values[p+W+1]*fx)*fy;
            const above=(values[q1]*rx+values[q1+1]*fx)*ry+(values[q1+W]*rx+values[q1+W+1]*fx)*fy;
            const val=below+(above-below)*fz;
            if(val<=otf[0][0])continue;
            const weight=remain*(1-Math.pow(1-opacity(val,otf),ds));
            const t=3*code(val);
            R+=weight*lut[t];G+=weight*lut[t+1];B+=weight*lut[t+2];
            remain-=weight;
          }
        }
        bytes[out++]=R;bytes[out++]=G;bytes[out++]=B;bytes[out++]=255;
      }
    }
  }

  const vertex=`#version 300 es
    void main(){
      gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    precision highp sampler3D;
    precision highp sampler2D;
    out vec4 color;
    uniform sampler3D stack;
    uniform sampler2D colors;
    uniform vec3 direction, right, down;
    uniform vec2 shape;
    uniform float unit, stepMax;
    uniform vec2 knots[6];
    const vec3 extent=vec3(256.,256.,72.);
    float opacity(float x) {
      for(int i=1;i<6;i++) {
        if(x<=knots[i].x){
          vec2 a=knots[i-1], b=knots[i];
          return mix(a.y,b.y,(x-a.x)/(b.x-a.x));
        }
      }
      return knots[5].y;
    }
    int code(float x) {
      float p=x<7.28 ? x*.07/7.28 :
        x<25.4 ? .07+(x-7.28)*.83/(25.4-7.28) :
        .90+(x-25.4)*.10/(150.-25.4);
      return int(clamp(floor(p*512.),0.,511.));
    }
    void main(){
      vec2 uv=(gl_FragCoord.xy-.5*shape)*vec2(unit,-unit);
      vec3 start=right*uv.x+down*uv.y;
      vec3 inv=1./(direction+vec3(1.e-20));
      vec3 a=(-.5*extent-start)*inv,b=(.5*extent-start)*inv;
      vec3 first=min(a,b),last=max(a,b);
      float t0=max(first.x,max(first.y,first.z)),t1=min(last.x,min(last.y,last.z));
      vec3 sum=vec3(0.);
      float remain=1.;
      if(t1>t0) {
        int count=int(ceil((t1-t0)/stepMax));
        float ds=(t1-t0)/float(count);
        for(int j=0;j<1100;j++){
          if(j>=count || remain<=.0005)break;
          float t=t0+(float(j)+.5)*ds;
          vec3 loc=(start+t*direction)/extent+.5;
          float value=texture(stack,loc).r;
          if(value<=knots[0].x)continue;
          float alpha=1.-pow(1.-opacity(value),ds);
          float weight=alpha*remain;
          sum+=texelFetch(colors,ivec2(code(value),0),0).rgb*weight;
          remain-=weight;
        }
      }
      color=vec4(sum,1.);
    }`;

  function graphics(lut,otf,lost){
    const canvas=document.createElement("canvas");
    const gl=canvas.getContext("webgl2",{alpha:false,depth:false,stencil:false,antialias:false,preserveDrawingBuffer:true});
    if(!gl||!gl.getExtension("OES_texture_float_linear"))return null;
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost()});
    gl.disable(gl.DITHER);
    const program=gl.createProgram();
    for(const [stage,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(stage);gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniform=k=>gl.getUniformLocation(program,k);
    function texture(kind,unit,filter){
      gl.activeTexture(gl.TEXTURE0+unit);
      const tex=gl.createTexture();gl.bindTexture(kind,tex);
      gl.texParameteri(kind,gl.TEXTURE_MIN_FILTER,filter);
      gl.texParameteri(kind,gl.TEXTURE_MAG_FILTER,filter);
      for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(kind,key,gl.CLAMP_TO_EDGE);
      return tex;
    }
    texture(gl.TEXTURE_2D,1,gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,512,1,0,gl.RGB,gl.UNSIGNED_BYTE,lut);
    gl.uniform1i(uniform("stack"),0);gl.uniform1i(uniform("colors"),1);
    gl.uniform2fv(uniform("knots[0]"),new Float32Array(otf.flat()));
    const textures=new Map();
    return function paint(views,g,step,surfaces){
      if(gl.isContextLost())throw Error("WebGL context lost");
      const {width:w,height:h}=g;
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      gl.viewport(0,0,w,h);
      gl.uniform2f(uniform("shape"),w,h);
      gl.uniform3fv(uniform("right"),g.right);
      gl.uniform3fv(uniform("down"),g.down);
      gl.uniform3fv(uniform("direction"),g.dir);
      gl.uniform1f(uniform("unit"),g.unit);gl.uniform1f(uniform("stepMax"),step);
      for(const [key,tex]of textures)if(!views.includes(key)){gl.deleteTexture(tex);textures.delete(key)}
      gl.activeTexture(gl.TEXTURE0);
      views.forEach((vol,i)=>{
        if(!textures.has(vol)){
          const tex=texture(gl.TEXTURE_3D,0,gl.LINEAR);
          gl.texImage3D(gl.TEXTURE_3D,0,gl.R32F,W,H,D,0,gl.RED,gl.FLOAT,vol);
          textures.set(vol,tex);
        }else gl.bindTexture(gl.TEXTURE_3D,textures.get(vol));
        gl.drawArrays(gl.TRIANGLES,0,3);
        if(gl.getError()!==gl.NO_ERROR)throw Error("WebGL drawing error");
        const cv=surfaces[i];
        cv.width=w;cv.height=h;
        cv.getContext("2d",{alpha:false}).drawImage(canvas,0,0);
      });
    };
  }

  // Keep the previous synchronized triplet on screen until the next one is
  // ready. During a drag the only simplifications are ray density and step.
  function renderer(lut,otf,onChange,forceCPU){
    let gpu=null,version=0,cancel=null;
    const surfaces=Array.from({length:3},()=>document.createElement("canvas"));
    const fallback=()=>{gpu=null;onChange();};
    if(!forceCPU)try{gpu=graphics(lut,otf,fallback);}catch{gpu=null;}
    function paint(vols,az,el,sourceWidth,coarse,done) {
      const request=++version;
      if(cancel!==null){clearTimeout(cancel);cancel=null;}
      const w=coarse?144:Math.min(gpu?512:408,Math.max(252,Math.round(sourceWidth/4)*4)),h=w*3/4;
      const g=geometry(az,el,w,h),step=coarse?1.25:.4;
      if(gpu) {
        try{
          gpu(vols,g,step,surfaces);
          done(surfaces,g,"webgl2",step);
          return;
        }catch{gpu=null;}
      }
      const buffers=vols.map(()=>new ImageData(w,h));
      let first=0,k=0;
      function chunk(){
        if(request!==version)return;
        const start=performance.now();
        while(k<3){
          const end=Math.min(h,first+8);
          cpuLines(vols[k],g,step,lut,otf,buffers[k].data,first,end);
          first=end;
          if(end===h){first=0;k++;}
          if(!coarse&&performance.now()-start>17&&k<3){cancel=setTimeout(chunk,0);return;}
        }
        surfaces.forEach((cv,i)=>{
          cv.width=w;cv.height=h;
          cv.getContext("2d",{alpha:false}).putImageData(buffers[i],0,0);
        });
        done(surfaces,g,"cpu",step);
      }
      chunk();
    }
    return {paint,abort(){version++;if(cancel!==null)clearTimeout(cancel);}};
  }
  window.MatchedRay={renderer,geometry,code};
})();
