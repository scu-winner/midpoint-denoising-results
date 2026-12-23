/* One sensor series. Every displayed image is drawn by integer index into a lossless display sheet. */
const by=id=>document.getElementById(id),root=document.documentElement;
const zh=()=>root.lang==='zh',say=(en,cn)=>zh()?cn:en;
const names={raw_linear:['Linear','线性插值'],raw_dis:['Raw + flow','光流插值'],raw_filtered:['Flow + blur','光流加平滑'],raw:['Cubic','三次插值'],support:['SUPPORT'],deepsemi:['DeepSeMi'],deepinterp:['DeepInterp'],fast:['FAST'],srdtrans:['SRDTrans'],deepcad:['DeepCAD-RT'],ours:['MidSpot'],gt:['Measured','实测中间帧']};
const name=m=>names[m][zh()?1:0]||names[m][0];
const mark=(el,value)=>el.setAttribute('aria-label',value);
const route=new URL(location.href);
let d,t=29,win='center',method='',playing=false,timer=0,generation=0,hasGrid=false,playingSince=0;
const sheet=new Map(),inflight=new Map(),thumb=new Map();
const make=(s,cls)=>{const e=document.createElement(s);if(cls)e.className=cls;return e};
const refs=()=>new URLSearchParams(location.search);
let navigating;
const setURL=()=>{clearTimeout(navigating);navigating=setTimeout(syncURL,90)};
function syncURL(){
 if(!d||!method)return;
 for(const [k,v] of Object.entries({lang:root.lang,theme:root.dataset.theme,frame:String(2*t+1),view:win,compare:method})){
   if(k==='theme'&&v==='light'||k==='frame'&&t===29||k==='compare'&&v===d.best||k==='view'&&v==='center')route.searchParams.delete(k);
   else route.searchParams.set(k,v);
 }
 if(location.href!==route.href)history.replaceState(null,'',route);
};
function showError(en,cn){
 const node=by('error');node.hidden=false;node.textContent=say(en,cn);
}
function menu(){
 spectrum();
 by('language').textContent=say('中文','EN');
 by('home').href=by('return').href='../?lang='+root.lang+'#figures';
 by('calcium').href='../calcium-122/?lang='+root.lang;
 mark(by('theme'),say('Change theme','切换配色'));
 mark(by('language'),say('Switch to Chinese','切换为英文'));
 mark(by('prev'),say('Previous measured target','上一个目标帧'));
 mark(by('next'),say('Next measured target','下一个目标帧'));
 mark(by('viewer'),say('Paired estimates and recorded exposures','同一时刻的估计值和实测值'));
 mark(by('clock'),say('Select target time','选择中间时刻'));mark(by('method'),say('Select baseline','选择对照方法'));
 mark(by('grid'),say('Comparison methods','全部对照方法'));
 document.title=say('MidSpot · 200 Hz cardiac imaging','MidSpot · 200 Hz 心脏成像');
 for(const opt of by('method').options)opt.textContent=name(opt.value);
 for(const [m,a] of thumb){a.title.textContent=name(m);mark(a.button,say('Compare with ','对照方法 ')+name(m))}
 playLabel();
}
by('theme').onclick=()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';setURL()};
by('language').onclick=()=>{root.lang=zh()?'en':'zh';menu();if(method)draw();setURL()};
function playLabel(){
 by('play').setAttribute('aria-pressed',String(playing));
 by('playName').textContent=playing?say('Pause','暂停'):say('Play','播放');
 mark(by('play'),playing?say('Pause','暂停'):say('Play at one twentieth speed','以 1/20 倍速度播放'));
 by('playIcon').setAttribute('d',playing?'M5 3h3v14H5zM12 3h3v14h-3Z':'M5 3 17 10 5 17Z');
}
async function loadAsset(m){
 if(sheet.has(m))return sheet.get(m);
 if(inflight.has(m))return inflight.get(m);
 const run=async()=>{
   const a=d.assets[m];
   const img=new Image();img.decoding='async';img.src=a.src+'?v='+a.sha.slice(0,14);await img.decode();
   const w=m==='strips'?a.w:a.w*10,h=m==='strips'?a.h:a.h*15;
   if(img.naturalWidth!==w||img.naturalHeight!==h)throw Error('Size mismatch');
   const canvas=make('canvas');canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(img,0,0);
   const v=ctx.getImageData(0,0,w,h).data,b=new Uint8Array(w*h);
   for(let i=0;i<b.length;i++)b[i]=v[4*i];
   canvas.width=canvas.height=1;
   const result={a,w,b};sheet.set(m,result);return result;
 };
 const op=run().finally(()=>inflight.delete(m));inflight.set(m,op);return op;
}
function pixels(c,source,xx,yy){
 const {w,b}=source,ctx=c.getContext('2d',{alpha:false,willReadFrequently:true}),im=ctx.createImageData(c.width,c.height);
 const p=im.data;let off=0;
 for(let row=0;row<c.height;row++){
   let j=(row+yy)*w+xx;
   for(let i=0;i<c.width;i++){
      const v=d.lut[b[j++]];p[off++]=v[0];p[off++]=v[1];p[off++]=v[2];p[off++]=255;
   }
 }
 ctx.putImageData(im,0,0);
}
function paint(c,m,i){
 const v=sheet.get(m),a=v.a;
 if(i<0||i>=a.frames)throw Error('Frame outside sequence');
 const [y,x]=d.windows[win];
 const x0=m==='overview'?0:x-d.bounds[1],y0=m==='overview'?0:y-d.bounds[0];
 pixels(c,v,i%10*a.w+x0,Math.floor(i/10)*a.h+y0);
 c.dataset.sample=i;c.dataset.arm=m;c.dataset.window=win;
 const frame=m==='input'?2*i:2*i+1;
 const label=m==='input'?say('Input','输入帧'):m==='overview'?say('Measured field','实测全视野'):name(m);
 mark(c,label+' · '+frame+' · '+5*frame+' ms');
}
function cuts(){
 for(const [id,m] of [['baseCut',method],['oursCut','ours'],['gtCut','gt']]){
   const c=by(id),slot=d.order.indexOf(m)+(win==='center'?0:d.order.length);
   if(c.dataset.slot!=slot)pixels(c,sheet.get('strips'),0,slot*96);
   c.dataset.slot=slot;
   mark(c,name(m)+say(' · vertical section over time',' · 纵向时空切片'));
 }
 by('viewer').style.setProperty('--pointer',100*(t+.5)/149+'%');
}
const local=m=>d.arms[m].views[win].rmse[t];
function thumbFrame(m){
 const q=thumb.get(m);
 if(q.button.disabled||!sheet.has(m))return;
 paint(q.img,m,t);
 q.error.textContent=local(m).toFixed(2);
 q.button.setAttribute('aria-pressed',String(m===method));
}
function draw(){
 if(!method||!d||!sheet.has(method))return;
 const n=2*t+1;
 by('clock').value=String(t);
 by('clock').setAttribute('aria-valuetext',n+' · '+(n*5)+' ms');
 by('time').textContent=n*5+' ms';by('sample').textContent=say('Frame '+n,'第 '+n+' 帧');
 by('index').textContent=(t+1)+' / 149';
 for(const k of ['original','center'])by(k).setAttribute('aria-pressed',String(win===k));
 for(const [id,m,i] of [['before','input',t],['after','input',t+1],['base',method,t],['ours','ours',t],['gt','gt',t],['overview','overview',t]])paint(by(id),m,i);
 cuts();
 const [y,x]=d.windows[win];by('box').style.top=100*y/512+'%';by('box').style.left=100*x/512+'%';
 by('baseName').textContent=name(method);
 for(const [id,k] of [['Base',method],['Ours','ours']]){
    by('local'+id).textContent=local(k).toFixed(2);
    by('field'+id).textContent=d.arms[k].psnr.toFixed(2)+' dB';
 }
 const a=d.arms.ours,b=d.arms[method];
 const wins=a.frame_mse.reduce((n,e,i)=>n+(e<b.frame_mse[i]),0);
 const here=local('ours')<local(method)?'MidSpot':name(method);
 const equal=Math.abs(local('ours')-local(method))<.005;
 const en=equal?'The current crop errors are nearly equal.':here+' has less error in this crop.';
 const cn=equal?'当前两种方法的局部误差近似相等。':here+' 在当前视野内的误差更小。';
 by('win').textContent=say(en+' Across the full field, MidSpot has lower error than '+name(method)+' at '+wins+' of 149 times.',cn+(wins===149?'按完整视野计算，MidSpot 在全部 149 帧上的误差都低于 '+name(method)+'。':'按完整视野计算，149 帧中有 '+wins+' 帧的 MidSpot 误差低于 '+name(method)+'。'));
 if(hasGrid)for(const m of thumb.keys())thumbFrame(m);
 by('viewer').dataset.frame=n;by('viewer').dataset.method=method;by('viewer').dataset.view=win;
}
function stop(){playing=false;clearTimeout(timer);playLabel();setURL()}
function step(to){stop();t=(to+149)%149;draw();setURL()}
function tick(){
 if(!playing)return;
 t=(t+1)%149;draw();
 playingSince+=200;const now=performance.now();
 if(playingSince<now)playingSince=now;
 timer=setTimeout(tick,Math.max(1,playingSince-now));
}
by('play').onclick=()=>{if(playing)return stop();playing=true;playLabel();playingSince=performance.now();tick()};
by('next').onclick=()=>step(t+1);by('prev').onclick=()=>step(t-1);
by('reset').onclick=()=>{win='center';step(29)};
by('clock').oninput=e=>step(+e.target.value);
for(const k of ['center','original'])by(k).onclick=()=>{win=k;step(t)};
for(const c of document.querySelectorAll('.cut')){
 c.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  const r=c.getBoundingClientRect();step(Math.min(148,Math.max(0,Math.floor(149*(e.clientX-r.left)/r.width))));
 };
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
async function choose(k,scroll=false){
 if(!thumb.has(k))return;
 stop();const id=++generation;
 by('method').value=k;by('mainGrid').setAttribute('aria-busy','true');by('error').hidden=true;
 try{
    await loadAsset(k);if(generation!==id)return;
    method=k;draw();setURL();
    if(scroll)by('viewer').scrollIntoView({behavior:'instant',block:'start'});
 }catch{
    if(generation!==id)return;
    by('method').value=method;showError('Comparison failed to load. The previous pair is retained.','对照图像未能加载，已保留之前的一组。');
 }finally{if(generation===id)by('mainGrid').setAttribute('aria-busy','false')}
}
by('method').onchange=e=>choose(e.target.value);
async function populate(){
 if(hasGrid)return;hasGrid=true;
 const queue=Array.from(thumb.keys()).sort(k=>sheet.has(k)?-1:1);
 async function worker(){
   while(queue.length){
    const k=queue.shift(),a=thumb.get(k);
    try{await loadAsset(k);a.button.disabled=false;thumbFrame(k)}
    catch{a.button.classList.add('failed');a.error.textContent=say('Unavailable','未加载')}
   }
 }
 await Promise.all([worker(),worker(),worker()]);
 by('grid').dataset.complete='yes';
}
function spectrum(){
 if(!d?.spectrum)return;
 const section=by('sec').value,pool=by('pool').value,support=by('support').value;
 const source=d.spectrum.sections[section],data=source.cells[pool+'_'+support];
 by('sec').options[0].textContent=say('30 · Fig. 4','30 · 图 4');
 by('sec').options[1].textContent=say('29 · adjacent','29 · 相邻面');
 by('support').options[0].textContent=say('All 149','全部 149 帧');
 by('support').options[1].textContent=say('Inner 117','中间 117 帧');
 mark(by('spectralTable'),say('Frequency errors of eleven methods','十一种方法的频带相对误差'));
 const body=by('bandRows');body.replaceChildren();
 for(const key of d.order.slice(0,-1)){
  const row=make('tr');row.dataset.key=key;
  if(key==='ours')row.className='highlight';
  const label=make('th');label.scope='row';label.textContent=name(key);row.append(label);
  for(const [i,v] of data.arms[key].entries()){
    const td=make('td');td.textContent=v.toFixed(5);
    if(key===data.best[i])td.className='strongest';row.append(td);
  }
  body.append(row);
 }
 const b=data.best[3],delta=data.arms[b][3]-data.arms.ours[3];
 const en=delta>0?'lower':delta<0?'higher':'unchanged';
 const cn=delta>0?'低':delta<0?'高':'相同';
 const q=Math.abs(delta).toFixed(4),r=data.spatial['25-50'].toFixed(3);
 by('bandLead').textContent=say('At 25–50 Hz, the relative error of MidSpot is '+q+' '+en+' than '+name(b)+', the best control in this band.',
 '在 25–50 Hz，MidSpot 的相对误差比该频段最强对照 '+name(b)+' '+cn+' '+q+'。');
 const enRun=section==='30'?'The same runs as Fig. 4 are used.':'Only the original runs are available for plane 29.';
 const cnRun=section==='30'?'采用图 4 的对应输出。':'第 29 层只使用保存齐全的原训练量版本。';
 by('bandInfo').textContent=say(enRun+' Bold indicates the strongest control per column. The two planes come from separate movies of the same heart. Inner 117 omits 16 targets at each end. At 25–50 Hz, interleaved pixel groups agree at r = '+r+'. This check reflects one noisy recording.',
 cnRun+'粗体标出该列最强对照。两个切面来自同一颗心脏的两段录像。中间 117 帧去掉首尾各 16 帧。25–50 Hz 内，交错分组的两组像素同相相关为 '+r+'，用来检查含噪参考的空间一致性。');
}
for(const k of ['sec','pool','support'])by(k).onchange=spectrum;
by('bandStudy').addEventListener('toggle',()=>{if(by('bandStudy').open){stop();spectrum()}});


