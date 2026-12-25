(() => {
  "use strict";
  const $=(q,node=document)=>node.querySelector(q);
  const $$=(q,node=document)=>[...node.querySelectorAll(q)];
  const model=JSON.parse($("#record").textContent);
  const root=document.documentElement;
  const tr=(en,zh)=>root.dataset.lang==="en"?en:zh;
  const R=window.MatchedRay;
  const count=256*256*48;
  const lut=Uint8Array.from(model.palette);
  const query=new URLSearchParams(location.search);
  const choices=["raw","support","deepsemi","deepinterp","fast","srdtrans","deepcad"];
  const methods=[...choices,"ours","gt"];
  const spacing=[13,17,19];
  const initial=spacing.includes(+query.get("site"))?+query.get("site"):17;
  const clamp=(n,max)=>Math.max(0,Math.min(max,Math.round(n)));
  const int=(k,def,max)=>query.has(k)&&/^\d+$/.test(query.get(k))?clamp(+query.get(k),max):def;
  const label=(e,name)=>e.setAttribute("aria-label",name);
  const press=(e,on)=>e.setAttribute("aria-pressed",String(on));
  const elem=(tag,cls="",text)=>{
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(text!==undefined)e.textContent=text;
    return e;
  };
  const button=(cls,title)=>{
    const b=elem("button",cls,title);b.type="button";return b;
  };
  const svg=(tag,attrs={})=>{
    const e=document.createElementNS("http://www.w3.org/2000/svg",tag);
    for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);
    return e;
  };
  const name=k=>k==="gt"?tr("Higher power","高功率参考"):k==="raw"?tr("Low power","低功率输入"):model.volumes[k].name;
  const site=()=>model.sites[state.site];
  const state={site:initial,az:19,el:35,full:query.get("view")==="full",guides:true,
    method:choices.includes(query.get("method"))?query.get("method"):"deepinterp",all:false};
  const arms=()=>[state.method,"ours","gt"];
  const position=()=> "x "+state.x+" · y "+state.y+" · z "+state.z;
  const viewport=$("#workspace"), modal=$("#zoom");
  const local={ray:[],xy:[],xz:[]};
  const pending=new Map();
  const cached=new Map();
  let data=null,loading=false,error=false,request=0,wanted=state.method;
  let engine=null,frame=null,raf=0,finish=0,slide=null,spin=null,focus=null;
  const forceCPU=query.get("renderer")==="cpu";

  function remember() {
    const url=new URL(location.href);
    for(const [k,v]of Object.entries({lang:root.dataset.lang,theme:root.dataset.theme,
      method:state.method,site:state.site,view:state.full?"full":"detail",z:state.z,y:state.y,x:state.x})){
      url.searchParams.set(k,String(v));
    }
    for (const [k,off,max] of [["x",20,214],["y",11,233],["z",9,32]]){
      const field=k+"0";
      if(!state.full && state.origin[k]!==clamp(state[k]-off,max))url.searchParams.set(field,String(state.origin[k]));
      else url.searchParams.delete(field);
    }
    if(url.href!==location.href)try{history.replaceState(null,"",url)}catch{}
  }
  function preference(k,v){
    root.dataset[k]=v;
    try{localStorage.setItem("midspot-"+k,v)}catch{}
    text();remember();
  }
  function describeNavigation(){
    const lang=root.dataset.lang,dark=root.dataset.theme==="dark";
    const search="?lang="+lang+(dark?"&theme=dark":"");
    root.lang=tr("en","zh-CN");
    $("#previous").setAttribute("href","../"+search);
    $("#home").setAttribute("href","../../index.html"+search+"#volume");
    $("#theme").setAttribute("aria-pressed",String(dark));
    $('meta[name="theme-color"]').content=dark?"#0e2025":"#ffffff";
    document.title=tr("MidSpot · Nuclear pairs in depth","MidSpot · 沿深度观察相邻细胞核");
    label($("#home"),tr("Back to MidSpot volume images","返回 MidSpot 体积图像"));
    label($("#theme"),tr("Dark theme","深色模式"));
    label($("#lang"),tr("切换为中文","Switch to English"));
    label($("#method"),tr("Comparison volume","选择对照体积"));
    label($("#z"),tr("XY section, depth z","XY 切面的深度 z"));
    label($("#y"),tr("XZ section, row y","XZ 切面的行号 y"));
    label($("#close"),tr("Close","关闭"));
    label($(".modes"),tr("Section field of view","切面视野"));
    for(const opt of $$("#method option"))opt.text=name(opt.value);
    for(const b of $$("[data-site]")){
      const k=b.dataset.site;
      label(b,tr("Go to the "+k+"-pixel pair","定位到间距 "+k+" 像素的一对亮点"));
    }
  }
  function text(){
    describeNavigation();
    if(loading||error)notice();
    captions();
    if(data){updateGuides();drawTable();}
    if(focus)zoomTitle();
  }
  $("#lang").onclick=()=>preference("lang",tr("zh","en"));
  $("#theme").onclick=()=>preference("theme",root.dataset.theme==="dark"?"light":"dark");
  $("#home").onclick=()=>{try{localStorage.setItem("midspot-theme",root.dataset.theme)}catch{}};

  // The files contain only byte-shuffled IEEE-754 data. Deflate and optional
  // dictionary indexing are reversible. No intensity conversion occurs here.
  function binary(key){
    const rec=model.volumes[key];
    return new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src=rec.url;
      script.async=true;
      script.onload=()=>{
        const b64=script.volumeBytes;
        delete script.volumeBytes;script.remove();
        if(!b64){reject(Error("Empty volume"));return}
        resolve(b64);
      };
      script.onerror=()=>{script.remove();reject(Error("Missing volume"))};
      document.head.append(script);
    });
  }
  function unshuffle(source,offset,n,lanes){
    const a=new Uint32Array(n);
    for(let j=0;j<lanes;j++){
      const pos=offset+j*n;
      for(let i=0;i<n;i++)a[i]|=source[pos+i]<<(8*j);
    }
    return a;
  }
  async function decode(key){
    const rec=model.volumes[key];
    const s=await binary(key);
    const payload=Uint8Array.fromBase64?Uint8Array.fromBase64(s):(()=>{
      const text=atob(s),a=new Uint8Array(text.length);
      for(let i=0;i<a.length;i++)a[i]=text.charCodeAt(i);
      return a;
    })();
    if(payload.length!==rec.bytes)throw Error("Wrong compressed length");
    const stream=new Blob([payload]).stream().pipeThrough(new DecompressionStream("deflate"));
    const unpacked=new Uint8Array(await new Response(stream).arrayBuffer());
    const n=rec.dictionary;
    if(unpacked.length!==4*n+count*rec.lanes)throw Error("Wrong volume length");
    const raw=unshuffle(unpacked,n*4,count,rec.lanes);
    if(n){
      const lut=unshuffle(unpacked,0,n,4);
      for(let i=1;i<n;i++)lut[i]=(lut[i]+lut[i-1])>>>0;
      for(let j=0;j<count;j++){
        if(raw[j]>=n)throw Error("Bad dictionary entry");
        raw[j]=lut[raw[j]];
      }
    }
    if(new Uint8Array(new Uint16Array([1]).buffer)[0]!==1)throw Error("Little-endian browser required");
    if(globalThis.crypto?.subtle){
      const sha=await crypto.subtle.digest("SHA-256",raw);
      const hex=[...new Uint8Array(sha)].map(x=>x.toString(16).padStart(2,"0")).join("");
      if(hex!==rec.sha256)throw Error("Voxel integrity error");
    }
    return new Float32Array(raw.buffer);
  }
  function getVolume(k){
    if(cached.has(k))return Promise.resolve(cached.get(k));
    if(pending.has(k))return pending.get(k);
    const job=decode(k).then(buffer=>{
      cached.set(k,buffer);return buffer;
    }).finally(()=>pending.delete(k));
    pending.set(k,job);return job;
  }
  function notice(){
    $("#status").hidden=false;
    $("#retry").hidden=!error;
    $("#message").textContent=error?
      (data?tr("Could not open ","未能载入 ")+name(wanted):tr("The three volumes could not be loaded and verified.","未能完整载入并核验三个体积。")):
      data?tr("Opening ","正在载入 ")+name(wanted)+"…":
      tr("Opening three lossless volumes","正在载入三个无损体积")+" · "+
        ([wanted,"ours","gt"].reduce((total,k)=>total+model.volumes[k].size,0)/1e6).toFixed(1)+" MB…";
  }
  async function load(key){
    const ticket=++request;
    wanted=key;loading=true;error=false;
    viewport.setAttribute("aria-busy","true");
    if(data)$("#method").value=state.method;
    notice();
    let group;
    try{
      group=await Promise.all([key,"ours","gt"].map(getVolume));
    }catch(err){
      if(ticket===request){
        loading=false;error=true;notice();viewport.setAttribute("aria-busy","false");
      }
      return;
    }
    if(ticket!==request)return;
    // Keep at most the active three plus one recent comparator on the CPU.
    for(const k of cached.keys()){
      if(cached.size<=4)break;
      if(![key,"ours","gt"].includes(k))cached.delete(k);
    }
    state.method=key;data=group;loading=false;
    $("#method").value=key;
    $("#status").hidden=true;
    if(!$("#camera-row #status"))$("#camera-row").prepend($("#status"));
    root.dataset.loaded="true";
    viewport.dataset.method=key;
    viewport.setAttribute("aria-busy","false");
    engine.abort();
    updateCuts();drawTable();remember();
    // Render all three before replacing a previous triplet.
    render(true);
    refine();
  }
  $("#method").onchange=e=>load(e.target.value);
  $("#retry").onclick=()=>load(wanted);

  function surface(kind,index,large=false){
    const wrap=elem("div","surface "+kind);
    const cv=elem("canvas");
    cv.tabIndex=0;cv.setAttribute("role","img");cv.dataset.kind=kind;
    const guide=svg("svg",{class:"guides","aria-hidden":"true"});
    const node={wrap,cv,guide,index,kind,large};
    wrap.append(cv,guide);
    if(!large){
      const expand=button("expand");
      const pic=svg("svg",{width:17,height:17,viewBox:"0 0 20 20","aria-hidden":"true"});
      pic.append(svg("path",{d:"M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"}));
      expand.append(pic);node.expand=expand;
      expand.onclick=()=>open(kind,index,expand);
      wrap.append(expand);
    }
    cv.addEventListener("keydown",e=>{
      if(e.ctrlKey||e.altKey||e.metaKey)return;
      if(e.key==="Enter"&&!large){e.preventDefault();open(kind,index,cv);return}
      if(!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home"].includes(e.key))return;
      e.preventDefault();
      if(e.key==="Home"){
        if(kind==="ray")reset();else choose(state.site);
        return;
      }
      const dx=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0;
      const dy=e.key==="ArrowDown"?1:e.key==="ArrowUp"?-1:0;
      if(kind==="ray")turn(state.az+dx*5,state.el-dy*5);
      else adjust(state.x+dx, state.y+(kind==="xy"?dy:0), state.z+(kind==="xz"?dy:0));
    });
    if(kind==="ray")orbit(node);else pick(node);
    return node;
  }
  function caption(node){
    const arm=arms()[node.index];
    const part=node.kind==="ray"?"3D":node.kind.toUpperCase();
    const suffix=node.kind==="ray"?tr("Drag or use arrow keys to rotate.","拖动或按方向键旋转。"):
      position()+tr(". Arrow keys move the intersection.","。方向键可移动交点。");
    const title=name(arm)+" · "+part;
    label(node.cv,title+" · "+suffix);
    if(node.expand){
      const s=tr("Enlarge ","放大 ")+title;
      label(node.expand,s);node.expand.title=s;
    }
  }
  function captions(){
    for(const kind of ["ray","xy","xz"])local[kind].forEach((a,i)=>{
      caption(a);
      if(a.legend){
        a.legend.textContent=name(arms()[i]);
        a.legend.parentElement.dataset.method=arms()[i];
      }
    });
  }

  // A single orthographic camera faces every stack. Only the ray integral
  // responds to rotation. Neither the slice data nor the site measurements move.
  function orbit(node){
    const cv=node.cv;
    cv.onpointerdown=e=>{
      if(!data||!e.isPrimary||e.button!==0)return;
      e.preventDefault();cv.focus({preventScroll:true});
      const r=cv.getBoundingClientRect();
      spin={id:e.pointerId,x:e.clientX,y:e.clientY,az:state.az,el:state.el,w:r.width,h:r.height};
      cv.setPointerCapture(e.pointerId);
      root.setAttribute("data-dragging","");
    };
    cv.onpointermove=e=>{
      if(!spin||spin.id!==e.pointerId)return;
      turn(spin.az+(e.clientX-spin.x)*160/spin.w,spin.el-(e.clientY-spin.y)*110/spin.h,true);
    };
    function end(e){
      if(!spin||spin.id!==e.pointerId)return;
      spin=null;root.removeAttribute("data-dragging");refine();
    }
    cv.onpointerup=end;cv.onpointercancel=end;cv.onlostpointercapture=end;
  }
  function turn(az,el,drag=false){
    state.az=((az+180)%360+360)%360-180;
    state.el=Math.max(-90,Math.min(90,el));
    clearTimeout(finish);
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;render(true)});
    if(!drag)refine();
  }
  function reset(){turn(19,35);}
  $("#top").onclick=()=>turn(0,90);
  $("#side").onclick=()=>turn(0,0);
  $("#reset").onclick=reset;
  $("#guides").onchange=e=>{state.guides=e.target.checked;updateGuides();};
  function refine(){
    clearTimeout(finish);
    finish=setTimeout(()=>{if(!spin)render(false)},130);
  }
  function render(coarse){
    if(!data)return;
    const big=focus?.kind==="ray";
    const w=big?512:local.ray[0].wrap.getBoundingClientRect().width*Math.min(devicePixelRatio,1.6);
    viewport.dataset.quality="updating";
    engine.paint(data,state.az,state.el,w,coarse,(surfaces,g,backend,step)=>{
      frame={surfaces,g,backend};
      local.ray.forEach(node=>paintRay(node));
      if(focus?.kind==="ray")paintRay(focus.node);
      viewport.dataset.backend=backend;
      viewport.dataset.az=String(g.az);viewport.dataset.el=String(g.el);
      viewport.dataset.step=String(step);
      viewport.dataset.quality=coarse?"preview":"final";
      root.dataset.ready="true";
      updateGuides();
    });
  }
  function paintRay(node){
    const {cv,index}=node;
    const surface=frame.surfaces[index];
    cv.width=surface.width;cv.height=surface.height;
    cv.getContext("2d",{alpha:false}).drawImage(surface,0,0);
    cv.dataset.method=arms()[index];
    caption(node);
  }
  function rayGuide(node){
    const g=frame.g,guide=node.guide;
    guide.setAttribute("viewBox","0 0 "+g.width+" "+g.height);
    guide.replaceChildren();
    if(!state.guides)return;
    const b=detailBox();
    const corners=[[b.x-.5,b.y-.5],[b.x+41.5,b.y-.5],[b.x+41.5,b.y+22.5],[b.x-.5,b.y+22.5]]
      .map(([x,y])=>g.project(x,y,state.z));
    const coords=corners.map(p=>p.join(",")).join(" ");
    const box=svg("polygon",{points:coords,class:"target"});
    const outline=svg("polygon",{points:coords,class:"shadow"});
    const [x,y]=g.project(state.x,state.y,state.z);
    const point=svg("circle",{cx:x,cy:y,r:2.3*g.width/360,class:"point"});
    guide.append(outline,box,point);
  }

  // Positions are integer voxel centers, with x fastest. XZ retains all source
  // rows in its canvas. The nominal z pitch changes only the display height.
  function setBounds(){
    state.origin={x:clamp(state.x-20,214),y:clamp(state.y-11,233),z:clamp(state.z-9,32)};
  }
  function detailBox(){return state.origin;}
  function box(kind){
    if(state.full)return [0,0,256,kind==="xy"?256:48];
    const p=detailBox();
    return [p.x,kind==="xy"?p.y:p.z,42,kind==="xy"?23:16];
  }
  function adjust(x,y,z,persist=true){
    state.x=clamp(x,255);state.y=clamp(y,255);state.z=clamp(z,47);
    const p=state.origin;
    for(const [axis,n,c,max]of [["x",42,20,214],["y",23,11,233],["z",16,9,32]]){
      const a=state[axis];
      if(state.full||a<p[axis]||a>=p[axis]+n)p[axis]=clamp(a-c,max);
    }
    if(data)updateCuts();
    if(persist)remember();
  }
  function choose(id){
    state.site=id;
    if(data)state.full=false;
    [state.z,state.y,,state.x]=site().point;
    setBounds();
    if(data){updateCuts();drawTable();remember();}
  }
  for(const btn of $$("#sites button"))btn.onclick=()=>choose(+btn.dataset.site);
  for(const axis of ["y","z"]){
    const range=$("#"+axis);
    range.oninput=()=>{
      const n=range.valueAsNumber;
      adjust(state.x,axis==="y"?n:state.y,axis==="z"?n:state.z,false);
    };
    range.onchange=remember;
  }
  $("#locate").onclick=()=>{
    state.full=false;choose(state.site);
    $("#slices").scrollIntoView({block:"start",behavior:"instant"});$("#z").focus({preventScroll:true});
  };
  for(const id of ["detail","full"])$("#"+id).onclick=()=>{
    if(!data)return;
    state.full=id==="full";
    if(!state.full)setBounds();
    updateCuts();remember();
  };
  function pick(node){
    const {cv,kind}=node;
    function positionAt(e){
      const b=cv.getBoundingClientRect();
      const [x,y,w,h]=slide.rect;
      const X=x+Math.max(0,Math.min(w-1,Math.floor(w*(e.clientX-b.left)/b.width)));
      const Y=y+Math.max(0,Math.min(h-1,Math.floor(h*(e.clientY-b.top)/b.height)));
      adjust(X,kind==="xy"?Y:state.y,kind==="xz"?Y:state.z,false);
    }
    cv.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||!data)return;
      e.preventDefault();cv.focus({preventScroll:true});
      cv.setPointerCapture(e.pointerId);slide={id:e.pointerId,rect:box(kind)};positionAt(e);
    };
    cv.onpointermove=e=>{if(slide?.id===e.pointerId)positionAt(e)};
    cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{
      if(slide?.id===e.pointerId){slide=null;remember();}
    };
  }
  function paintCut(node){
    const {cv,index,kind}=node;
    const [x,y,w,h]=box(kind);
    const levels=data[index];
    const xy=kind==="xy";
    const id=[arms()[index],kind,xy?state.z:state.y,x,y,w,h].join("/");
    if(node.raster===id){caption(node);cutGuide(node);return;}
    node.raster=id;
    cv.width=w;cv.height=h;
    const ctx=cv.getContext("2d",{alpha:false});
    ctx.imageSmoothingEnabled=false;
    const image=ctx.createImageData(w,h),buf=image.data;
    for(let j=0,i=0;j<h;j++){
      const first=xy?(state.z*256+y+j)*256+x:((y+j)*256+state.y)*256+x;
      for(let col=0;col<w;col++){
        const code=3*R.code(levels[first+col]);
        buf[i++]=lut[code];buf[i++]=lut[code+1];buf[i++]=lut[code+2];buf[i++]=255;
      }
    }
    ctx.putImageData(image,0,0);
    Object.assign(cv.dataset,{method:arms()[index],x,y,plane:xy?state.z:state.y});
    node.wrap.style.setProperty("--ratio",String(w/(h*(xy?1:1.5))));
    caption(node);
    cutGuide(node);
  }
  function cutGuide(node){
    const {guide,kind}=node;
    const [x,y,w,h]=box(kind),xy=kind==="xy",r=xy?1:1.5;
    guide.setAttribute("viewBox","0 0 "+w+" "+h*r);
    guide.replaceChildren();
    if(!state.guides)return;
    const mark=(x1,y1,x2,y2,cls)=>guide.append(svg("line",{x1,y1,x2,y2,class:cls}));
    const cur=(state.x-x+.5),row=((xy?state.y:state.z)-y+.5)*r;
    const span=w*.041;
    mark(0,row,span,row,"edge");mark(w-span,row,w,row,"edge");
    mark(cur,h*r,cur,h*r-span,"edge");
    const [sz,sy,L,M,R]=site().point;
    const inPlane=xy?Math.abs(state.z-sz)<=1&&sy>=y&&sy<y+h:
      state.y===sy&&sz>=y&&sz<y+h;
    if(inPlane)for(const sample of [L,M,R]){
      const col=sample-x+.5;
      if(col>0&&col<w)mark(col,0,col,span,"aperture");
    }
    if(state.full){
      const o=detailBox();
      const rect=svg("rect",{x:o.x,y:(xy?o.y:o.z)*r,width:42,height:(xy?23:16)*r,class:"target"});
      guide.append(rect);
    }
  }
  function updateGuides(){
    root.toggleAttribute("data-guides",state.guides);
    if(frame){
      for(const n of local.ray)rayGuide(n);
      const angle=v=>Math.round(v)+"°";
      $("#angles").textContent=angle(frame.g.az)+" / "+angle(frame.g.el);
      const angles=tr("Azimuth ","方位角 ")+angle(frame.g.az)+tr(", elevation ","，仰角 ")+angle(frame.g.el);
      label($("#angles"),angles);$("#angles").title=angles;
      $("#engine").textContent=tr("Renderer · ","渲染方式 · ")+(frame.backend==="cpu"?tr("CPU ray casting","CPU 光线投射"):"WebGL 2");
    }
    for(const kind of ["xy","xz"])local[kind].forEach(cutGuide);
    if(focus&&frame){
      if(focus.kind==="ray")rayGuide(focus.node);else cutGuide(focus.node);
    }
  }
  function updateCuts(){
    root.dataset.view=state.full?"full":"detail";
    press($("#full"),state.full);press($("#detail"),!state.full);
    const [x,y,w,h]=box("xy"),[,z,,depth]=box("xz");
    for(const k of ["y","z"]){
      $("#"+k).value=String(state[k]);
      $("#"+k+"-now").textContent=String(state[k]);
    }
    for(const b of $$("#sites button"))press(b,+b.dataset.site===state.site);
    Object.assign(viewport.dataset,{site:state.site,x:state.x,y:state.y,z:state.z});
    for(const type of ["xy","xz"])local[type].forEach(paintCut);
    if(focus&&focus.kind!=="ray")paintCut(focus.node);
    captions();updateGuides();
    $("#cursor").textContent=position();
    const ruler=state.full?40:8;
    $(".ruler i").style.setProperty("--span",String(ruler/w));
    $(".ruler span").textContent=ruler+" px";
    $("#cut-caption").textContent="x "+x+"–"+(x+w-1)+"   y "+y+"–"+(y+h-1)+"   z "+z+"–"+(z+depth-1)+
      tr("  ·  Nominal z pitch 1.5×","  ·  标称层距为横向采样的 1.5 倍");
    if(focus)zoomTitle();
  }

  function drawTable(){
    const {point:[z,y,l,m,r],measurements}=site();
    $("#measure-site").textContent=state.site+" px";
    $("#measure-text").textContent=tr(
      "Row "+y+" · x = "+[l,m,r].join(", ")+". Dip is the weaker flank minus the middle. Error is the absolute difference from the reference median, in the same intensity units.",
      "固定行 y = "+y+"，三列 x = "+[l,m,r].join("、")+"。谷深为两侧较弱值减去中点值。误差是与参考谷深中位数的绝对差，单位与强度相同。");
    const heads=[tr("Signal","信号"),"z"+(z-1),"z"+z,"z"+(z+1),tr("Median","中位数"),tr("Error","误差")];
    $("#dip-head").replaceChildren(...heads.map(s=>{
      const h=elem("th","",s);h.scope="col";return h;
    }));
    const fmt=x=>x.toFixed(2).replace("-","−");
    const rows=(state.all?methods:arms()).map(k=>{
      const row=elem("tr");row.dataset.method=k;
      const h=elem("th","",name(k));h.scope="row";row.append(h);
      const val=measurements[k];
      for(const value of [...val.planes,val.median,val.error]){
        row.append(elem("td","",fmt(value)));
      }
      return row;
    });
    $("#dip-table tbody").replaceChildren(...rows);
    $("#more").textContent=state.all?tr("Show selected three","只看当前三项"):tr("Show all methods","查看全部方法");
    $("#more").setAttribute("aria-expanded",String(state.all));
    $("#locate").textContent=tr("Show this pair","定位到这对亮点");
  }
  $("#more").onclick=()=>{state.all=!state.all;drawTable();};
  function zoomTitle(){
    const {kind,index}=focus;
    $("#zoom-label").textContent=(kind==="ray"?"3D":kind.toUpperCase())+" · "+
      (kind==="ray"?tr("Shared camera","共同视角"):position());
    for(const [i,b]of $$("#zoom-picks button").entries()) {
      b.textContent=name(arms()[i]);b.dataset.method=arms()[i];press(b,i===index);
    }
  }
  function switchPane(i){
    focus.index=i;focus.node.index=i;
    if(focus.kind==="ray"){
      paintRay(focus.node);rayGuide(focus.node);
    } else paintCut(focus.node);
    zoomTitle();
  }
  function open(kind,index,opener){
    if(!data||!frame||modal.open)return;
    const node=surface(kind,index,true);
    focus={kind,index,node,opener};
    $("#zoom-stage").replaceChildren(node.wrap);
    modal.dataset.kind=kind;
    const tools=kind==="ray"?$("#camera-tools"):$("#cut-tools");
    const slot=elem("div","tool-slot");
    slot.style.height=tools.getBoundingClientRect().height+"px";
    tools.before(slot);$("#zoom-tools").append(tools);
    switchPane(index);
    modal.showModal();
    $("#close").focus({preventScroll:true});
    if(kind==="ray")refine();
  }
  $("#close").onclick=()=>modal.close();
  modal.addEventListener("click",e=>{if(e.target===modal)modal.close()});
  modal.addEventListener("close",()=>{
    const {kind,opener}=focus;
    $(".tool-slot").replaceWith($("#zoom-tools").firstElementChild);
    $("#zoom-stage").replaceChildren();
    focus=null;
    opener.focus({preventScroll:true});
    if(kind==="ray")refine();
  });

  for(const choice of choices)$("#method").add(new Option(name(choice),choice));
  for(let i=0;i<3;i++){
    const main=surface("ray",i);
    local.ray.push(main);
    $("#volumes").append(main.wrap);
    for(const plane of ["xy","xz"]) {
      const tile=surface(plane,i);
      const cell=elem("div","cell");
      // A header button leaves all native pixels visible and selectable.
      const heading=tile.expand;
      heading.className="slice-head";
      const axisLabel=elem("span","axis-name",plane.toUpperCase());
      axisLabel.append($("svg",heading));
      tile.legend=elem("span","method-name");
      heading.append(axisLabel,tile.legend);
      cell.append(heading,tile.wrap);
      local[plane].push(tile);
      $("#"+plane).append(cell);
    }
    const pick=button("pick");
    pick.onclick=()=>switchPane(i);
    $("#zoom-picks").append(pick);
  }
  $("#method").value=state.method;
  choose(state.site);
  state.x=int("x",state.x,255);state.y=int("y",state.y,255);state.z=int("z",state.z,47);
  setBounds();
  if(!state.full)for(const [k,n,max]of [["x",42,214],["y",23,233],["z",16,32]]){
    const first=int(k+"0",state.origin[k],max);
    if(first<=state[k]&&state[k]<first+n)state.origin[k]=first;
  }
  text();
  engine=R.renderer(lut,model.opacity,()=>{if(data)render(false)},forceCPU);
  window.addEventListener("resize",()=>{if(data)refine()});
  load(state.method);
})();
