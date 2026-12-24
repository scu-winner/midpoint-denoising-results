(() => {
  "use strict";
  const card=document.querySelector("#heart-200.ht-pair");
  if (!card || card.hasAttribute("data-ht-ready")) return;
  const root=document.documentElement;
  const all=s=>Array.from(card.querySelectorAll(s));
  const find=s=>card.querySelector(s);
  const action=find("[data-compare]");
  const buttons=all("[data-ht-choice]");
  const group=find(".ht-switch");
  const choices=new Map(buttons.map(b=>[b.dataset.htChoice,b.dataset.time]));
  const message=find(".ht-message");
  const lang=(en,zh)=>root.dataset.lang==="en"?en:zh;
  const tiles=all(".tile[data-method]").map(anchor=>({
    anchor, initial:anchor.querySelector("img"),
    source:{"12":anchor.getAttribute("href"),"24":anchor.dataset.htOther}
  }));
  if(tiles.length!==9 || choices.size!==2) return;
  const sets=new Map();
  let active=card.dataset.section, serial=0, failed=false;

  function stamp() {
    return lang("Section "+active+" · Frame "+choices.get(active),
                "切面 "+active+" · 第 "+choices.get(active)+" 帧");
  }

  function reflect(){
    const time=choices.get(active);
    const name=find(".plate-title").innerText.trim()+" · "+stamp();
    group.setAttribute("aria-label",lang("Choose a Figure 4 example","选择图 4 示例"));
    card.setAttribute("aria-label",name);
    action.setAttribute("aria-label",lang("Compare and zoom","放大对比")+" · "+name);
    for(const {anchor} of tiles) {
      const method=anchor.querySelector(".label").innerText.trim();
      anchor.setAttribute("aria-label",method+" · "+name);
      anchor.querySelector("img").alt=name+" · "+method;
    }
    for(const span of all("[data-ht-frame]")) span.textContent=time;
    // showcase.js snapshots data-viewer links at startup. Only these two
    // changing destinations belong to the switch. Earlier links stay native.
    for(const link of all("[data-ht-view]")){
      const rule=link.dataset.htView;
      const q=new URLSearchParams({section:active,frame:time,steps:"2304",interp:rule,
        lang:root.dataset.lang,theme:root.dataset.theme});
      // The frozen viewer reveals #controls after decoding its images.
      // The native text target can also locate the visible interpolation label.
      const anchor=rule==="flow"?"#controls:~:text="+encodeURIComponent(lang("After denoising","去噪后插值")):"";
      link.setAttribute("href","heart-200/acceleration/?"+q+anchor);
      link.setAttribute("aria-label",link.innerText.trim()+" · "+stamp());
    }
    message.toggleAttribute("data-error",failed);
    message.textContent=failed?
      lang("Could not load this example. Select it again to retry.","未能载入示例，请再次点选重试。"):stamp();
  }

  // Load the entire group before changing any image, caption or link. The
  // original anchors stay in place with the site's own Compare event handlers.
  function prepare(section) {
    if(sets.has(section))return sets.get(section);
    const promise=Promise.all(tiles.map(async ({initial,source})=>{
      const img=section==="12"?initial:new Image(96,96);
      img.loading="eager";
      img.decoding="async";
      if(section==="24") img.setAttribute("src",source[section]);
      await img.decode();
      if(img.naturalWidth!==96||img.naturalHeight!==96)throw Error("Unexpected field size");
      return img;
    })).catch(e=>{
      sets.delete(section);
      throw e;
    });
    sets.set(section,promise);
    return promise;
  }
  function cancel(){
    serial++;
    group.removeAttribute("aria-busy");
  }
  async function choose(section){
    cancel();
    const ticket=serial;
    if(section===active) {failed=false;reflect();return;}
    group.setAttribute("aria-busy","true");
    try {
      const next=await prepare(section);
      if(ticket!==serial||document.querySelector("#viewer[open]"))return;
      for(const [i,{anchor,source}] of tiles.entries()){
        anchor.querySelector("img").replaceWith(next[i]);
        anchor.setAttribute("href",source[section]);
      }
      action.setAttribute("href",find('[data-method="ours"]').getAttribute("href"));
      active=section;
      card.dataset.section=active;
      card.dataset.frame=choices.get(active);
      for(const b of buttons)b.setAttribute("aria-pressed",String(b.dataset.htChoice===active));
      for(const p of all("[data-ht-for]"))p.setAttribute("aria-hidden",String(p.dataset.htFor!==active));
      failed=false;
      reflect();
    }catch{
      if(ticket!==serial)return;
      failed=true;reflect();
    }finally{
      if(ticket===serial)group.removeAttribute("aria-busy");
    }
  }
  for(const [i,b]of buttons.entries()){
    b.disabled=false;
    b.addEventListener("click",()=>choose(b.dataset.htChoice));
    b.addEventListener("keydown",e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const index={ArrowLeft:1-i,ArrowRight:1-i,Home:0,End:1}[e.key];
      if(!Number.isInteger(index))return;
      e.preventDefault();
      buttons[index].focus({preventScroll:true});
      choose(buttons[index].dataset.htChoice);
    });
  }
  card.addEventListener("click",e=>{
    if(e.target.closest(".tile,[data-compare]"))cancel();
  },true);
  // Keep direct fragment links to the older transport diagnostic usable.
  function reveal() {
    if(location.hash==="#transport-check"||location.hash==="#transport-files"){
      find(".ht-details").open=true;
      document.getElementById(location.hash.slice(1)).scrollIntoView({block:"center"});
    }
  }
  window.addEventListener("hashchange",reveal);
  new MutationObserver(reflect).observe(root,{attributes:true,attributeFilter:["data-lang","data-theme"]});
  if("IntersectionObserver" in window){
    const upcoming=new IntersectionObserver(entries=>{
      if(!entries.some(r=>r.isIntersecting))return;
      upcoming.disconnect();
      prepare("24").catch(()=>{});
    },{rootMargin:"250px"});
    upcoming.observe(card);
  }
  card.setAttribute("data-ht-ready","");
  reflect();reveal();
})();
