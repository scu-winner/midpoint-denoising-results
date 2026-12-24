(() => {
  "use strict";
  const $ = (q, parent = document) => parent.querySelector(q);
  const $$ = (q, parent = document) => [...parent.querySelectorAll(q)];
  const root = document.documentElement;
  const t = (en, zh) => root.dataset.lang === "en" ? en : zh;
  const fields = JSON.parse($("#fields").textContent);
  const planes = Object.keys(fields);
  const raw = ["linear", "cubic", "flow", "flow_blur"];
  const controls = ["SUPPORT", "DeepSeMi", "DeepInterp", "FAST", "SRDTrans", "DeepCAD-RT"];
  const names = ["support", "deepsemi", "deepinterp", "fast", "srdtrans", "deepcad"];
  const synthesis = ["cubic", "flow", "linear"];
  const roles = ["before", "midspot", "recorded", "after"];
  const stacked = matchMedia("(max-width: 930px)");
  const compact = matchMedia("(max-width: 600px)");
  const targetFirst = matchMedia("(max-width: 509px), (max-width: 600px) and (orientation: portrait)");
  const transport = $("#transport"), clock = $("#clock");
  const modal = $("#viewer"), view = $("#view-images");
  const elem = (tag, cls, value) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (value !== undefined) el.textContent = value;
    return el;
  };
  const label = (el, text) => el.setAttribute("aria-label", text);
  const button = (cls, value) => {
    const el = elem("button", cls, value);
    el.type = "button";
    return el;
  };
  const number = key => Number(key.slice(1));
  const section = key => t("Section " + number(key), "切面 " + number(key));
  const frame = n => t("Frame " + n, "第 " + n + " 帧");
  const delta = i => (i > 2 ? "+" : i < 2 ? "−" : "") + Math.abs((i - 2) * 10) + " ms";
  const slotFrame = (p, slot) => fields[p].frame + 2 * (slot - 2);
  const estimate = () => t("MidSpot + acceleration","MidSpot + 加速度校正");
  const fitOption = n => {
    const steps=n==="2304"?"2,304":"6,000";
    return compact.matches ? t("Controls · "+steps, "对照 · "+steps+" 步") : steps+t(" updates"," 步");
  };
  const interpName = mode => ({
    cubic: t("Natural cubic spline", "自然三次样条"),
    flow: t("Symmetric flow", "对称光流"),
    linear: t("Linear", "线性")
  })[mode];
  const rawName = key => ({
    linear:t("Linear", "线性"), cubic:t("Natural cubic", "自然三次样条"),
    flow:t("Symmetric flow", "对称光流"), flow_blur:t("Flow + smoothing", "光流加平滑")
  })[key];

  const query = new URLSearchParams(location.search);
  const requested = "s" + String(query.get("section") || 24).replace(/^s/,"").padStart(2,"0");
  const initial = planes.includes(requested) ? requested : "s24";
  const slot = 2 + (Number(query.get("frame")) - fields[initial].frame) / 2;
  let state = {
    plane:initial,
    slot:Number.isInteger(slot) && slot >= 0 && slot < 5 ? slot : 2,
    budget:query.get("steps") === "6000" ? "6000" : "2304",
    interp:synthesis.includes(query.get("interp")) ? query.get("interp") : "cubic"
  };
  let desired = state, sources = null, serial = 0, timer = null, notice = null;
  let inspector = null, failed = false;
  const stack = new Map();
  const selections = new Map();
  const now = () => slotFrame(state.plane,state.slot);
  const updates = () => state.budget === "2304" ? "2,304" : "6,000";
  const stamp = () => section(state.plane) + " · " + frame(now());

  function saveLocation() {
    const url = new URL(location.href);
    for (const [k,v] of Object.entries({
      lang: root.dataset.lang, theme: root.dataset.theme, section:String(number(state.plane)),
      frame:String(now()), steps:state.budget, interp:state.interp
    })) url.searchParams.set(k,v);
    if (url.href!==location.href) { try { history.replaceState(null,"",url); } catch {} }
  }

  function headings() {
    const lang = root.dataset.lang;
    const dark = root.dataset.theme === "dark";
    root.lang = t("en","zh-CN");
    document.title = t("MidSpot + acceleration · Eight heart sections","MidSpot + 加速度校正 · 八个心脏切面");
    $('meta[name="theme-color"]').content = dark ? "#0e2025" : "#ffffff";
    const params = "?lang=" + lang + "&theme=" + root.dataset.theme;
    $("#home").setAttribute("href","../../index.html" + params + "#heart-200");
    $("#previous").setAttribute("href","../sections/" + params);
    $("#old25").setAttribute("href","../../heart.html" + params);
    $("#old30").setAttribute("href","../" + params + "&frame=59");
    label($("#home"),t("Back to the MidSpot heart comparison","返回 MidSpot 心脏图像对照"));
    label($("#lang"),t("切换为中文","Switch to English"));
    label($("#theme"),t("Dark theme","深色模式"));
    label($("#budget"),t("Training updates for the six control denoisers","六种去噪对照的训练步数"));
    $("#theme").setAttribute("aria-pressed",String(dark));
    label($("footer nav"),t("Earlier heart comparisons","此前的心脏对照"));
    label($("#inspect-3"),t("Enlarge section 3, frame 241. DeepCAD-RT with 6,000 updates and linear interpolation beside MidSpot + acceleration.","放大切面 3 第 241 帧。对比 6,000 步 DeepCAD-RT 接线性插值与 MidSpot + 加速度校正。"));
    label($("#close"),t("Close","关闭"));
    label(transport,t("Shared camera time","共享相机时刻"));
    label($("#prev"),t("Previous midpoint","上一中间帧"));
    label($("#next"),t("Next midpoint","下一中间帧"));
    label(clock,t("Withheld frame at 10 ms steps","选择留出帧，每步 10 毫秒"));
    for (const [key,el] of selections) label(el,section(key));
    for (const opt of $$("#plane option")) opt.text = section(opt.value);
    for (const opt of $$("#budget option")) opt.text = fitOption(opt.value);
    for (const opt of $$("#interpolate option")) opt.text = interpName(opt.value);
    playLabel();
  }

  function preference(key,value) {
    root.dataset[key] = value;
    try { localStorage.setItem("midspot-"+key,value); } catch {}
    headings();
    if (sources) describe();
    if (failed || !$("#status").hidden) showNotice();
    saveLocation();
  }
  // The existing home page reads its theme from storage, not the URL.
  $("#home").addEventListener("click", () => {
    try { localStorage.setItem("midspot-theme",root.dataset.theme); } catch {}
  });
  $("#lang").onclick = () => preference("lang",t("zh","en"));
  $("#theme").onclick = () => preference("theme",root.dataset.theme === "dark" ? "light" : "dark");

  // Only load the current section, schedule and interpolation. Decode complete
  // image sets before replacing either labels or pixels, even on a slow disk.
  function fetchSheet(key, group, w, h) {
    // The small site overlay can share the immutable camera and denoiser
    // sheets. The midpoint sheet is always local, at both control budgets.
    const shared = group!=="middle" && fields[key].shared;
    const src = (shared?"../sections/":"")+"media/"+key+"/"+group+".png?v="+(shared||fields[key].v);
    if (stack.has(src)) {
      const hit = stack.get(src);
      stack.delete(src); stack.set(src,hit);
      return hit;
    }
    const img = new Image();
    img.src = src;
    const pending = img.decode().then(() => {
      if (img.naturalWidth !== w || img.naturalHeight !== h) throw new Error("Image size mismatch");
      return img;
    }).catch(e => {
      if (stack.get(src) === pending) stack.delete(src);
      throw e;
    });
    stack.set(src,pending);
    if (stack.size>16) stack.delete(stack.keys().next().value);
    return pending;
  }

  function showNotice() {
    const key = section(desired.plane);
    $("#status").hidden = false;
    $("#retry").hidden = !failed;
    $("#message").textContent = failed
      ? key + t(" could not be loaded."," 的图像未能载入。")
      : t("Loading ","正在载入") + key + "…";
  }
  function reflect() {
    for (const [key,el] of selections) el.setAttribute("aria-pressed",String(state.plane===key));
    $("#plane").value = state.plane;
    $("#budget").value = state.budget;
    $("#interpolate").value = state.interp;
  }
  async function change(next) {
    stop();
    const ticket = ++serial;
    desired = next;
    failed = false;
    clearTimeout(notice);
    $("#status").hidden = true;
    $("#reader").setAttribute("aria-busy","true");
    reflect();
    notice = setTimeout(showNotice,250);
    try {
      const key = next.plane;
      const [field,inputs,middle,learned] = await Promise.all([
        fetchSheet(key,"field",512,512),
        fetchSheet(key,"inputs",576,96),
        fetchSheet(key,"middle",480,576),
        fetchSheet(key,next.budget+"-"+next.interp,480,576)
      ]);
      if (ticket!==serial) return;
      sources = {field,inputs,middle,learned};
      state = next;
      reflect();
      redraw();
      root.dataset.ready = "true";
      $("#status").hidden = true;
      if (!$("#dock #status")) $("#dock").append($("#status"));
    } catch (err) {
      if (ticket!==serial) return;
      failed = true;
      reflect();
      showNotice();
    } finally {
      if (ticket===serial) {
        clearTimeout(notice);
        $("#reader").setAttribute("aria-busy","false");
      }
    }
  }
  $("#retry").onclick = () => change(desired);

  function position(role,i=state.slot) {
    // Native coordinates are shared by every method. The context was acquired
    // 5 ms before the central target, and never moves with the time slider.
    const n = slotFrame(state.plane,i);
    if (role==="field") return ["field",0,0,512,fields[state.plane].frame-1];
    if (role==="before") return ["inputs",i,0,96,n-1];
    if (role==="after") return ["inputs",i+1,0,96,n+1];
    if (role==="recorded") return ["middle",i,0,96,n];
    // The acceleration-aware direct estimate is always row 1. Only the
    // denoisers change when a control budget or interpolation is selected.
    if (role==="midspot") return ["middle",i,1,96,n];
    if (raw.includes(role)) return ["middle",i,2+raw.indexOf(role),96,n];
    if (names.includes(role)) return ["learned",i,names.indexOf(role),96,n];
    throw new Error("Unknown view");
  }
  function roleName(role,short=false) {
    if (role==="field") return t("Fixed retained field","固定输入视野");
    if (role==="before" || role==="after") return t("Input","输入") + (short ? "" : role==="before"?" −5 ms":" +5 ms");
    if (role==="recorded") return t("Withheld exposure","留出实测帧");
    if (role==="midspot") return estimate();
    if (raw.includes(role)) return (short ? "" : t("Raw · ","原始观测 · ")) + rawName(role);
    return controls[names.indexOf(role)] + (short ? "" : " · " + (state.interp==="cubic" ? rawName("cubic") : interpName(state.interp)));
  }
  function paint(cv) {
    const role=cv.dataset.role;
    const i=cv.dataset.slot===undefined ? state.slot : +cv.dataset.slot;
    const [group,col,row,size,n]=position(role,i);
    const ctx=cv.getContext("2d",{alpha:false});
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(sources[group],col*size,row*size,size,size,0,0,size,size);
    cv.dataset.frame=String(n);
    cv.dataset.source=role==="midspot"?"curve":names.includes(role)?
      role+(state.budget==="6000"?"6k":"")+"_"+state.interp:role;
    cv.dataset.updates=role==="midspot"?"2304":names.includes(role)?state.budget:"";
    cv.dataset.plane=state.plane;
    const text=section(state.plane)+" · "+frame(n)+" · "+roleName(role);
    label(cv,text);
    const button=cv.closest("button");
    if (button) label(button,(button.dataset.slot===undefined?t("Enlarge","放大"):t("Select","选择"))+" · "+text);
    if (role==="field") {
      const rect=$("rect",cv.parentElement);
      rect.setAttribute("x",String(fields[state.plane].x));
      rect.setAttribute("y",String(fields[state.plane].y));
    }
  }
  function picture(role,i=null) {
    const wrap=elem("span","pixels");
    const cv=elem("canvas");
    cv.dataset.role=role;
    if (i!==null) cv.dataset.slot=String(i);
    cv.setAttribute("role","img");
    cv.width=cv.height=role==="field"?512:96;
    wrap.append(cv);
    if (role==="field") {
      const ns="http://www.w3.org/2000/svg";
      const svg=document.createElementNS(ns,"svg");
      svg.setAttribute("viewBox","0 0 512 512");
      svg.setAttribute("aria-hidden","true");
      const rect=document.createElementNS(ns,"rect");
      rect.setAttribute("width","96"); rect.setAttribute("height","96");
      svg.append(rect); wrap.append(svg);
    }
    return wrap;
  }
  function tile(role){
    const el=button("photo sample");
    el.dataset.key=role;
    el.setAttribute("aria-haspopup","dialog");
    el.append(picture(role),elem("span","caption"));
    el.onclick=()=>openView(role);
    return el;
  }
  function request(setting){
    const busy=$("#reader").getAttribute("aria-busy")==="true";
    change({...(busy ? desired : state),...setting});
  }
  function setup(){
    for(const key of planes) {
      const b=button("plane-choice",String(number(key)));
      b.dataset.key=key;
      b.onclick=()=>request({plane:key});
      $(".plane-list").append(b);
      selections.set(key,b);
      $("#plane").add(new Option("",key));
    }
    for(const fit of ["2304","6000"])$("#budget").add(new Option("",fit));
    for(const mode of synthesis)$("#interpolate").add(new Option("",mode));
    $("#show-field").prepend(picture("field"));
    $("#show-field").onclick=()=>openView("field");
    for(const role of roles)$("#quartet").append(tile(role));
    for(let i=0;i<5;i++){
      const b=button("time-choice");
      b.dataset.slot=i;
      b.append(picture("midspot",i),elem("span","time-name"),elem("span","offset"));
      b.onclick=()=>seek(i);
      $("#film").append(b);
    }
    for(const role of raw)$("#raw").append(tile(role));
    for(const role of names)$("#six").append(tile(role));
    $("#plane").onchange=e=>request({plane:e.target.value});
    $("#budget").onchange=e=>request({budget:e.target.value});
    $("#interpolate").onchange=e=>request({interp:e.target.value});
    $("#contrast").onclick=()=>jump(state.plane==="s24"?"s12":"s24");
    $("#inspect-3").onclick=async()=>{
      const example={plane:"s03",slot:2,budget:"6000",interp:"linear"};
      await change(example);
      if(state!==example||failed)return;
      alignReader();
      openView("deepcad","midspot");
    };
    for (const mq of [stacked,compact,targetFirst]) mq.addEventListener("change",arrange);
    arrange();
  }

  // Keep the keyboard order consistent with the side-by-side or stacked photos.
  // On a phone the interpolation selector stays with the methods it changes.
  function arrange() {
    const active=document.activeElement;
    const group=$("#quartet");
    const keys=targetFirst.matches?["midspot","recorded","before","after"]:roles;
    if ($(".sample",group).dataset.key!==keys[0]) {
      for (const role of keys) group.append($('.sample[data-key="'+role+'"]',group));
    }
    if(stacked.matches) $(".comparison").prepend($(".series"));
    else $(".comparison").prepend($("#locator"));
    if(compact.matches) $("#method-title").after($(".interpolation"));
    else $(".control-head").append($(".interpolation"));
    for (const opt of $$("#budget option")) opt.text=fitOption(opt.value);
    if(active && active!==document.body && active!==document.activeElement && active.getClientRects().length){
      active.focus({preventScroll:true});
    }
  }
  function jump(plane) {
    change({plane,slot:2,budget:"2304",interp:plane==="s12"?"flow":"cubic"});
    alignReader();
  }
  function alignReader(){
    window.scrollTo({top:window.scrollY+$("#reader").getBoundingClientRect().top,behavior:"instant"});
    clock.focus({preventScroll:true});
  }
  function describe() {
    const where=state.plane, n=now(), ref=fields[where].frame;
    const name=section(where);
    $("#settings").hidden=state.budget!=="6000";
    $("#field-label").textContent=t("Input ","输入帧 ")+(ref-1);
    $("#left-time").textContent=frame(n-1);
    $("#right-time").textContent=frame(n+1);
    $("#mid-time").textContent=frame(n)+t(" · Midpoint"," · 中间时刻");
    for (const el of $$(".sample")) $(".caption",el).textContent=roleName(el.dataset.key,true);
    $("#frame").replaceChildren(elem("strong","",frame(n)),elem("span","dim",delta(state.slot)));
    clock.min=String(ref-4);clock.max=String(ref+4);clock.value=String(n);
    clock.setAttribute("aria-valuetext",stamp()+" · "+delta(state.slot));
    $("#prev").disabled=state.slot===0;
    $("#next").disabled=state.slot===4;
    for (const b of $$(".time-choice")) {
      const idx=+b.dataset.slot;
      b.setAttribute("aria-pressed", String(idx===state.slot));
      $(".time-name",b).textContent=String(slotFrame(where,idx));
      $(".offset",b).textContent=delta(idx);
    }
    $("#controls-title").textContent=t("Controls · ","对照 · ")+stamp();
    $("#method-title").textContent=t("Six denoisers · ","六种去噪方法 · ")+updates()+t(" updates"," 步");
    const chosen=where==="s24";
    const observation=chosen ?
      t("Figure 4 follows this bright feature across three 10 ms steps. Its shortest forward step was the largest of the eight tracks.",
        "图 4 中连续跟踪这一亮点三个 10 毫秒间隔。这条轨迹最短一步的前进距离在八条轨迹中最大。") :
      where==="s12" ?
      t("Figure 4 also shows frame 259. The feature moved 18.44 pixels between its two retained neighbors.",
        "图 4 也展示了第 259 帧。亮点在它前后的两张输入之间移动了 18.44 像素。") :
      where==="s03" ?
      t("At frame 241, DeepCAD-RT with 6,000 updates and linear interpolation had a lower error in this crop. See the comparison below.",
        "第 241 帧中，训练 6,000 步的 DeepCAD-RT 接线性插值在这个局部的误差较低。下方有并排对照。") :
      t("The retained frames determined the window. Time zero is frame ","根据保留帧选定窗口。时间零点为第 ")+ref+t("."," 帧。");
    $("#choice").textContent=name+" · "+observation;
    $("#contrast").textContent=chosen?t("Figure 4 · Section 12","图 4 · 切面 12"):t("Return to section 24","返回切面 24");
    if (inspector) describeView();
    for (const cv of $$("canvas[data-role]")) paint(cv);
    $("#reader").dataset.plane=where;
    $("#reader").dataset.frame=String(n);
    $("#reader").dataset.controlSteps=state.budget;
    $("#reader").dataset.midspotSteps="2304";
    $("#reader").dataset.interp=state.interp;
  }
  function redraw() { describe(); saveLocation(); }

  function playLabel(){
    const running=timer!==null;
    $("#play").setAttribute("aria-pressed",String(running));
    label($("#play"),running?t("Pause","暂停"):t("Play slowly","慢放"));
    for (const id of ["#prev","#next","#play"]) $(id).title=$(id).getAttribute("aria-label");
    $("#frame").setAttribute("aria-live",running?"off":"polite");
  }
  function stop() {
    clearInterval(timer);timer=null;playLabel();
  }
  function setTime(i) {
    if (!sources || i<0 || i>4) return;
    state={...state,slot:i};
    redraw();
  }
  function seek(i) {
    stop();
    if ($("#reader").getAttribute("aria-busy")==="true") {
      clock.value=now();
      return;
    }
    setTime(i);
  }
  $("#prev").onclick=()=>seek(state.slot-1);
  $("#next").onclick=()=>seek(state.slot+1);
  clock.oninput=()=>seek((clock.valueAsNumber-Number(clock.min))/2);
  $("#play").onclick=()=>{
    if (timer!==null || !sources || $("#reader").getAttribute("aria-busy")==="true") return stop();
    if (state.slot===4) setTime(0);
    timer=setInterval(()=>{
      setTime(state.slot+1);
      if (state.slot===4) stop();
    },480);
    playLabel();
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
  addEventListener("pagehide",stop);
  document.addEventListener("keydown",e=>{
    if(e.target.closest("select,summary") || e.altKey || e.ctrlKey || e.metaKey || inspector==="field")return;
    if(e.key===" " && (e.target===clock||e.target===document.body)){
      e.preventDefault();if(!e.repeat)$("#play").click();return;
    }
    if(e.target===clock)return;
    if(!["ArrowLeft","ArrowRight"].includes(e.key))return;
    e.preventDefault();
    seek(state.slot+(e.key==="ArrowRight"?1:-1));
    if(e.target.closest(".time-choice")) $$(".time-choice")[state.slot].focus({preventScroll:true});
  });

  // Move the actual clock into the dialog. The larger views and the page
  // beneath them always refer to the same camera index.
  function openView(role,firstRole="recorded"){
    if (!sources || modal.open || $("#reader").getAttribute("aria-busy")==="true") return;
    stop();
    inspector=role;
    view.replaceChildren();
    view.classList.toggle("one",role==="field");
    if(role==="field"){
      view.append(picture("field"));
    } else {
      $("#dock").style.minHeight=$("#dock").offsetHeight+"px";
      $("#view-tools").append(transport);
      for(const [side,initialRole] of [firstRole,role==="recorded"?"midspot":role].entries()){
        const pane=elem("div","pane");
        const select=elem("select");
        label(select,side?t("Second comparison image","第二幅对照图"):t("First comparison image","第一幅对照图"));
        for (const key of ["recorded","midspot","before","after",...raw,...names])select.add(new Option("",key));
        select.value=initialRole;
        pane.append(select,picture(initialRole));
        select.onchange=()=>{
          $("canvas",pane).dataset.role=select.value;
          describeView();
          paint($("canvas",pane));
        };
        view.append(pane);
      }
    }
    describeView();
    for(const cv of $$("canvas",view))paint(cv);
    modal.showModal();
    $("#close").focus({preventScroll:true});
  }
  function describeView(){
    $("#view-title").textContent=inspector==="field" ?
      section(state.plane)+" · "+t("Fixed input ","固定输入帧 ")+(fields[state.plane].frame-1) :
      section(state.plane);
    $("#view-fit").textContent=inspector==="field"?"":t(
      "Updates · MidSpot 2,304 · Controls "+updates(),
      "更新步数 · MidSpot 2,304 · 对照 "+updates());
    for (const s of $$("select",view)){
      for (const opt of s.options) {
        if (opt.value==="before" || opt.value==="after") {
          const sign=opt.value==="before"?-1:1;
          opt.text=t("Input ","输入帧 ")+(now()+sign)+(sign===-1?" · −5 ms":" · +5 ms");
        } else opt.text=roleName(opt.value);
      }
      s.dataset.role=s.value;
    }
  }
  $("#close").onclick=()=>modal.close();
  modal.addEventListener("click",e=>{if(e.target===modal)modal.close()});
  modal.addEventListener("close",()=>{
    stop();
    if (inspector!=="field") $("#status").before(transport);
    $("#dock").style.removeProperty("min-height");
    view.replaceChildren();
    inspector=null;
  });

  setup();
  headings();
  change(state);
})();