async function main(){
 menu();
 const link=new URL('data.json',import.meta.url);link.search=new URL(import.meta.url).search;
 const resp=await fetch(link);
 if(!resp.ok)throw Error('No measurements');
 d=await resp.json();
 if(d.n!==149||d.t0!==29||d.order.length!==12||d.lut.length!==256||!d.assets.overview)throw Error('Incomplete data');
 const params=refs(),f=Number(params.get('frame'));
 if(Number.isInteger(f)&&f%2===1&&f<=297)t=(f-1)/2;
 if(params.get('view')==='original')win='original';
 for(const m of d.order.slice(0,-2)){
   const opt=make('option');opt.value=m;opt.textContent=name(m);by('method').append(opt);
   const button=make('button'),title=make('span'),img=make('canvas'),error=make('span');
   button.type='button';button.disabled=true;button.dataset.key=m;button.className='thumb';
   button.onclick=()=>choose(m,true);img.width=img.height=96;error.textContent='…';
   button.append(title,img,error);by('grid').append(button);thumb.set(m,{button,title,img,error});
 }
 const requested=thumb.has(params.get('compare'))?params.get('compare'):d.best;
 by('method').value=requested;
 await Promise.all(['gt','input','overview','ours','strips',requested].map(loadAsset));
 method=requested;menu();draw();
 by('load').hidden=true;by('viewer').hidden=false;
 if('IntersectionObserver' in window){
    const observe=new IntersectionObserver(items=>{if(items[0].isIntersecting){observe.disconnect();populate()}},{rootMargin:'300px 0px 300px 0px'});
    observe.observe(by('grid'));
    const stopHidden=new IntersectionObserver(items=>{if(!items[0].isIntersecting&&playing)stop()});
    stopHidden.observe(by('mainGrid'));
 }else populate();
}
main().catch(()=>{by('load').hidden=true;showError('The images could not be loaded. Reload to retry.','图像载入失败，请刷新重试。')});
