(() => {
  "use strict";
  const $=(selector,scope=document)=>scope.querySelector(selector);
  const $$=(selector,scope=document)=>[...scope.querySelectorAll(selector)];
  const root=document.documentElement;
  const tr=(en,zh)=>root.dataset.lang==="en"?en:zh;
  const {methods,clips}=JSON.parse($("#series-data").textContent);
  const order=Object.keys(methods), keys=Object.keys(clips);
  const time=$("#time"), clock=$("#clock"), field=$("#field"), area=$("#locator");
  const reader=$("#reader"), preview=$("#views"), pair=$("#pair");
  const query=new URLSearchParams(location.search);
  const has=(keys,k)=>keys.includes(k);
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const valid=(v,otherwise)=>v!==null && /^\d{1,3}$/.test(v) && +v<=255 ? +v : otherwise;
  const el=(tag,cls="",text)=>{
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(text!==undefined)e.textContent=text;
    return e;
  };
  const button=(cls,text)=>{
    const b=el("button",cls,text);
    b.type="button";
    return b;
  };
  const name=k=>k==="raw"?tr("Raw","含噪输入"):k==="gt"?tr("Reference","无噪参考"):methods[k];
  const frame=t=>tr("Frame "+t,"第 "+t+" 帧");
  const label=(node,text)=>node.setAttribute("aria-label",text);
  const title=(node,text)=>{label(node,text);node.title=text;};
  const press=(node,on)=>node.setAttribute("aria-pressed",String(on));
  const opts=(s,list,caption)=>{
    for(const k of list)s.add(new Option(caption(k),k));
  };
  const start=has(keys,query.get("clip"))?query.get("clip"):"m16";
  const initial=clips[start], requested=initial.frames.indexOf(+query.get("frame"));
  let state={
    key:start, slot:requested<0?2:requested,
    x:valid(query.get("x"),initial.xy[0]), y:valid(query.get("y"),initial.xy[1]),
    method:has(order,query.get("overview"))?query.get("overview"):"ours",
    mode:query.get("view")==="field"?"field":"detail"
  };
  const series=()=>clips[state.key];
  const current=()=>series().frames[state.slot];
  const speed=k=>clips[k].speed+tr(" px/frame"," 像素/帧");
  const conditionName=k=>k.startsWith("m")?speed(k):k.toUpperCase()+" · "+speed(k);
  const coordinate=(x,y)=>"x "+x+" · y "+y;
  const box=()=>[clamp(state.x-24,0,208),clamp(state.y-18,0,220),48,36];
  const region=()=>state.mode==="field"?[0,0,256,256]:box();
  const bounds=()=>{
    const [x,y,w,h]=region();
    return "x "+x+"–"+(x+w-1)+" · y "+y+"–"+(y+h-1);
  };
  let sheets=null, serial=0, timer=null, loading=false, failed=false, nextChoice=start;
  let noticeTimer=null, grip=null, prevFocus=null, probe=null;
  const cache=new Map();
  const tiles=[],thumbs=[];
  const modes=$(".modes");

  function remember(){
    if(!sheets)return;
    const url=new URL(location.href);
    const prefs={lang:root.dataset.lang,theme:root.dataset.theme,clip:state.key,
      frame:String(current()),x:String(state.x),y:String(state.y),overview:state.method,view:state.mode};
    for(const [key,value] of Object.entries(prefs))url.searchParams.set(key,value);
    if(url.href!==location.href){
      try {history.replaceState(null,"",url);} catch {}
    }
  }
  function locale(){
    const dark=root.dataset.theme==="dark";
    document.title=tr("MidSpot · Denoising a moving field","MidSpot · 移动视野中的去噪");
    root.lang=tr("en","zh-CN");
    $('meta[name="theme-color"]').content=dark?"#0e2025":"#ffffff";
    for(const a of $$(".back")){
      a.setAttribute("href","../index.html?lang="+root.dataset.lang+"&theme="+root.dataset.theme+"#motion");
    }
    label($("#home"),tr("Back to MidSpot motion comparison","返回 MidSpot 运动对比"));
    title($("#movie"),tr("Original 100-frame player · 16 pixels per frame","原有 100 帧播放器 · 每帧 16 像素"));
    title($("#lang"),tr("切换为中文","Switch to English"));
    title($("#theme"),tr("Dark theme","深色模式"));
    press($("#theme"),dark);
    title($("#prev"),tr("Previous frame","上一帧"));
    title($("#next"),tr("Next frame","下一帧"));
    title($("#close"),tr("Close comparison","关闭对比"));
    label(clock,tr("Shared frame controls","同步选帧"));
    label(time,tr("Simulation frame","模拟帧号"));
    label($("#method"),tr("Overview image","全景图像"));
    label($("#x"),tr("Column x, 0 through 255","列 x，0 至 255"));
    label($("#y"),tr("Row y, 0 through 255","行 y，0 至 255"));
    label(modes,tr("Comparison area in pixels","对比区域，单位为像素"));
    label($("#film"),tr("Five consecutive frames","连续五帧"));
    label(preview,tr("Same area across all methods","所有方法的同一区域"));
    for(const b of $$(".case"))label(b,conditionName(b.dataset.key));
    for(const opt of $$("#condition option")) opt.text=conditionName(opt.value);
    for(const opt of $$("#method option"))opt.text=name(opt.value);
    for(const tile of tiles)$(".caption",tile).textContent=name(tile.dataset.key);
    playName();
    if(sheets){describe();paint();}
    if(!$("#status").hidden)notice();
  }
  function preference(k,v){
    root.dataset[k]=v;
    try{localStorage.setItem("midspot-"+k,v);}catch{}
    locale();remember();
  }
  $("#lang").onclick=()=>preference("lang",tr("zh","en"));
  $("#theme").onclick=()=>preference("theme",root.dataset.theme==="dark"?"light":"dark");
  for(const a of $$(".back"))a.addEventListener("click",()=>{
    try {localStorage.setItem("midspot-theme",root.dataset.theme);}catch{}
  });

  // Prioritize the central sheet. Keep one previous clip for immediate
  // comparison. A transition commits all five sheets, labels and bounds at once.
  async function loadSet(key) {
    if(cache.has(key)){
      const loaded=cache.get(key);
      cache.delete(key);cache.set(key,loaded);
      return loaded;
    }
    const pending=Promise.all(clips[key].sheets.map(async (src,i)=>{
      const img=new Image();
      img.fetchPriority=i===2?"high":"auto";
      img.src=src;
      await img.decode();
      if(img.naturalWidth!==768||img.naturalHeight!==768)throw Error("Image dimensions");
      return img;
    })).catch(e=>{
      if(cache.get(key)===pending)cache.delete(key);
      throw e;
    });
    cache.set(key,pending);
    if(cache.size>2)cache.delete(cache.keys().next().value);
    return pending;
  }
  function notice(){
    $("#status").hidden=false;
    $("#retry").hidden=!failed;
    $("#message").textContent=conditionName(nextChoice)+(failed?
      tr(" · Could not load all five frames."," · 未能完整载入五帧图像。"):
      tr(" · Loading the five frames…"," · 正在载入五帧图像…"));
  }
  function reflect(){
    if(!$("#condition"))return;
    $("#condition").value=state.key;
    for(const b of $$(".case"))press(b,b.dataset.key===state.key);
  }
  async function openClip(key){
    if(!has(keys,key))return;
    stop();
    const ticket=++serial;
    loading=true;failed=false;nextChoice=key;
    reflect();
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(notice,300);
    $("#status").hidden=true;
    reader.setAttribute("aria-busy","true");
    let result;
    try{
      result=await loadSet(key);
    }catch{
      if(ticket!==serial)return;
      clearTimeout(noticeTimer);
      failed=true;loading=false;notice();
      reader.setAttribute("aria-busy","false");
      return;
    }
    if(ticket!==serial)return;
    clearTimeout(noticeTimer);
    if(sheets){
      const [x,y]=clips[key].xy;
      state={...state,key,slot:2,x,y};
    }
    sheets=result;
    $("#status").hidden=true;
    loading=false;
    reflect();describe();paint();remember();
    root.dataset.ready="true";
    reader.setAttribute("aria-busy","false");
  }
  $("#retry").onclick=()=>openClip(nextChoice);

  function describe(){
    const c=series(), m16=state.key==="m16";
    $("#method").value=state.method;
    $("#setting").textContent=(state.key.startsWith("m")?tr("Setting · ","设定 · "):"")+conditionName(state.key);
    $("#first").textContent=m16?tr("Fig. 2 · i","图 2 · i"):tr("Center","居中");
    $("#second").textContent="ii";
    $("#second").hidden=!m16;
    title($("#first"),m16?tr("Figure 2 region i","图 2 区域 i"):tr("Field center","视野中心"));
    title($("#second"),tr("Figure 2 region ii","图 2 区域 ii"));
    $("#shift").hidden=!c.adjusted;
    $("#time-note").textContent=tr(
      "Clip frames "+c.frames[0]+"–"+c.frames[4]+" map to source frames "+c.source[0]+"–"+c.source[4]+". Frame "+c.center+" is the selected center. Both numberings start at zero.",
      "片段第 "+c.frames[0]+"–"+c.frames[4]+" 帧对应模拟源第 "+c.source[0]+"–"+c.source[4]+" 帧。中心帧为第 "+c.center+" 帧，两种编号均从零开始。");
    $("#areas").textContent=m16?
      tr("The two shortcuts return to regions i and ii of Figure 2. Each window is 48 columns wide and 36 rows high.",
         "两个预设位置对应图 2 的区域 i 和 ii。每个窗口宽 48 列、高 36 行。"):
      tr("The 48 × 36 window starts at the field center.","48 × 36 像素选区的初始位置在视野中心。");
    $("#levels").textContent=tr("Intensity knots ","强度锚点 ")+c.knots.map(n=>Number(n.toPrecision(7))).join(" · ")+
       tr(" map to 0%, 4.5%, 80% and 100% of the palette."," 分别对应色表的 0%、4.5%、80% 和 100%。");
    const [low,high]=c.cut.map(value=>value.toLocaleString("en-US"));
    $("#clip-counts").textContent=tr(
      "Of 327,680 noisy pixels across five frames, "+low+" fall below the lower limit and "+high+" above the upper limit.",
      "五张含噪图像共 327,680 个像素，低于色标下限的有 "+low+" 个，高于上限的有 "+high+" 个。");
    time.min=c.frames[0];time.max=c.frames[4];
    for(const [i,tile]of thumbs.entries()){
      const note=frame(c.frames[i])+(i===2?tr(" · selected center"," · 选定的中心帧"):"");
      $(".number",tile).textContent=c.frames[i];
      title(tile,note+" · "+name(state.method));
      draw($("canvas",tile),state.method,i,[0,0,256,256]);
    }
  }

  function canvas() {
    const cv=el("canvas");
    cv.width=cv.height=256;cv.setAttribute("role","img");
    return cv;
  }
  function picture(){
    const wrap=el("span","image");
    const cross=el("span","cross");
    cross.setAttribute("aria-hidden","true");
    wrap.append(canvas(),cross);
    return wrap;
  }
  function draw(cv,m,slot,[x,y,w,h]){
    const stamp=series().frames[slot], idx=order.indexOf(m);
    const originX=(idx%3)*256+x,originY=Math.floor(idx/3)*256+y;
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
    const ctx=cv.getContext("2d",{alpha:false});
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(sheets[slot],originX,originY,w,h,0,0,w,h);
    cv.dataset.method=m;cv.dataset.frame=stamp;cv.dataset.clip=state.key;
    cv.dataset.x=x;cv.dataset.y=y;
    label(cv,name(m)+" · "+frame(stamp)+" · "+coordinate(x,y)+" · "+w+" × "+h+" px");
  }
  function paint(){
    if(!sheets)return;
    time.value=current();
    $("#prev").disabled=state.slot===0;
    $("#next").disabled=state.slot===4;
    const source=tr("Source ","源帧 ")+series().source[state.slot];
    time.setAttribute("aria-valuetext",frame(current())+" · "+source);
    $("#frame").textContent=frame(current());
    $("#source-time").textContent=source;
    thumbs.forEach((b,i)=>press(b,i===state.slot));
    draw(field,state.method,state.slot,[0,0,256,256]);
    Object.assign(reader.dataset,{frame:current(),clip:state.key,method:state.method});
    spatial();
  }
  function spatial(){
    if(!sheets)return;
    const [x,y]=box(),crop=region();
    const {x:px,y:py}=state;
    if(document.activeElement!==$("#x"))$("#x").value=px;
    if(document.activeElement!==$("#y"))$("#y").value=py;
    $("#box").setAttribute("x",x);$("#box").setAttribute("y",y);
    root.dataset.view=state.mode;
    Object.assign(reader.dataset,{x:px,y:py,mode:state.mode});
    label(area,name(state.method)+" · "+frame(current())+" · "+coordinate(px,py)+tr(". Arrow keys move the window.", "。用方向键移动选区。"));
    press($("#first"),px===series().xy[0]&&py===series().xy[1]);
    press($("#second"),px===88&&py===94);
    for(const b of $$(".modes button"))press(b,b.dataset.view===state.mode);
    for(const tile of tiles){
      const k=tile.dataset.key;
      draw($("canvas",tile),k,state.slot,crop);
      label(tile,tr("Enlarge ","放大")+name(k)+" · "+frame(current())+" · "+bounds());
    }
    for(const pane of $$(".pane",pair))draw($("canvas",pane),$("select",pane).value,state.slot,crop);
    $("#zoom-title").textContent=conditionName(state.key);
    showPoint(probe);
  }
  function showPoint(p){
    probe=p;
    const [a,b,w,h]=region();
    const target=p&&p[0]>=a&&p[1]>=b&&p[0]<a+w&&p[1]<b+h?p:[state.x,state.y];
    const show=!!p||document.activeElement===area||grip!==null;
    root.toggleAttribute("data-probing",show);
    $("#sight").setAttribute("d","M"+(target[0]+.5)+" "+(target[1]+.5)+"m-6 0h4m4 0h4m-6 -6v4m0 4v4");
    root.style.setProperty("--cx",((target[0]-a+.5)/w*100)+"%");
    root.style.setProperty("--cy",((target[1]-b+.5)/h*100)+"%");
    $("#bounds").textContent=show?coordinate(...target):bounds();
    $("#point").textContent=(show?coordinate(...target)+"   /   ":"")+bounds();
  }
  function at(cv,e){
    const rect=cv.getBoundingClientRect();
    const col=Math.floor((e.clientX-rect.left)*cv.width/rect.width);
    const row=Math.floor((e.clientY-rect.top)*cv.height/rect.height);
    return [+cv.dataset.x+clamp(col,0,cv.width-1),+cv.dataset.y+clamp(row,0,cv.height-1)];
  }
  function follow(img){
    const cv=$("canvas",img);
    const show=e=>showPoint(at(cv,e));
    img.addEventListener("pointermove",show);
    img.addEventListener("pointerdown",show);
    img.addEventListener("pointerleave",e=>{
      if(e.pointerType!=="touch"||!pair.open)showPoint(null);
    });
    img.addEventListener("pointercancel",()=>showPoint(null));
  }
  function locate(x,y,persist=true){
    if(!sheets||loading)return;
    stop();probe=null;
    state.x=clamp(Math.round(x),0,255);state.y=clamp(Math.round(y),0,255);
    spatial();
    if(persist)remember();
  }
  function preset(x,y){
    state.mode="detail";locate(x,y);
  }
  area.onpointerdown=e=>{
    if(!sheets||loading||!e.isPrimary||e.button!==0)return;
    e.preventDefault();
    area.focus({preventScroll:true});
    area.setPointerCapture(e.pointerId);
    grip=e.pointerId;
    locate(...at(field,e),false);
  };
  area.onpointermove=e=>{if(grip===e.pointerId)locate(...at(field,e),false);};
  area.onpointerup=e=>{
    if(grip!==e.pointerId)return;
    grip=null;locate(...at(field,e));
  };
  area.onpointercancel=area.onlostpointercapture=()=>{grip=null;showPoint(null);remember();};
  area.onfocus=area.onblur=()=>showPoint(null);
  area.onkeydown=e=>{
    const step=e.shiftKey?8:1;
    const move={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
    if(!move&&e.key!=="Home")return;
    e.preventDefault();e.stopPropagation();
    if(move)locate(state.x+move[0],state.y+move[1]);
    else locate(...series().xy);
  };
  for(const k of ["x","y"]){
    const input=$("#"+k);
    const edit=(save)=>{
      const v=input.valueAsNumber;
      if(Number.isFinite(v)&&(save||input.validity.valid)){
        locate(k==="x"?v:state.x,k==="y"?v:state.y,save);
      }
      if(save){input.value=state[k];remember();}
    };
    input.oninput=()=>edit(false);
    input.onchange=input.onblur=()=>edit(true);
    input.onkeydown=e=>{if(e.key==="Enter")input.blur();};
  }
  $("#first").onclick=()=>preset(...series().xy);
  $("#second").onclick=()=>preset(88,94);
  for(const b of $$("[data-view]",modes)){
    b.onclick=()=>{
      stop();probe=null;
      state.mode=b.dataset.view;spatial();remember();
    };
  }
  $("#method").onchange=e=>{
    stop();state.method=e.target.value;describe();paint();remember();
  };

  function playName(){
    press($("#play"),timer!==null);
    title($("#play"),timer!==null?tr("Pause","暂停"):tr("Play slowly","慢放"));
  }
  function stop(){
    if(timer!==null){
      clearInterval(timer);timer=null;playName();
      $("#stamp").setAttribute("aria-live","polite");remember();
    }
  }
  function seek(i){
    if(!sheets||loading||i<0||i>4)return;
    stop();state.slot=i;paint();remember();
  }
  function play(){
    if(timer!==null)return stop();
    if(!sheets||loading)return;
    if(state.slot===4){state.slot=0;paint();}
    $("#stamp").setAttribute("aria-live","off");
    timer=setInterval(()=>{
      state.slot++;paint();
      if(state.slot===4)stop();
    },480);
    playName();
  }
  time.oninput=()=>{if(loading){time.value=current();return;}seek(series().frames.indexOf(time.valueAsNumber));};
  $("#play").onclick=play;
  $("#prev").onclick=()=>seek(state.slot-1);
  $("#next").onclick=()=>seek(state.slot+1);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  addEventListener("pagehide",stop);
  document.addEventListener("keydown",e=>{
    if(!sheets||e.ctrlKey||e.altKey||e.metaKey||e.target.closest("select,summary,input[type=number]"))return;
    if(e.key===" "&&(e.target===time||e.target===document.body)){
      e.preventDefault();if(!e.repeat)play();return;
    }
    if(e.target===time)return;
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      e.preventDefault();
      seek(state.slot+(e.key==="ArrowRight"?1:-1));
      if(e.target.closest(".thumb"))thumbs[state.slot].focus({preventScroll:true});
    }
  });

  function enlarge(tile){
    if(loading||!sheets||pair.open)return;
    stop();probe=null;prevFocus=tile;
    const m=tile.dataset.key;
    const selection=m==="ours"||m==="gt"?["ours","gt"]:[m,"ours"];
    for(const [i,k] of selection.entries()){
      const pane=el("div","pane"),pick=el("select"),img=picture();
      label(pick,i?tr("Second image","第二幅图"):tr("First image","第一幅图"));
      opts(pick,order,name);
      pick.value=k;
      pick.onchange=()=>{
        pick.dataset.method=pick.value;
        draw($("canvas",pane),pick.value,state.slot,region());
      };
      pane.append(pick,img);follow(img);
      $("#panes").append(pane);
      pick.onchange();
    }
    $("#clock-home").style.minHeight=clock.getBoundingClientRect().height+"px";
    $("#tools").style.minHeight=$("#tools").getBoundingClientRect().height+"px";
    $("#zoom-tools").append(modes,clock);
    showPoint(null);
    pair.showModal();
    $("#close").focus({preventScroll:true});
  }
  $("#close").onclick=()=>pair.close();
  pair.addEventListener("click",e=>{if(e.target===pair)pair.close();});
  pair.addEventListener("close",()=>{
    stop();
    $("#clock-home").append(clock);$("#tools").prepend(modes);
    $("#clock-home").style.removeProperty("min-height");
    $("#tools").style.removeProperty("min-height");
    $("#panes").replaceChildren();
    prevFocus?.focus({preventScroll:true});
    prevFocus=null;
    showPoint(null);
  });

  function create(){
    opts($("#method"),order,name);
    if($("#condition")){
      opts($("#condition"),keys,conditionName);
      $("#condition").onchange=e=>openClip(e.target.value);
      for(const key of keys){
        const primary=key.startsWith("m");
        const b=button("case",primary?String(clips[key].speed):key.toUpperCase());
        b.dataset.key=key;
        b.onclick=()=>openClip(key);
        $(primary?"#speed":"#extra").append(b);
      }
    }
    for(const key of order){
      const tile=button("tile");
      tile.dataset.key=key;
      tile.setAttribute("aria-haspopup","dialog");
      const img=picture();
      tile.append(img,el("span","caption",name(key)));
      follow(img);
      tile.onclick=()=>enlarge(tile);
      preview.append(tile);
      tiles.push(tile);
    }
    for(let i=0;i<5;i++){
      const thumb=button("thumb");
      thumb.dataset.slot=String(i);
      thumb.append(canvas(),el("span","number"));
      thumb.onclick=()=>seek(i);
      $("#film").append(thumb);
      thumbs.push(thumb);
    }
    locale();
    $("#frame").textContent=frame(current());
    $("#source-time").textContent=tr("Source ","源帧 ")+series().source[state.slot];
    $("#method").value=state.method;
    openClip(start);
  }
  create();
})();
