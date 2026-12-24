'use strict';
(()=>{
 const d=window.VOLUME_INSPECTION,by=k=>document.getElementById(k),root=document.documentElement;
 const zh=()=>root.lang==='zh',str=(en,cn)=>zh()?cn:en;
 const {width:w,height:h,depth:depth}=d,N=w*h;
 const fixed={azimuth:30,altitude:40,full:false,z:14,y:28,lines:true},state={...fixed,method:'deepcad'};
 const list=d.order.filter(k=>k!=='gt'&&k!=='ours');
 const names={raw:['Raw','原始输入'],support:['SUPPORT'],deepsemi:['DeepSeMi'],deepinterp:['DeepInterp'],fast:['FAST'],srdtrans:['SRDTrans'],deepcad:['DeepCAD-RT'],ours:['MidSpot'],default:['Default','默认版'],gt:['High dose','高剂量参考']};
 const name=k=>names[k][zh()?1:0]||names[k][0];
 const dataset={},items=[],label=(node,x)=>node.setAttribute('aria-label',x);
 const arms=()=>[['base',state.method],['ours','ours'],['gt','gt']];
 const paint3d=volumeRenderer(d);
 const now=new URLSearchParams(location.search);
 root.lang=now.get('lang')==='zh'?'zh':'en';
 if(now.get('theme')==='dark')root.dataset.theme='dark';
 function axisKey(k){return k==='z'?'Z':'Y'}
 async function prepare(k){
  let sheet;
  for(let attempt=0;attempt<3;attempt++){
   try{sheet=new Image();sheet.src=d.packs[k].url;await sheet.decode();break}
   catch(err){if(attempt===2)throw err;await new Promise(r=>setTimeout(r,250*(attempt+1)))}
  }
  if(sheet.naturalWidth!==6*w||sheet.naturalHeight!==8*h)throw Error('Invalid dimensions');
  const canvas=document.createElement('canvas');canvas.width=w*6;canvas.height=h*8;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(sheet,0,0);
  const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  const arr=new Uint8Array(N*depth*3);let i=0;
  for(let z=0;z<depth;z++)for(let y=0;y<h;y++){
    let offset=(((z/6|0)*h+y)*6*w+(z%6)*w)*4;
    for(let x=0;x<w;x++,offset+=4){
       arr[i++]=data[offset];arr[i++]=data[offset+1];arr[i++]=data[offset+2];
    }
  }
  if(globalThis.crypto?.subtle){
   const bytes=await crypto.subtle.digest('SHA-256',arr.buffer);
   const hex=[...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('');
   if(hex!==d.packs[k].packed)throw Error('Corrupt volume');
  }
  canvas.width=canvas.height=1;dataset[k]=arr;
 }
 let ready=false,busy=null,finish=null;
 function section(canvas,k,mode){
  const v=dataset[k],size=mode==='roi'?64:w,rows=mode==='xz'?depth:mode==='roi'?64:h;
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true}),out=ctx.createImageData(size,rows);
  let n=0;
  for(let y=0;y<rows;y++){
   let start=(mode==='xz'?N*y+(state.y-24)*w:state.z*N+y*w+(mode==='roi'?8*w+28:0))*3+2;
   for(let x=0;x<size;x++){
    const color=d.lut[v[start+x*3]];
    out.data[n++]=color[0];out.data[n++]=color[1];out.data[n++]=color[2];out.data[n++]=255;
   }
  }
  ctx.putImageData(out,0,0);
  canvas.dataset.arm=k;canvas.dataset.plane=mode==='xz'?state.y:state.z;
  label(canvas,name(k)+' · '+(mode==='xz'?'XZ, Y = '+state.y:'XY, Z = '+state.z))
 }
 function sync(){
  by('method').value=state.method;
  by('full').setAttribute('aria-pressed',String(state.full));by('sub').setAttribute('aria-pressed',String(!state.full));
  by('lines').checked=state.lines;
  for(const k of ['z','y']){by(k).value=String(state[k]);by(k+'value').textContent=state[k];by(k).setAttribute('aria-valuetext',axisKey(k)+' = '+state[k])}
  by('sections').classList.toggle('clean',!state.lines);
  by('sections').style.setProperty('--yy',100*(state.y-24+.5)/h+'%');
  by('sections').style.setProperty('--zz',100*(state.z+.5)/depth+'%');
  const start=Math.min(28,Math.max(0,state.z-8));
  by('range').textContent=state.full?'100 × 80 × 48    ·    Z 0–47':'80 × 80 × 20    ·    Z '+start+'–'+(start+19);
  by('angle').textContent=str('Azimuth ','方位 ')+Math.round(state.azimuth)+'°  /  '+str('Elevation ','仰角 ')+Math.round(state.altitude)+'°';
  by('baselineText').textContent=name(state.method)+'   '+d.packs[state.method].benchmark.toFixed(2)+' dB'+(state.method==='deepinterp'?str('   ·   shown run 27.12 dB','   ·   当前图像对应 27.12 dB'):'');
  const lead=d.packs.ours.benchmark-d.packs[state.method].benchmark;
  by('compareText').textContent='MidSpot   '+d.packs.ours.benchmark.toFixed(2)+' dB    ('+(lead>=0?'+':'')+lead.toFixed(2)+' dB)';
 }
 function slices(){
  if(!ready)return;
  for(const [id,k] of arms()){
   section(by(id+'XY'),k,'xy');section(by(id+'XZ'),k,'xz');
   label(by(id),name(k)+str(' · drag or use arrow keys to rotate',' · 拖动或用方向键旋转'));
  }
  for(const {key,img,el} of items){
   if(img.dataset.plane!=state.z)section(img,key,'roi');
   el.setAttribute('aria-pressed',String(key===state.method));
  }
 }
 function render(fast=false){
  if(!ready)return;
  sync();
  for(const [id,k] of arms())paint3d(by(id),k,dataset[k],state,fast);
  by('backend').textContent=by('ours').dataset.backend==='webgl2'?str('Volume rendering · WebGL 2','体绘制 · WebGL 2'):str('Volume rendering · CPU','体绘制 · CPU');
  by('workspace').dataset.quality=fast?'preview':'final';
  by('workspace').dataset.method=state.method;
 }
 function schedule(preview=false,sections=true){
  if(busy!==null)cancelAnimationFrame(busy);
  clearTimeout(finish);if(preview)by('workspace').dataset.quality='preview';
  busy=requestAnimationFrame(()=>{busy=null;if(sections)slices();render(preview)});
  if(preview)finish=setTimeout(()=>schedule(false,false),145)
 }
 function select(k){
  state.method=k;
  if(k==='ours')state.method='default';
  schedule();
 }
 function move(az,el,drag=false){
  state.azimuth=(az%360+540)%360-180;state.altitude=Math.min(90,Math.max(-89.99,el));
  schedule(drag,false)
 }
 function menu(){
  const back=new URL('../',location.href);back.searchParams.set('lang',root.lang);
  back.searchParams.set('theme',root.dataset.theme||'light');back.hash='figures';
  document.querySelector('.brand').href=back.href;by('backlink').href=back.href;
  by('lang').textContent=zh()?'EN':'中文';
  label(by('theme'),str('Change theme','更换配色'));label(by('method'),str('Compare with','选择对照'));
  label(by('depth'),str('Visible depth','显示深度'));
  for(const x of by('method').options)x.textContent=name(x.value);
  for(const {key,title,el}of items){
    title.textContent=name(key);label(el,key==='ours'?str('Compare against default MidSpot','比较默认版和论文版'):str('Compare with ','对照方法 ')+name(key))
  }
  document.title=str('MidSpot · Three-dimensional microscopy','MidSpot · 显微体积对照');
  if(ready){sync();slices();render()}
 }
 by('lang').onclick=()=>{root.lang=zh()?'en':'zh';menu()};
 by('theme').onclick=()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';menu()};
 by('method').onchange=e=>select(e.target.value);
 by('full').onclick=()=>{state.full=true;schedule()};
 by('sub').onclick=()=>{state.full=false;schedule()};
 by('lines').onchange=e=>{state.lines=e.target.checked;schedule()};
 by('reset').onclick=()=>{Object.assign(state,fixed,{method:'deepcad'});schedule()};
 by('top').onclick=()=>move(0,90);
 by('side').onclick=()=>move(0,0);
 by('z').oninput=e=>{state.z=Number(e.target.value);schedule(true)};
 by('y').oninput=e=>{state.y=Number(e.target.value);sync();slices()};
 for(const [id] of arms()){
   const canvas=by(id);let pointer=null;
   canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,startAz:state.azimuth,startEl:state.altitude};
    canvas.setPointerCapture(pointer.id);
   };
   canvas.onpointermove=e=>{
    if(!pointer||e.pointerId!==pointer.id)return;
    const scale=196/canvas.getBoundingClientRect().width;
    move(pointer.startAz-(e.clientX-pointer.x)*scale,pointer.startEl+(e.clientY-pointer.y)*scale,true);
   };
   canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(pointer&&e.pointerId===pointer.id){pointer=null;schedule(false,false)}
   };
   canvas.onkeydown=e=>{
    let step=e.shiftKey?15:4,az=state.azimuth,el=state.altitude;
    if(e.key==='ArrowRight')az-=step;else if(e.key==='ArrowLeft')az+=step;
    else if(e.key==='ArrowUp')el+=step;else if(e.key==='ArrowDown')el-=step;else return;
    e.preventDefault();move(az,el,true)
   };
   for(const tag of ['XY','XZ']){
    const c=by(id+tag);
    c.onclick=e=>{
     const r=c.getBoundingClientRect(),a=Math.min(.999999,Math.max(0,(e.clientY-r.top)/r.height));
     if(tag==='XY'){state.y=24+Math.floor(a*h);sync();slices()}
     else{state.z=Math.floor(a*depth);schedule()}
    }
   }
 }
 async function start(){
  for(const k of list){
   const option=document.createElement('option');option.value=k;option.textContent=name(k);by('method').append(option);
  }
  for(const key of d.order.filter(k=>k!=='gt')){
   const el=document.createElement('button'),title=document.createElement('span'),img=document.createElement('canvas'),bottom=document.createElement('span');
   el.type='button';el.dataset.method=key;
   if(key==='ours')el.className='accent';
   img.width=img.height=64;bottom.textContent=d.packs[key].benchmark.toFixed(2)+' dB'+(key==='deepinterp'?' †':'');
   el.append(title,img,bottom);el.onclick=()=>{select(key);by('workspace').scrollIntoView({block:'start'})};
   items.push({key,el,img,title});by('matrix').append(el)
  }
  menu();await Promise.all(d.order.map(prepare));
  ready=true;by('workspace').hidden=false;by('status').hidden=true;
  slices();render();
 }
 start().catch(e=>{by('workspace').hidden=true;by('status').hidden=false;
   by('status').textContent=str('Some images could not be verified. Please reload the page.','部分切片未能通过校验，请重新载入本页。');console.error(e)});
})();
