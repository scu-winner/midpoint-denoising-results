(() => {
  "use strict";
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const root = document.documentElement;
  const tr = (en, zh) => root.dataset.lang === "en" ? en : zh;
  const data = JSON.parse($("#measurements").textContent);
  const {frames, ms, peaks, controls, series} = data;
  // "ours" is the persistent slot in every selector. Resolve it to one of
  // the two genuine stored streams, with a common camera and comparator.
  const methods = Object.keys(series);
  const sources = {...series, network:data.network};
  const order = Object.keys(sources);
  const last = frames.length-1;
  const center = frames.indexOf(data.center);
  const params = new URLSearchParams(location.search);
  const requested = frames.indexOf(Number(params.get("frame")));
  const clock = $("#clock"), plot = $("#plot"), dialog = $("#zoom");
  const images = new Map(), fields = [], peakButtons = [], options = [];
  const SIZE = 96;

  let readout = params.get("readout")==="network" ? "network" : "gate";
  const source = k => k==="ours" && readout==="network" ? "network" : k;
  const signal = k => sources[source(k)].values;
  let pinned = requested < 0 ? center : requested;
  let shown = pinned;
  let method = methods.includes(params.get("method")) ? params.get("method") : "ours";
  let comparator = controls.includes(method) ? method :
    controls.includes(params.get("control")) ? params.get("control") : data.selected;
  let timer = null, preview = false, drag = null, ready = false, failed = false;
  let geometry = null, opener = null;

  const num = n => n.toLocaleString("en-US");
  const frameLabel = i => tr("Frame "+num(frames[i]),"第 "+num(frames[i])+" 帧");
  const timestamp = i => (i < center ? "−" : i > center ? "+" : "") +
    (i === center ? "0" : Math.abs(ms[i]).toFixed(3))+" ms";
  const peakName = peak => tr("Spike "+peak.rank,"第 "+peak.rank+" 次放电");
  function name(key) {
    if (key==="raw") return tr("Raw","原始观测");
    if (key==="ours") return readout==="gate"
      ? tr("MidSpot + event gate","MidSpot + 事件门控")
      : tr("MidSpot before readout","MidSpot 读出前");
    return sources[key].name;
  }
  const phrase = (key, i) => name(key)+" · "+frameLabel(i)+" · "+timestamp(i);
  const el = (tag, cls = "", text) => {
    const node=document.createElement(tag);
    if (cls) node.className=cls;
    if (text !== undefined) node.textContent=text;
    return node;
  };
  const label = (node, value) => node.setAttribute("aria-label",value);
  const annotate = (node, value) => {label(node,value); node.title=value;};
  const button = (cls, value) => {
    const b=el("button",cls,value);
    b.type="button";
    return b;
  };
  const press = (node, value) => node.setAttribute("aria-pressed",String(value));
  function svg(type, attributes) {
    const item=document.createElementNS("http://www.w3.org/2000/svg",type);
    for (const [k,v] of Object.entries(attributes)) item.setAttribute(k,String(v));
    return item;
  }
  const tone = key => key === "raw" || key === "ours" ? key : "control";

  function save() {
    if (!ready) return;
    const url = new URL(location.href);
    const p=url.searchParams;
    p.set("lang",root.dataset.lang);
    p.set("theme",root.dataset.theme);
    p.set("frame",String(frames[pinned]));
    p.set("method",method);
    p.set("readout",readout);
    if (controls.length>1) p.set("control",comparator);
    else p.delete("control");
    // The file-only version also works when the browser disallows history changes.
    if (url.href!==location.href) {
      try {history.replaceState(null,"",url);} catch {}
    }
  }

  function stageLabels() {
    root.dataset.readout=readout;
    for (const r of $$('input[name="stage"]')) r.checked=r.value===readout;
    for (const opt of [...options, ...$$("#pair option")]) opt.text=name(opt.value);
    for (const [i,pick] of $$("#pair select").entries()) {
      label(pick,i?tr("Second signal","第二幅图像"):tr("First signal","第一幅图像"));
    }
  }

  function labels() {
    const dark=root.dataset.theme==="dark";
    root.lang=tr("en","zh-CN");
    document.title=tr("MidSpot · Voltron1 spike train","MidSpot · Voltron1 的连续放电");
    $('meta[name="theme-color"]').content=dark?"#0e2025":"#ffffff";
    $("#home").setAttribute("href","../index.html?lang="+root.dataset.lang+"&theme="+root.dataset.theme+"#paper");
    label($("#home"),tr("Back to the MidSpot paper figures","返回 MidSpot 论文主图"));
    annotate($("#lang"),tr("切换为中文","Switch to English"));
    annotate($("#theme"),tr("Dark theme","深色模式"));
    press($("#theme"),dark);
    label($("#transport"),tr("Camera playback","相机帧播放"));
    annotate($("#prev"),tr("Previous frame","上一帧"));
    annotate($("#next"),tr("Next frame","下一帧"));
    annotate($("#central"),tr("Return to spike 64, frame 4,268","回到第 64 次放电，第 4,268 帧"));
    annotate($("#close"),tr("Close comparison","关闭对比"));
    label(clock,tr("Camera frame","相机帧号"));
    label($("#method"),tr("Fluorescence trace and peak images","荧光波形与电峰时刻的图像"));
    $("#zoom-title").textContent=tr("Same exposure · 96 × 96 px","同一曝光 · 96 × 96 像素");
    $("#ticks").replaceChildren(...[0,center,last].map(i=>el("span","",timestamp(i))));
    stageLabels();
    playLabel();
    if (ready) { describe(); paint(shown); }
    if (failed || !$("#status").hidden) notice();
  }

  function preference(key,value) {
    root.dataset[key]=value;
    try {localStorage.setItem("midspot-"+key,value);} catch {}
    labels();
    save();
  }
  $("#lang").onclick=()=>preference("lang",tr("zh","en"));
  $("#theme").onclick=()=>preference("theme",root.dataset.theme==="dark"?"light":"dark");
  $("#home").onclick=()=>{
    // The existing homepage gets the color theme from storage.
    try {localStorage.setItem("midspot-theme",root.dataset.theme);} catch {}
  };

  // Each sheet is exactly 31 consecutive full fields, one row without padding.
  // Copy 96 x 96 source pixels into the same number of destination pixels.
  function photo(outline=false) {
    const wrap=el("span","photo");
    const canvas=el("canvas");
    canvas.width=canvas.height=SIZE;
    canvas.setAttribute("role","img");
    wrap.append(canvas);
    if (outline) {
      const overlay=svg("svg",{viewBox:"0 0 96 96","aria-hidden":true,class:"mask-layer"});
      const edge=svg("path",{d:data.outline});
      overlay.append(edge,edge.cloneNode());
      wrap.append(overlay);
    }
    return wrap;
  }
  function draw(cv,key,i) {
    const id=source(key);
    if (cv.dataset.source!==id || cv.dataset.frame!==String(frames[i])) {
      const ctx=cv.getContext("2d",{alpha:false});
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(images.get(id),SIZE*i,0,SIZE,SIZE,0,0,SIZE,SIZE);
      cv.dataset.arm=key;
      cv.dataset.source=id;
      cv.dataset.frame=String(frames[i]);
    }
    label(cv,phrase(key,i));
  }
  // The chronological maps use the complete 128 x 31 registered soma
  // responses for these exact streams. They belong to the evidence disclosure.
  const sideBySide=matchMedia("(min-width:791px)");
  function placeResponses() {
    const maps=$("#responses");
    if(sideBySide.matches) $(".scope").append(maps);
    else $("#results > table").after(maps);
    maps.hidden=!$("#results").open;
  }
  // Each strip spans the same 31 offsets. The two maps use
  // different physical values, with their own locked Fig. 3 palettes.
  function raster(type, key, height) {
    const canvas=el("canvas");
    const id=source(key);
    canvas.width=frames.length;
    canvas.height=height;
    canvas.dataset.signal=key;
    canvas.dataset.source=id;
    canvas.setAttribute("role","img");
    const ctx=canvas.getContext("2d",{alpha:false});
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(images.get(type),order.indexOf(id)*frames.length,0,frames.length,height,0,0,frames.length,height);
    return canvas;
  }

  function renderSections(keys) {
    const strips=$("#sections");
    // Keep the interactive containers stable when switching language or signal.
    keys.forEach((key,i)=>{
      let strip=strips.children[i];
      if (!strip) {
        strip=el("figure","slice");
        const area=el("div","cross-section");
        strip.append(area,el("figcaption"));
        strips.append(strip);
        scrub(area,true);
      }
      const area=$(".cross-section",strip);
      const id=source(key);
      if (area.firstChild?.dataset.source!==id) area.replaceChildren(raster("sections",key,84));
      label(area.firstChild,name(key)+tr(", space–time section. 31 frames from left to right. 84 positions down the field.",
        "，时空剖面。从左至右 31 帧，从上至下 84 个位置。"));
      strip.dataset.tone=tone(key);
      $("figcaption",strip).textContent=name(key);
    });
  }

  function renderResponses(keys) {
    const row=$("#raster-fields");
    for(const old of $$(".raster",row))old.remove();
    for(const key of keys) {
      const tile=el("div","raster");
      const wrap=el("div","event-map");
      const canvas=raster("responses",key,128);
      label(canvas,name(key)+tr(", 128 spike windows in time order, 31 samples per row","，128 次电峰按时间排列，每行 31 个样本"));
      wrap.append(canvas);
      tile.append(el("strong","",name(key)),wrap);
      row.append(tile);
    }
  }

  function createViews() {
    $("#results").addEventListener("toggle",placeResponses);
    sideBySide.addEventListener("change",placeResponses);
    placeResponses();
    root.style.setProperty("--bar",100*10/(SIZE*data.um)+"%");
    for (const key of methods) {
      const opt=new Option(name(key),key);
      options.push(opt);
      $("#method").add(opt);
    }
    $("#method").value=method;
    for (let i=0;i<3;i++) {
      const tile=button("field");
      const head=el("span","image-label");
      head.append(el("strong"),el("span","kind"));
      tile.append(head,photo(true));
      tile.setAttribute("aria-haspopup","dialog");
      tile.onclick=()=>enlarge(tile);
      fields.push(tile);
      $("#images").append(tile);
    }
    for (const peak of peaks) {
      const i=frames.indexOf(peak.frame);
      const item=button("peak");
      item.dataset.index=String(i);
      item.append(photo(),el("span","rank"),el("span","number",num(peak.frame)));
      item.onpointerenter=e=>{if(e.pointerType==="mouse") peek(i);};
      item.onpointerleave=restore;
      item.onclick=()=>{
        seek(i);
        if ($("#images").getBoundingClientRect().top < -8) focusField();
      };
      $("#peaks").append(item);
      peakButtons.push(item);
    }
    if ($("#comparators")) {
      for (const k of controls) {
        const b=button("control");
        b.dataset.arm=k;
        b.append(photo(),el("span","control-name",name(k)));
        b.onclick=()=>{
          select(k);
          if ($("#images").getBoundingClientRect().top < -8) focusField();
        };
        $("#comparators").append(b);
      }
    }
    $("#mask").onchange=()=>{
      root.toggleAttribute("data-mask",$("#mask").checked);
    };
    $("#method").onchange=e=>select(e.target.value);
    for (const r of $$('input[name="stage"]')) r.onchange=()=>{
      if (!r.checked || r.value===readout) return;
      stop();
      preview=false;
      readout=r.value;
      // Reveal this output in the optical lane and five-peak strip. Never
      // re-select the external method or change the committed exposure.
      method="ours";
      stageLabels();
      describe();
      paint(pinned);
      save();
    };
  }

  function describe() {
    const keys=["raw",comparator,"ours"];
    renderResponses(keys);
    renderSections(keys);
    const kinds=[tr("Camera","相机"),tr("Two-fit mean","两次预测均值"),readout==="gate"?tr("Fig. 3","图 3"):tr("Two-fit mean","两次预测均值")];
    fields.forEach((tile,i)=>{
      tile.dataset.arm=keys[i];
      tile.dataset.tone=tone(keys[i]);
      $("strong",tile).textContent=name(keys[i]);
      $(".kind",tile).textContent=kinds[i];
    });
    $("#instrument").dataset.tone=tone(method);
    $("#method").value=method;
    $("#active-name").textContent=name(method);
    $("#active-name").dataset.tone=tone(method);
    for (const [j,b] of peakButtons.entries()) {
      const i=Number(b.dataset.index);
      draw($("canvas",b),method,i);
      $(".rank",b).textContent=tr("Spike "+peaks[j].rank,"第 "+peaks[j].rank+" 次");
      label(b,tr("Go to ","查看")+peakName(peaks[j])+" · "+phrase(method,i));
    }
    for (const b of $$("#comparators button")) press(b,b.dataset.arm===comparator);
    const a=signal(method);
    let peak=center-1;
    for (let i=center;i<=center+1;i++) if(a[i]>a[peak]) peak=i;
    const link=button("link",frameLabel(peak)+tr(" (","（")+timestamp(peak)+tr(")","）"));
    link.onclick=()=>{seek(peak); focusField();};
    const before=tr("In the three frames around spike 64, the soma signal for "+name(method)+" peaks at ",
                    "在第 64 次放电及前后各一帧中，"+name(method)+" 的胞体信号在");
    $("#peak-note").replaceChildren(before,link,tr(".","达到峰值。"));
    $("#data-name").textContent=name(method);
    $("#units").textContent=tr("Electrode values are in recording units. "+name(method)+" values are mean fluorescence changes in camera units. Select a frame number to return to the images.",
      "电极一列使用记录单位，"+name(method)+" 一列为以相机读数表示的胞体平均荧光变化。点选帧号可返回图像。");
    const samples=frames.map((n,i)=>{
      const r=el("tr");
      const head=el("th");
      head.scope="row";
      const jump=button("link",num(n));
      label(jump,frameLabel(i));
      jump.onclick=()=>{seek(i);focusField();};
      head.append(jump);
      r.append(head,el("td","",ms[i].toFixed(3)),el("td","",data.electrode[i].toFixed(3)),el("td","",a[i].toFixed(3)));
      return r;
    });
    $("#samples").replaceChildren(...samples);
    traces();
  }

  function select(key) {
    stop();
    if (!methods.includes(key)) return;
    method=key;
    if (controls.includes(key)) comparator=key;
    preview=false;
    describe();paint(pinned);save();
  }
  function focusField() {
    const y=window.scrollY+$("#mode-home").getBoundingClientRect().top-8;
    window.scrollTo({top:y,behavior:"instant"});
    clock.focus({preventScroll:true});
  }

  // Voltage and optical values keep independent axes. The same optical bounds
  // are used for every arm. Positions use the recorded bins without fitting.
  function traces() {
    if (!ready) return;
    const W=plot.clientWidth,H=plot.clientHeight;
    if (!W || !H) return;
    const lane=(H-12)/2;
    const x=i=>W*(ms[i]-ms[0])/(ms[last]-ms[0]);
    const axis=(bounds,top)=>v=>top+lane*(bounds[1]-v)/(bounds[1]-bounds[0]);
    const e=axis(data.electrodeBounds,0), f=axis(data.opticalBounds,lane+12);
    geometry={x,e,f};
    const line=(x1,y1,x2,y2,cls)=>svg("line",{x1,y1,x2,y2,class:cls});
    const path=(values,y)=>values.map((value,i)=>(i?"L":"M")+x(i)+" "+y(value)).join("");
    const guides=$("#guides"), marks=$("#spikes");
    guides.replaceChildren();marks.replaceChildren();
    for (const y of [e,f]) {
      guides.append(line(0,y(0),W,y(0),"zero"),line(-11,y(0),-11,y(10),"unit"));
    }
    for(const peak of peaks) {
      const i=frames.indexOf(peak.frame);
      guides.append(line(x(i),0,x(i),H,i===center?"guide middle":"guide"));
      marks.append(svg("circle",{cx:x(i),cy:e(data.electrode[i]),r:3.1}));
    }
    $("#electrical").setAttribute("d",path(data.electrode,e));
    $("#optical").setAttribute("d",path(signal(method),f));
    $("#cursor").setAttribute("y2",H);
    moveDots(shown);
  }
  function moveDots(i) {
    if(!geometry)return;
    const {x,e,f}=geometry;
    const px=x(i);
    const cursor=$("#cursor");
    cursor.setAttribute("x1",px);cursor.setAttribute("x2",px);
    for(const [id,y] of [["#electrode-dot",e(data.electrode[i])],["#signal-dot",f(signal(method)[i])]]){
      $(id).setAttribute("cx",px);$(id).setAttribute("cy",y);
    }
  }

  function paint(i) {
    shown=i;
    const peak=peaks.find(v=>v.frame===frames[i]);
    for(const panel of fields) {
      const key=panel.dataset.arm;
      draw($("canvas",panel),key,i);
      label(panel,tr("Enlarge ","放大")+phrase(key,i));
    }
    for(const b of peakButtons) press(b,Number(b.dataset.index)===i);
    for(const b of $$("#comparators button")) {
      draw($("canvas",b),b.dataset.arm,i);
      label(b,tr("Compare ","对比")+phrase(b.dataset.arm,i));
    }
    if($("#control-time"))$("#control-time").textContent=frameLabel(i);
    for (const panel of $$("#pair .pane")) draw($("canvas",panel),$("select",panel).value,i);
    moveDots(i);
    clock.value=String(frames[i]);
    const description=frameLabel(i)+" · "+timestamp(i)+(peak?" · "+peakName(peak):"");
    clock.setAttribute("aria-valuetext",description);
    $("#now").setAttribute("aria-live",preview||timer!==null?"off":"polite");
    $("#frame").textContent=frameLabel(i);
    $("#offset").textContent=timestamp(i);
    $("#sample-readout").textContent=tr("Patch clamp ","膜片钳信号 ")+
      data.electrode[i].toFixed(3)+" · "+name(method)+" "+signal(method)[i].toFixed(3);
    $("#prev").disabled=i===0;
    $("#next").disabled=i===last;
    const reader=$("#reader");
    reader.dataset.frame=frames[i];
    reader.dataset.readout=readout;
    $("#sections").style.setProperty("--position",100*(i+.5)/frames.length+"%");
    reader.dataset.pinned=frames[pinned];
    reader.dataset.method=method;
    reader.dataset.control=comparator;
    reader.toggleAttribute("data-preview",preview);
  }

  function playLabel() {
    press($("#play"),timer!==null);
    annotate($("#play"),timer===null?tr("Play slowly at 1/80 speed","按原速的 1/80 慢放"):tr("Pause","暂停"));
  }
  function stop() {
    if(timer!==null) {
      clearInterval(timer);
      timer=null;
      playLabel();
      $("#now").setAttribute("aria-live","polite");
      save();
    }
  }
  function commit(i) {
    if(!ready || !Number.isInteger(i) || i<0 || i>last)return;
    preview=false;
    pinned=i;paint(i);
    if(timer===null&&drag===null) save();
  }
  function seek(i) {stop();commit(i);}
  function peek(i) {
    if(!ready||timer!==null||dialog.open||drag!==null)return;
    preview=true;
    paint(i);
  }
  function restore(){
    if(!preview)return;
    preview=false;paint(pinned);
  }
  function toggle() {
    if(!ready)return;
    if(timer!==null){ stop();return; }
    restore();
    if(pinned===last)commit(0);
    timer=setInterval(()=>{
      commit(pinned+1);
      if(pinned===last) stop();
    },80000/data.hz);
    playLabel();
  }
  $("#play").onclick=toggle;
  $("#prev").onclick=()=>seek(pinned-1);
  $("#next").onclick=()=>seek(pinned+1);
  $("#central").onclick=()=>seek(center);
  clock.oninput=()=>seek(frames.indexOf(clock.valueAsNumber));
  clock.setAttribute("aria-describedby","navigation sample-readout");
  function scrub(area,columns=false) {
    function at(e) {
      const box=area.getBoundingClientRect();
      const f=(e.clientX-box.left)/box.width;
      const i=columns ? Math.floor(frames.length*f) : Math.round(last*f);
      return Math.max(0,Math.min(last,i));
    }
    area.onpointerdown=e=>{
      if (!e.isPrimary||e.button!==0) return;
      drag=e.pointerId;
      area.setPointerCapture(drag);
      seek(at(e));
    };
    area.onpointermove=e=>{
      if (drag===e.pointerId) seek(at(e));
      else if (e.pointerType==="mouse"||e.pointerType==="pen") peek(at(e));
    };
    area.onpointerup=e=>{
      if (e.pointerId!==drag) return;
      drag=null;
      seek(at(e));
    };
    // Wait until the tap resolves before bringing the field into view.
    // Scrolling during pointerup can send the synthetic click to a photo.
    if (columns) area.onclick=()=>{
      if ($("#images").getBoundingClientRect().bottom < 40) focusField();
    };
    area.onlostpointercapture=area.onpointercancel=()=>{drag=null;restore();save();};
    area.onpointerleave=restore;
  }
  scrub(plot);
  document.addEventListener("visibilitychange",()=>{if(document.hidden){stop();restore();}});
  addEventListener("pagehide",()=>{stop();restore();});
  document.addEventListener("keydown",e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||!ready||e.target.closest("select,summary,input[type=radio]"))return;
    if(e.key==="Escape"){restore();return;}
    if(e.key===" "&&(e.target===document.body||e.target===clock)){
      e.preventDefault();if(!e.repeat)toggle();return;
    }
    if(e.target===clock) {
      if(preview)restore();
      return;
    }
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      e.preventDefault();seek(pinned+(e.key==="ArrowRight"?1:-1));
    } else if((e.key==="Home"||e.key==="End") && (e.target===document.body||dialog.open)){
      e.preventDefault();seek(e.key==="Home"?0:last);
    }
  });

  const moving=["transport","range","now","central"];
  function enlarge(tile) {
    if(dialog.open||!ready)return;
    stop();restore();opener=tile;
    const key=tile.dataset.arm;
    const arms=key==="ours"?["raw","ours"]:[key,"ours"];
    for (const [i,arm] of arms.entries()){
      const pane=el("div","pane");
      const pick=el("select");
      label(pick,i?tr("Second signal","第二幅图像"):tr("First signal","第一幅图像"));
      for(const k of methods)pick.add(new Option(name(k),k));
      pick.value=arm;
      pane.append(pick,photo(true));
      pick.onchange=()=>{
        pick.dataset.tone=tone(pick.value);
        draw($("canvas",pane),pick.value,pinned);
      };
      pick.onchange();
      $("#pair").append(pane);
    }
    $("#instrument").style.minHeight=$("#instrument").offsetHeight+"px";
    $("#mode-home").style.minHeight=$("#mode-home").offsetHeight+"px";
    $("#mode-zoom").append($("#mode"));
    for(const id of moving)$("#zoom-tools").append($("#"+id));
    dialog.showModal();
    $("#close").focus({preventScroll:true});
  }
  $("#close").onclick=()=>dialog.close();
  dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener("close",()=>{
    stop();
    for(const id of moving)$("#instrument").append($("#"+id));
    $("#instrument").style.removeProperty("min-height");
    $("#mode-home").append($("#mode"));
    $("#mode-home").style.removeProperty("min-height");
    $("#pair").replaceChildren();
    if(opener)opener.focus({preventScroll:true});
    opener=null;
    traces();
  });

  function notice(){
    $("#status").hidden=false;
    $("#retry").hidden=!failed;
    $("#message").textContent=failed ? tr("The image set could not be opened.","图像未能完整载入。") :
      tr("Opening the 31 camera frames…","正在载入 31 张相机图像…");
  }
  async function start() {
    failed=false;$("#status").hidden=true;
    const delayed=setTimeout(notice,350);
    try {
      const loaded=await Promise.all([...order,"responses","sections"].map(async key=>{
        const img=new Image();
        const maps=key==="responses"||key==="sections";
        img.src=maps?data[key]:sources[key].file;
        await img.decode();
        const columns=frames.length*(maps?order.length:SIZE);
        const rows=key==="responses"?128:key==="sections"?84:SIZE;
        if(img.naturalWidth!==columns||img.naturalHeight!==rows) throw Error("Sheet dimensions");
        return [key,img];
      }));
      for(const [k,img] of loaded)images.set(k,img);
    } catch {
      failed=true;notice();return;
    } finally {clearTimeout(delayed);}
    $("#status").hidden=true;
    createViews();
    ready=true;
    root.dataset.ready="true";
    labels();save();
    $("#reader").setAttribute("aria-busy","false");
    if ("ResizeObserver" in window) new ResizeObserver(traces).observe(plot);
    else addEventListener("resize",traces);
  }
  $("#retry").onclick=start;
  labels();
  start();
})();
