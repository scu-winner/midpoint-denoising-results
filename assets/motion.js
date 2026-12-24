/* Synchronized two-photon benchmark. Values come from the Figure 2 evidence package. */
const dir=new URL('./motion-v4/',import.meta.url);
const url=(s,hash)=>new URL(s+'?v='+hash.slice(0,14),dir).href;
const names={
  raw:['Raw input','原始输入'],support:['SUPPORT','SUPPORT'],deepsemi:['DeepSeMi','DeepSeMi'],
  deepinterp:['DeepInterp','DeepInterp'],fast:['FAST','FAST'],srdtrans:['SRDTrans','SRDTrans'],
  deepcad:['DeepCAD-RT','DeepCAD-RT'],ours:['MidSpot','MidSpot'],gt:['Reference','模拟参考'],
  noalign:['No alignment','无对齐'],causal:['Past only','仅过去帧']
};
const main=['support','deepsemi','deepinterp','fast','srdtrans','deepcad'];
const zh=()=>document.documentElement.dataset.lang==='zh';
const t=(en,cn)=>zh()?cn:en;
const el=(tag,cls,txt)=>{
 const a=document.createElement(tag);
 if(cls)a.className=cls;
 if(txt!=null)a.textContent=txt;
 return a;
};
const elem=(tag,cls,items)=>{const a=el(tag,cls);a.append(...items);return a};
function label(a,text){a.setAttribute('aria-label',text);}
function btn(kind){
 const b=el('button','ms-action ms-'+kind);b.type='button';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 20 20');svg.setAttribute('width','16');svg.setAttribute('height','16');svg.setAttribute('aria-hidden','true');
 const v={play:'M5 3 17 10 5 17Z',pause:'M5 3h3v14H5zM12 3h3v14h-3z',prev:'M14 3 7 10l7 7H10L3 10l7-7Z',next:'M6 3l7 7-7 7h4l7-7-7-7Z'};
 path.setAttribute('fill','currentColor');path.setAttribute('d',v[kind]);svg.append(path);b.append(svg);
 b.icon=value=>path.setAttribute('d',v[value]);return b;
}
async function decode(file,poster){
 const img=new Image();
 img.decoding='async';
 img.src=file;
 await img.decode();
 const nw=poster?256:1280,nh=poster?256:512;
 if(img.naturalWidth!==nw||img.naturalHeight!==nh)throw new Error('Invalid motion sequence dimensions');
 const surface=el('canvas');surface.width=nw;surface.height=nh;
 const ctx=surface.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(img,0,0);
 const rgba=ctx.getImageData(0,0,nw,nh).data,u8=new Uint8Array(nw*nh);
 for(let i=0;i<u8.length;i++)u8[i]=rgba[i*4];
 surface.width=surface.height=1;
 return u8;
}
function paint(canvas,pixels,frame,poster,lut){
 const x=poster?0:frame%5*256,y=poster?0:Math.floor(frame/5)*256,step=poster?256:1280;
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
 const result=ctx.createImageData(256,256),out=result.data;
 let n=0;
 for(let row=0;row<256;row++){
  let j=(row+y)*step+x;
  for(let k=0;k<256;k++){
   const c=lut[pixels[j++]];
   out[n++]=c[0];out[n++]=c[1];out[n++]=c[2];out[n++]=255;
  }
 }
 ctx.putImageData(result,0,0);
}
async function originalIndex() {
 const target=new URL('index.json',dir);target.search=new URL(import.meta.url).search;
 const rsp=await fetch(target);
 if(!rsp.ok)throw new Error('Motion index unavailable');
 return rsp.json();
}
export async function enhanceMotion(host,scoreFor,source=null) {
 const meta=source?source.index:await originalIndex(),M=meta.methods;
 if(source && typeof scoreFor!=='function')throw new Error('Missing matched score guard');
 if(meta.first!==30||meta.last!==129||meta.selected!==(source?91:96)||meta.lut.length!==256)throw new Error('Unverified motion index');
 // Never show a comparison from one revision under scores from another.
 if(typeof scoreFor==='function'){
  for(const key of ['raw','ours',...main]){
   const value=Number.parseFloat(scoreFor(key));
   if(!Number.isFinite(value)||!Number.isFinite(M[key]?.score)||Math.abs(value-M[key].score)>.0052)throw new Error('Motion scores changed, keeping the static viewer');
  }
 }
 const best=main.reduce((u,v)=>M[u].score>=M[v].score?u:v);
 const play=btn('play'),prev=btn('prev'),next=btn('next');
 const row=el('div','ms-selectors'),view=el('div','ms-motion');view.setAttribute('role','group');
 const clock=el('input','ms-clock');clock.type='range';clock.min=String(meta.first);clock.max=String(meta.last);clock.step='1';clock.value=String(meta.selected);
 const which=el('output','ms-index'),role=el('span','ms-speed','0.2×');
 const wipe=el('div','ms-platform');wipe.style.setProperty('--divider','50%');
 const knob=el('span','ms-handle');knob.setAttribute('aria-hidden','true');
 const status=el('span','ms-status');status.role='status';status.hidden=true;
 const control=el('div','ms-divider');control.role='slider';control.tabIndex=0;
 control.setAttribute('aria-valuemin','0');control.setAttribute('aria-valuemax','100');
 const states=[];
 const cache=new Map();
 const sheet=(key,index,poster=false)=>{
   const record=M[key],asset=poster?{file:record.poster,sha256:record.poster_sha}:record.sheets[index];
   const s=asset.file;
   if(cache.has(s)){const val=cache.get(s);cache.delete(s);cache.set(s,val);return val}
   const v=(source ? source.read(poster?{...asset,bytes:record.poster_bytes}:asset,poster,decode)
                   : decode(url(s,asset.sha256),poster)).catch(err=>{cache.delete(s);throw err});
   cache.set(s,v);if(cache.size>(source?22:16))cache.delete(cache.keys().next().value);
   return v;
 };
 let current=meta.selected,desired=current,serial=0,running=false,timer=null,retry=null,drag=null,percent=50;
 for(const [i,key] of [best,'ours'].entries()){
    const canvas=el('canvas','ms-half ms-half-'+i);canvas.width=256;canvas.height=256;canvas.setAttribute('role','img');
    const select=el('select'),score=el('span','ms-score'),wrap=elem('label','pick ms-choice',[select,score]);
    for(const name of Object.keys(names)){
      if(source && !Object.hasOwn(M,name))continue;
      const o=el('option',null,names[name][0]);o.value=name;select.append(o)}
    select.value=key;
    states.push({canvas,select,score,wrap});
    row.append(wrap);wipe.append(canvas);
 }
 wipe.append(control,knob,status);
 const bar=elem('div','ms-strip',[play,prev,clock,next,which,role]);
 view.append(wipe,row,bar);
 function position(n){
    percent=Math.max(0,Math.min(n,100));
    wipe.style.setProperty('--divider',percent+'%');
    control.setAttribute('aria-valuenow',String(Math.round(percent)));
    control.setAttribute('aria-valuetext',t('Left side '+Math.round(percent)+'%', '左侧 '+Math.round(percent)+'%'));
 }
 function scrub(e){
   const r=wipe.getBoundingClientRect();
   if(r.width>0)position(100*(e.clientX-r.left)/r.width);
 }
 control.onpointerdown=e=>{if(e.button!==0||!e.isPrimary)return;drag=e.pointerId;control.setPointerCapture(drag);scrub(e)};
 control.onpointermove=e=>{if(e.pointerId===drag&&control.hasPointerCapture(drag))scrub(e)};
 control.onlostpointercapture=control.onpointercancel=control.onpointerup=()=>{drag=null};
 control.onkeydown=e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  const changes={ArrowLeft:-2,ArrowRight:2,ArrowUp:2,ArrowDown:-2,PageUp:10,PageDown:-10};
  if(e.key==='Home')position(0);else if(e.key==='End')position(100);
  else if(e.key in changes)position(percent+changes[e.key]);else return;
  e.preventDefault();e.stopPropagation();
 };
 function playLabel(){
   which.setAttribute('aria-live',running?'off':'polite');
   play.icon(running?'pause':'play');
   play.setAttribute('aria-pressed',String(running));label(play,running?t('Pause','暂停'):t('Play 100 frames in slow motion','慢放全部 100 帧'));
 }
 function showText(){
    which.textContent=t('Frame '+current,'第 '+current+' 帧');
    clock.setAttribute('aria-valuetext',which.textContent);
    for(const a of states){
      let key=a.canvas.dataset.method||a.select.value;
      a.score.textContent=M[key].score==null?t('Clean','参考'):M[key].score.toFixed(2)+' dB';
      a.wrap.classList.toggle('ours',key==='ours');
      label(a.canvas,t(...names[key])+' · '+which.textContent);
    }
 }
 function redraw(){
    states.forEach((a,i)=>{
        for(const o of a.select.options)o.textContent=t(...names[o.value]);
        label(a.select,i?t('Right image','右图'):t('Left image','左图'));
    });
    label(view,t('Simulated fast motion, 100 matched frames','高速运动模拟，100 帧同步对照'));
    label(control,t('Reveal either side of the comparison','拖动分隔线比较两侧'));
    label(clock,t('Displayed frame, 30 through 129','选择帧，范围 30 至 129'));
    label(prev,t('Previous frame','上一帧'));label(next,t('Next frame','下一帧'));
    role.title=t('6 frames per second, one fifth of the simulated rate','每秒 6 帧，按模拟帧率的五分之一播放');
    showText();playLabel();position(percent);
 }
 function stop(){running=false;clearTimeout(timer);playLabel()}
 function tick(){return running&&move(current===meta.last?meta.first:current+1)}
 function later(start){
    if(!running)return;
    clearTimeout(timer);
    timer=setTimeout(tick,Math.max(5,1000/6-(performance.now()-start)));
 }
 async function move(requested){
   const start=performance.now(),id=++serial;
   desired=requested;clock.value=String(requested);
   const keys=states.map(a=>a.select.value),poster=requested===meta.selected,slot=Math.floor((requested-meta.first)/10);
   view.dataset.changing=states.some((a,i)=>a.canvas.dataset.method!==keys[i])?'yes':'no';
   clearTimeout(retry);status.hidden=true;view.setAttribute('aria-busy','true');
   retry=setTimeout(()=>{if(serial===id){status.textContent=t('Loading matched frames…','正在载入同一时刻的图像…');status.hidden=false}},180);
   try{
     const both=await Promise.all(keys.map(k=>sheet(k,slot,poster)));
     if(id!==serial)return;
     current=requested;
     states.forEach((a,i)=>{
        paint(a.canvas,both[i],(current-meta.first)%10,poster,meta.lut);
        a.canvas.dataset.frame=String(current);a.canvas.dataset.method=keys[i];
     });
     clearTimeout(retry);status.hidden=true;view.dataset.frame=String(current);
     view.dataset.changing='no';view.setAttribute('aria-busy','false');
     showText();
     if(running){
        if((current-meta.first)%10>=4)keys.forEach(k=>sheet(k,(slot+1)%10).catch(()=>{}));
        later(start)
     }
   }catch(err){
     if(id!==serial)return;
     clearTimeout(retry);stop();desired=current;clock.value=String(current);
     if(!view.isConnected)throw err;
     states.forEach(a=>a.select.value=a.canvas.dataset.method);
     status.textContent=t('Frame unavailable. Try again.','帧载入失败，请重试。');status.hidden=false;
     view.dataset.changing='no';view.setAttribute('aria-busy','false');showText()
   }
 }
 play.onclick=()=>{if(running){stop();return}running=true;playLabel();tick()};
 const step=direction=>{stop();move(meta.first+(desired-meta.first+100+direction)%100)};
 prev.onclick=()=>step(-1);next.onclick=()=>step(1);
 for(const a of states)a.select.onchange=()=>{stop();move(desired)};
 clock.oninput=e=>{
   stop();
   const frame=+clock.value;
   if(source && e.isTrusted){
     // Native changes commit on release. Coalesce intermediate drag events.
     timer=setTimeout(()=>move(frame),110);
   }else move(frame);
 };
 if(source)clock.onchange=()=>{stop();if(+clock.value!==desired)move(+clock.value)};
 redraw();
 await move(current);
 if(!host.isConnected||!view.dataset.frame)return;
 const observer=new MutationObserver(redraw);
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-lang','lang']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 if('IntersectionObserver' in window){
   const visible=new IntersectionObserver(entries=>{if(entries[0]&&!entries[0].isIntersecting)stop()});
   visible.observe(view);
 }
 host.replaceChildren(view);
 host.classList.add('motion-ready');
}

