'use strict';
(() => {
const $=id=>document.getElementById(id);
const raw=window.MICROSCOPY_DATA,stats=window.FLUORESCENCE_READOUTS;
const names={support:'SUPPORT',deepsemi:'DeepSeMi',deepinterp:'DeepInterp',fast:'FAST',srdtrans:'SRDTrans',deepcad:'DeepCAD-RT',midspot:'MidSpot'};
const methods=['raw',...Object.keys(names).slice(0,-1)];
const qs=new URLSearchParams(location.search);
let zh=qs.has('lang') ? qs.get('lang')==='zh' : (document.documentElement.dataset.default==='zh'||navigator.language.startsWith('zh'));
let selected=0,frame=raw.timeIndex,all=true,timer=null,token=0,buffer=null;
const t=(a,b)=>zh?b:a;
const labels={
 lab:['Temporal fidelity','时间保真度'],
 study:['Independent recordings   /   jGCaMP8f','独立记录   /   jGCaMP8f'],
 title:['Two-photon calcium imaging at 122 Hz','122 Hz 双光子钙成像'],
 lede:['Six mice, 48,768 withheld frames. Compare estimates at the same time and place, then check them against the image the microscope actually recorded.','6 只小鼠，共 48,768 个留出帧。先比较各方法在同一时刻、同一位置的重建，再对照显微镜实际拍到的图像。'],
 record:['Recording','记录'],method:['Compare with','对照方法'],synthesis:['Baseline interpolation','基线插值方式'],output:['MidSpot output','MidSpot 输出'],
 lin:['Linear','线性插值'],cub:['Natural cubic','自然三次样条'],original:['Original network','原始网络'],supplement:['4 modes (pilot)','四分量校正（探索）'],
 measured:['Recorded frame','实测帧'],response:['Cell fluorescence change','细胞荧光变化'],reset:['Reset','复位'],
 stripnote:['Select any comparator to enlarge it above. All nine views advance together.','点选任一对照方法可在上方放大。九列图像同步切帧。'],
 summary:['Held-out evaluation','留出帧评估'],head2:['How closely do the estimates match?','不同方法与实测有多接近？'],
 all:['All six mice','全部 6 只'],one:['This recording','当前记录'],methodCol:['Method','方法'],
 correlation:['Change r ↑','变化相关性 ↑'],rmse:['RMSE (a.u.) ↓','RMSE（任意单位）↓'],
 scorenote:['The table uses every eligible frame in each movie, including those outside the displayed interval. PSNR uses one affine intensity fit per method per movie. RMSE is in original units. Change r is the mean spatial correlation of temporally differenced images.','表格使用各视频全部符合条件的帧，包含画面所示时间窗以外的帧。每种方法在每段视频上统一做一次线性亮度校准后计算 PSNR。RMSE 使用原始强度单位。变化相关性是逐时刻计算图像时间差分的空间相关性后取平均。'],
 head3:['Interpreting the comparison','如何解读这组结果'],
 sampleTitle:['What was withheld','哪些帧被留作验证'],
 sampling:['The models received only even frames, roughly 16.4 ms apart. They estimate the bracketed odd frames. The camera measurements are noisy. A denser output grid alone does not establish a gain in temporal resolution.','各模型仅以相隔约 16.4 ms 的偶数帧为输入，估计中间的奇数帧。实测图像本身有噪声。输出采样变密，不能单独证明实际时间分辨率提高。'],
 displayTitle:['Matched display','统一显示'],
 display:['Each crop follows the center of the supplied cell mask. The same intensity map applies to every method and every time in a recording. The trace shows the mean over the original cell mask after subtracting the mean of the first four plotted samples. It uses a common scale.','裁剪位置按原始细胞标注的中心确定。同一段视频的所有方法、所有时刻用同一亮度映射。曲线是原标注区域内的平均荧光减去显示窗前四个采样点的均值，纵轴尺度统一。'],
 peakTitle:['Where the method trails','仍然落后的地方'],
 peak:['Higher image scores did not always preserve peak height. Among the two movies with a fully comparable isolated-spike peak, raw cubic interpolation had smaller relative peak error than any learned method.','图像得分较高并不保证峰值准确。在能完整比较孤立放电峰值的两段视频中，直接对原始数据做三次样条插值的相对峰值误差小于所有学习型方法。'],
 pilotTitle:['Optional four-mode correction','可选四分量校正'],
 pilot:['This secondary estimate restores some changes shared across pixels. It was chosen on a separate GCaMP6 example and tested here after the original analysis. It improved change correlation in all six recordings, but some timing and peak errors remain.','探索性校正恢复了部分跨像素的共同变化。配置选自另一段 GCaMP6 数据，随后才在此处复测。六段视频的变化相关性都提高了，部分时序和峰值误差仍然存在。'],
 limitations:['Event selection, timing limits and source frames','事件选取、时序限制与源帧'],
 isolated:['The primary event analysis required at least ten isolated electrical discharges. Three movies met that count. Two had measurable peak amplitudes for all methods, and none supported a matched half-rise estimate for all methods. The electrical signal times the event. It is not a clean fluorescence target.','主要事件分析要求至少 10 次孤立放电。3 段满足计数要求，只有 2 段能比较所有方法的峰值，没有一段能完整比较所有方法的半上升时间。电信号用于确定事件时间，不能代替无噪声的荧光信号。'],
 bursts:['The displayed interval is anchored on the lower middle train onset by time, following a quiet period of 250 ms. This exploratory rule was set after the first movie was scored. The timestamp shows the actual offset from the electrode event, with no fitted shift.','每段从静默至少 250 ms 后的放电起点中，按时间排序选取中间一项，偶数个时取较早者。这条展示规则在首段计分后写定。时间按采集时间戳与放电起点之差计算，没有拟合时移。'],
 fitting:['All six comparison methods were trained once per recording with the project’s on-target implementations. For the primary table each method receives linear and natural cubic midpoint synthesis. The strongest learned control is chosen separately for each endpoint and reselected in each of 10,000 paired animal resamples. No adjustment for multiple comparisons was made.','六个基线使用项目内对应实现，每段记录分别训练一次。各基线都评估线性和自然三次样条两种中点插值。每个指标单独比较最强学习型对照，在 10,000 次按动物配对重采样中重新选取最强对照。未做多重比较校正。'],
 report:['Methods and results','方法与结果'],csv:['All measurements','全部数值'],coverage:['Exclusions','排除记录'],pairs:['Paired estimates','配对统计'],modesCsv:['Exploratory readout','探索性校正'],source:['Source','数据来源'],paper:['Indicator paper','原始论文'],
 attribution:['Raw movies and electrical timestamps are credited to the original authors. The fields, temporal splits, normalization, denoising and comparisons were prepared for this study.','原始视频和电生理时间戳来自原数据作者。裁剪、时序划分、亮度映射、去噪和对比由本研究完成。'],
 dev:['Optical development example','校正开发数据']
};
const display=k=>k==='raw'?t('Raw blend','原始插值'):k==='recorded'?t('Recorded','实测帧'):k==='modes'?t('Four modes','四分量校正'):names[k];
const current=()=>raw.animals[selected];
const primary=()=>$('readout').value;
const comp=()=>$('comparator').value;
const arm=k=>methods.includes(k)?k+'_'+$('interpolation').value:k;
const option=(el,val,name)=>{const o=document.createElement('option');o.value=val;o.textContent=name;el.append(o)};
const signed=(x,dp=1)=>(x>0?'+':'')+x.toFixed(dp).replace('-','−');
const text=(id,s)=>{$(id).textContent=s};
function language(){
 document.documentElement.lang=zh?'zh-CN':'en';
 for(const el of document.querySelectorAll('[data-i]'))el.textContent=labels[el.dataset.i][zh?1:0];
 text('language',zh?'EN':'中文');
 $('language').setAttribute('aria-label',t('Switch to Chinese','切换为英文'));
 $('when').setAttribute('aria-label',t('Frame','切换帧'));
 $('prev').setAttribute('aria-label',t('Previous frame','前一帧'));
 $('next').setAttribute('aria-label',t('Next frame','后一帧'));
 $('viewer').setAttribute('aria-label',t('Matched micrographs','同位点显微图像'));
 $('trace').setAttribute('aria-label',t('Cell fluorescence versus time from the electrical event','细胞荧光随放电后时间的变化'));
 document.title=t('MidSpot · Fast calcium imaging','MidSpot · 高速钙成像');
 const p=comp()||'support';
 $('comparator').replaceChildren();
 methods.forEach(k=>option($('comparator'),k,display(k)));
 $('comparator').value=p;
 const result=stats.endpoints.image_psnr;
 text('metricNote',t('The mean PSNR gain over the strongest learned baseline was '+result.gain.toFixed(3)+' dB. The paired 95% interval was '+result.interval.map(x=>x.toFixed(3)).join(' to ')+' dB. This is a small difference across six animals.', '与最强学习型基线相比，原始网络平均提高 '+result.gain.toFixed(3)+' dB，配对 95% 区间为 '+result.interval.map(x=>x.toFixed(3)).join(' 至 ')+' dB。六只小鼠上的差距很小。'));
 playerLabel(); structure(); draw();
}
function structure(){
 const item=current();
 document.documentElement.style.setProperty('--bar',(5/item.umPerPixel/80*100)+'%');
 text('baseTitle',display(comp()));text('oursTitle',primary()==='midspot'?'MidSpot':t('MidSpot · 4 modes','MidSpot · 校正'));
 text('curveName',display(comp()));
 text('scale',t('Scale bars 5 μm · 80 × 80 px','标尺 5 μm · 80 × 80 像素'));
 const details=t('Source '+item.source+' · movie 0 · crop starting at ['+item.sourceCrop.slice(0,2).join(', ')+'] · '+item.umPerPixel+' µm per pixel.','源文件 '+item.source+' · 第 0 段 · 裁剪起点 ['+item.sourceCrop.slice(0,2).join(', ')+'] · 每像素 '+item.umPerPixel+' μm。');
 text('provenance',details);
 text('filmInfo',t('Train onset '+item.ordinal+' of '+item.eligible+'  ·  white marker in the time trace follows the selected image  ·  playback at 6 frames/s','显示第 '+item.ordinal+' 个放电起点，共 '+item.eligible+' 个  ·  曲线上的游标与图像同步  ·  以每秒 6 帧慢放'));
 const list=[...methods,primary(),'recorded'];$('matrix').replaceChildren();
 list.forEach((k,i)=>{
  const el=document.createElement(i<7?'button':'div'),caption=document.createElement('span'),im=document.createElement('canvas');
  el.className='tile'+(i>=7?' static':'')+(i===7?' ours':'')+(k===comp()?' chosen':'');
  caption.textContent=display(k);
  im.width=80;im.height=80;im.id='tile'+i;im.setAttribute('aria-hidden','true');
  el.append(caption,im);
  if(i<7){
   el.type='button';el.setAttribute('aria-pressed',String(k===comp()));
   el.addEventListener('click',()=>{$('comparator').value=k;structure();draw();$('tile'+i).parentNode.focus({preventScroll:true})});
  }
  $('matrix').append(el);
 });
 $('warning').hidden=primary()==='midspot';
 text('warning',t('Exploratory correction selected on a separate optical example. The original scores are retained below.','探索性校正由独立开发视频选定。原始网络的结果仍保留在下表。'));
 table()
}
function table(){
 const root=$('scores');root.replaceChildren();
 $('groupAll').setAttribute('aria-pressed',all);
 $('groupOne').setAttribute('aria-pressed',!all);
 const animals=all?raw.animals:[current()];
 const n=animals.reduce((v,a)=>v+a.nFrames,0);
 text('numFrames',n.toLocaleString('en-US')+t(' withheld frames',' 个留出帧'));
 [...methods,'midspot','modes'].forEach(k=>{
  const tr=document.createElement('tr');
  if(k==='midspot')tr.className='primary';if(k==='modes')tr.className='explore';
  const group=animals.map(a=>a.measuredScores[arm(k)]);
  const cells=[k==='modes'?t('MidSpot + 4 modes','MidSpot + 四分量校正'):display(k),...['psnr','corr','raw_rmse'].map((q,i)=>(group.reduce((x,y)=>x+y[q],0)/group.length).toFixed(i===1?4:3))];
  for(const output of cells){const td=document.createElement('td');td.textContent=output;tr.append(td)}root.append(tr);
 })
}
async function load(){
 const id=++token,item=current();buffer=null;
 document.getElementById('viewer').setAttribute('aria-busy','true');
 document.querySelectorAll('canvas').forEach(c=>c.getContext('2d').clearRect(0,0,80,80));
 $('trace').replaceChildren();text('now',t('Loading…','加载中…'));text('filmInfo','');
 const img=new Image();
 img.src=window.EMBEDDED_MOVIES?.[item.key]||'movies/'+item.series;
 try {
  await img.decode();
  if(id!==token)return;
  if(img.naturalWidth!==2000||img.naturalHeight!==1360)throw Error('Bad dimensions');
  const a=document.createElement('canvas');a.width=2000;a.height=1360;
  const cx=a.getContext('2d',{willReadFrequently:true});cx.drawImage(img,0,0);
  const pixels=cx.getImageData(0,0,a.width,a.height);
  for(let i=0;i<pixels.data.length;i+=4){
   const rgb=raw.lut[pixels.data[i]];pixels.data[i]=rgb[0];pixels.data[i+1]=rgb[1];pixels.data[i+2]=rgb[2];
  }
  cx.putImageData(pixels,0,0);buffer=a;
  $('viewer').setAttribute('aria-busy','false');
  structure();draw();
 } catch(err){
  if(id===token){text('now','—');text('filmInfo',t('Images could not load. Open the hosted page or the self-contained download.','图像无法载入，请打开在线页面或独立下载版本。'));$('viewer').setAttribute('aria-busy','false')}
 }
}
function paint(id,k){
 const index=current().methods.indexOf(arm(k));
 if(index<0)throw Error('Unpaired method');
 const ctx=$(id).getContext('2d');ctx.imageSmoothingEnabled=false;
 ctx.drawImage(buffer,frame*80,index*80,80,80,0,0,80,80)
}
function graph(){
 const a=current(),q=stats.traces[selected].traces,series=[q.recorded,q[arm(comp())],q[primary()]];
 const l=40,r=301,b=174,y0=16;
 const h=Math.max(10,Math.ceil(Math.max(0,...Object.values(q).flat())/10)*10);
 const low=Math.min(-10,Math.floor(Math.min(0,...Object.values(q).flat())/10)*10);
 const x=t=>l+(r-l)*(t-a.timeMs[0])/(a.timeMs.at(-1)-a.timeMs[0]);
 const y=z=>b-(b-y0)*(z-low)/(h-low);
 const color=['#98938e','#315899','#d23e27'];
 let svg='<g font-family="Arial,sans-serif" font-size="11" fill="#605a52">';
 for(const v of [low,0,h]){
  svg+='<line x1="'+l+'" x2="'+r+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#ddd9d0"/><text x="33" y="'+(y(v)+4)+'" text-anchor="end">'+v+'</text>'
 }
 const offset=Math.max(-100,Math.ceil(a.timeMs[0]/100)*100);
 for(let z=offset;z<=a.timeMs.at(-1);z+=100){
  svg+='<text x="'+x(z)+'" y="190" text-anchor="middle">'+z+'</text>'
 }
 svg+='<text x="301" y="204" text-anchor="end">ms</text><text x="3" y="10">a.u.</text><line x1="'+x(0)+'" y1="'+y0+'" x2="'+x(0)+'" y2="'+b+'" stroke="#867c70" stroke-dasharray="3,3"/>';
 series.forEach((trace,i)=>{
  const pts=trace.map((v,j)=>x(a.timeMs[j]).toFixed(2)+','+y(v).toFixed(2)).join(' ');
  svg+='<polyline points="'+pts+'" fill="none" stroke="'+color[i]+'" stroke-width="'+(i===2?2.4:1.65)+'" stroke-linejoin="round"/>'
 });
 const xx=x(a.timeMs[frame]);
 svg+='<line x1="'+xx+'" x2="'+xx+'" y1="'+y0+'" y2="'+b+'" stroke="#2b302e" stroke-width=".85"/>';
 series.forEach((trace,i)=>{svg+='<circle cx="'+xx+'" cy="'+y(trace[frame])+'" r="3.6" fill="white" stroke="'+color[i]+'" stroke-width="1.8"/>'});
 $('trace').innerHTML=svg+'</g>'
}
function draw(){
 if(!buffer)return;
 const animal=current();$('when').value=String(frame);
 paint('base',comp());paint('ours',primary());paint('measured','recorded');
 [...methods,primary(),'recorded'].forEach((k,i)=>paint('tile'+i,k));
 text('now',t('Frame ','第 ')+animal.frames[frame]+t('',' 帧')+'  ·  '+signed(animal.timeMs[frame])+' ms');
 graph()
}
function step(dir){frame=(frame+dir+25)%25;draw()}
function playerLabel(){
 const label=timer===null?t('Play','播放'):t('Pause','暂停');
 $('play').setAttribute('aria-label',label);$('play').setAttribute('title',label);
 $('play').querySelector('path').setAttribute('d',timer===null?'M1 1L13 8L1 15Z':'M1 1H5V15H1ZM9 1H13V15H9Z')
}
function stop(){if(timer!==null)clearInterval(timer);timer=null;playerLabel()}
function toggle(){
 if(!buffer)return;
 if(timer!==null)stop();else{timer=setInterval(()=>step(1),1000/6);playerLabel()}
}
function reset(){
 stop();frame=raw.timeIndex;$('comparator').value='support';$('interpolation').value='linear';$('readout').value='midspot';all=true;structure();draw()
}
raw.animals.forEach((a,i)=>option($('animal'),String(i),a.key));
$('language').onclick=()=>{zh=!zh;language()};
$('animal').onchange=()=>{stop();selected=Number($('animal').value);frame=raw.timeIndex;load()};
for(const id of ['comparator','interpolation','readout'])$(id).onchange=()=>{stop();structure();draw()};
$('when').oninput=()=>{stop();frame=Number($('when').value);draw()};
$('play').onclick=toggle;$('prev').onclick=()=>{stop();step(-1)};$('next').onclick=()=>{stop();step(1)};
$('reset').onclick=reset;
$('groupAll').onclick=()=>{all=true;table()};$('groupOne').onclick=()=>{all=false;table()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
document.addEventListener('keydown',e=>{if(e.target.matches('button,input,select,summary,a')||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();stop();step(e.key==='ArrowRight'?1:-1)}});
language();load()
})();
