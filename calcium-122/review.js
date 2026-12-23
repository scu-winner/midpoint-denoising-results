'use strict';
(() => {
const $=id=>document.getElementById(id);
const groups={f:[window.MICROSCOPY_DATA,window.FLUORESCENCE_READOUTS],m:[window.TRANSFER_DATA,window.TRANSFER_READOUTS]};
let which=new URLSearchParams(location.search).get('indicator')==='8m'?'m':'f';
const budget=window.UPDATE_BUDGET;
const trial=new URLSearchParams(location.search).get('updates')==='5000';
const ordinary=groups.f[0],originalStats=groups.f[1];
const longRaw={...ordinary,animals:ordinary.animals.map(a=>budget.animals[a.key])};
const longStats={...originalStats,traces:ordinary.animals.map(a=>({key:a.key,traces:budget.traces[a.key]})),endpoints:{...originalStats.endpoints,image_psnr:budget.psnr}};
groups.long=[longRaw,longStats];
if(which==='f'&&trial)which='long';
let [raw,stats]=groups[which];
const longer=()=>which==='long';
const names={support:'SUPPORT',deepsemi:'DeepSeMi',deepinterp:'DeepInterp',fast:'FAST',srdtrans:'SRDTrans',deepcad:'DeepCAD-RT',midspot:'MidSpot'};
const methods=['raw',...Object.keys(names).slice(0,-1)];
const qs=new URLSearchParams(location.search);
let zh=qs.has('lang') ? qs.get('lang')==='zh' : (document.documentElement.dataset.default==='zh'||navigator.language.startsWith('zh'));
let selected=0,frame=raw.timeIndex,all=true,timer=null,token=0,buffer=null;
const t=(a,b)=>zh?b:a;
const initialLabels={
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

const general={
 firstGroup:['jGCaMP8f · 6 mice','jGCaMP8f · 6 只小鼠'],secondGroup:['jGCaMP8m · 3 mice','jGCaMP8m · 3 只小鼠'],
 duration:['Training budgets','训练步数'],tracesFile:['Cell traces','细胞曲线指标'],primaryCsv:['Two primary measures','两项主要指标'],protocol8m:['Transfer protocol','迁移验证方案'],
 soma:['Cell RMSE ↓','胞体误差 ↓'],rCell:['Cell r ↑','胞体相关性 ↑'],rmse:['Image RMSE ↓','图像误差 ↓'],
 scorenote:['Scores use every eligible withheld time in the selected group. PSNR fits one gain and offset per method and movie. Image and cell RMSE use recorded units. Cell RMSE removes the time mean. Change r measures spatial agreement of frame differences. Cell r compares fluorescence in the supplied cell mask over the full time series. Swipe horizontally for all columns.','所有数值来自所选组的全部合格留出时刻。PSNR 按方法和视频统一校准亮度。图像和胞体误差均为原始单位下的均方根误差，胞体曲线先减时间均值。变化相关性衡量帧差图的空间一致性，胞体相关性比较原标注区域的完整荧光曲线。可横向滑动查看全部列。'],
 fitting:['The primary analysis uses one run per recording for each on-target implementation. MidSpot used 5,000 steps. SUPPORT, DeepCAD-RT and DeepInterp used 600 steps, DeepSeMi 450, FAST and SRDTrans 700. Both linear and natural cubic interpolation were applied to the recorded-time estimates. The comparison uses the best mean control per measure, reselected within each of 10,000 resamples of mice. The nominal intervals have no multiple-testing adjustment.','主要分析中每个方法在每段视频上训练一次。MidSpot 为 5,000 步，SUPPORT、DeepCAD-RT 和 DeepInterp 为 600 步，DeepSeMi 为 450 步，FAST 和 SRDTrans 为 700 步。对各基线统一使用线性插值和自然三次样条。每项指标取均值最高或误差最小的基线，在每次按小鼠配对重采样时重新选择，共 10,000 次。区间未经多重检验校正。']
};
const transferLabels={
 study:['Indicator transfer   /   jGCaMP8m','跨指示剂验证   /   jGCaMP8m'],
 lede:['Three different mice, 24,384 withheld frames. The correction was fixed before this test. It improved the spatial pattern of changes but increased cell-trace error in every recording.','另 3 只小鼠，共 24,384 个留出帧。校正方法在验证前已固定。它提高了帧间变化的空间相关性，但三段视频的胞体曲线误差均增大。'],
 all:['All three mice','全部 3 只'],supplement:['4 modes (transfer)','四分量校正（迁移）'],
 peakTitle:['When a sharper change misleads','图像和胞体信号的差异'],
 peak:['The correction increased mean change correlation from 0.041 to 0.068. Centered cell error also rose, from 21.61 to 24.03 in recorded units. A more accurate change map can still distort the signal of one cell. The original model remains the default.','校正后帧间变化相关性平均从 0.041 提高到 0.068，胞体曲线误差也从 21.61 增至 24.03。帧差图更接近实测时，单个细胞的荧光信号仍可能失真。默认保留原始网络。'],
 pilotTitle:['How the transfer was tested','迁移验证方法'],
 pilot:['We used the smallest available recording of each jGCaMP8m mouse in this archive. These three animals were absent from the jGCaMP8f group. The correction was selected on a separate optical example and locked before this test. The two groups are summarized separately.','对该档案中每只 jGCaMP8m 小鼠取文件最小的一段记录。这 3 只动物均未出现在 jGCaMP8f 组。校正方案在独立的开发数据上选定，验证前固定。两组分别统计。'],
 isolated:['The recordings had 17, 9 and 4 isolated spikes in animal ID order. Only one reached the ten-event rule. No animal had a measurable half-rise in every method. For bursts, the three mice supported 24, 11 and 6 qualifying onsets. Raw interpolation had lower mean peak error than the original model.','按动物编号排序，三段记录分别有 17、9 和 4 次孤立放电，只有一段达到 10 次要求。没有一段能比较所有方法的半上升时间。放电串起点分别有 24、11 和 6 个。原始插值的平均峰值误差比原始网络更低。'],
 bursts:['As in the first group, we show the earlier middle onset in chronological order after at least 250 ms without a discharge. Timestamps come directly from the acquisition. The frame selection rule was fixed before viewing the new crops. No temporal shift was fitted.','沿用第一组规则，从此前至少 250 ms 没有放电的起点中，按时间顺序取中间一项，偶数个时取较早者。画面选取规则在查看新裁剪图前写定。时间来自原始采集记录，没有拟合时移。']
};
const longLabels={
 study:['Training-duration check   /   jGCaMP8f','训练步数复核   /   jGCaMP8f'],
 lede:['The same six mice and the same 48,768 withheld frames. Only the six learned baselines were trained again. The direct estimate, the measured data and all display windows stay fixed.','沿用原有 6 只小鼠和 48,768 个留出帧。仅重新训练六种学习基线，MidSpot、相机实测值和显示窗口均保持不变。'],
 peakTitle:['Reading the matched comparison','统一步数后怎样比较'],
 peak:['The table reports each selected interpolation rule. The note reports both interpolation rules together and reselects the strongest baseline in every resample. The companion data include the original runs too.','表格按当前选定的插值方式显示。配对估计同时考虑两种插值，每次重采样重新选取最强基线。配套记录也保留原始训练量的结果。'],
 isolated:['The all-method comparison uses the same observable event set for both schedules. Availability differs by endpoint. The downloadable coverage table identifies every missing estimate.','两种训练量在各项指标上使用同一批可测事件。不同指标的可用记录可能不同，缺项见覆盖表。'],
 fitting:['Each of six baselines ran once per mouse with 5,000 optimizer updates confirmed by an optimizer hook. MidSpot retained its original 5,000-update prediction. Matching update counts does not match wall time, architecture or arithmetic cost. The secondary analysis uses 10,000 paired resamples by mouse.','六种学习基线在每只小鼠上各跑一次，由优化器钩子确认每次实际更新 5,000 步。沿用 MidSpot 原有的 5,000 步预测。训练步数相同，各算法的运行时长、网络结构和计算量仍不同。二次分析按小鼠进行 10,000 次配对重采样。']
};
let labels={};

const display=k=>k==='raw'?t('Raw blend','原始插值'):k==='recorded'?t('Recorded','实测帧'):k==='modes'?t('Four modes','四分量校正'):names[k];
const current=()=>raw.animals[selected];
const primary=()=>$('readout').value;
const comp=()=>$('comparator').value;
const arm=k=>methods.includes(k)?k+'_'+$('interpolation').value:k;
const option=(el,val,name)=>{const o=document.createElement('option');o.value=val;o.textContent=name;el.append(o)};
const signed=(x,dp=1)=>(x>0?'+':'')+x.toFixed(dp).replace('-','−');
const text=(id,s)=>{$(id).textContent=s};
function language(){
 labels={...initialLabels,...general,...(which==='m'?transferLabels:longer()?longLabels:{})};
 $('cohort').setAttribute('aria-label',t('Calcium indicator','钙指示剂'));
 for(const g of ['f','m'])$('cohort8'+g).setAttribute('aria-pressed',String((which==='m'?'m':'f')===g));
 $('schedule').hidden=which==='m';$('longDownloads').hidden=!longer();
 text('scheduleLabel',t('Training schedule for all six baselines','六种基线的训练量'));
 $('switchBudget').setAttribute('aria-label',$('scheduleLabel').textContent);
 text('budgetPrimary',t('Original','原始训练量'));text('budgetLong',t('5,000 updates','统一 5,000 步'));
 $('budgetPrimary').setAttribute('aria-pressed',String(!longer()));$('budgetLong').setAttribute('aria-pressed',String(longer()));
 text('scheduleNote',longer()?t('5,000 optimizer updates per method. Switch schedules to compare the same image and cell trace at the same instant.','每种方法实际更新 5,000 步。切换训练量时，同一位置的图像和胞体曲线保持在当前时刻。'):t('Original budgets ranged from 450 to 700 updates for the baselines. MidSpot used 5,000. Change the schedule to check sensitivity to training length.','原始基线训练 450–700 步，MidSpot 训练 5,000 步。切换至统一步数可查看训练量对结果的影响。'));
 $('downloads').hidden=which!=='f';$('transferDownloads').hidden=which!=='m';
 try{const u=new URL(location.href);u.searchParams.set('lang',zh?'zh':'en');if(which==='m')u.searchParams.set('indicator','8m');else u.searchParams.delete('indicator');if(longer())u.searchParams.set('updates','5000');else u.searchParams.delete('updates');history.replaceState(null,'',u)}catch{}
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
 const ci=result.interval.map(x=>signed(x,3)).join(t(' to ',' 至 '));
 const intro=t('Across all mice, direct MidSpot minus the strongest trained baseline, including both interpolation rules, is ','全部小鼠中，MidSpot 直接估计与两种插值中最强学习基线的平均 PSNR 差为 ');
 let note=intro+signed(result.gain,3)+t(' dB (95% interval ',' dB（95% 区间 ')+ci+t(' dB).',' dB）。');
 if(longer()){
  const b=budget.strongest_all;note+=t(' Against the best across both training schedules, the difference is ','在两档训练量中同时选最强基线时，差值为 ')+signed(b.gain,3)+t(' dB (',' dB（')+b.interval.map(x=>signed(x,3)).join(t(' to ',' 至 '))+t(' dB).',' dB）。')
 }
 text('metricNote',note);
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
 if(which==='m' && primary()==='modes')text('warning',t('The four-mode correction increased the cell-trace error for all three animals in this group.','该校正增大了本组全部 3 只小鼠的胞体曲线误差。'));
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
  const cell=animals.map(a=>(longer()?budget.soma:window.SOMA_METRICS)[a.key][arm(k)]);
  for(const i of [0,1])cells.push((cell.reduce((v,r)=>v+r[i],0)/cell.length).toFixed(i===0?3:4));
  for(const output of cells){const td=document.createElement('td');td.textContent=output;tr.append(td)}root.append(tr);
 })
}
async function load(){
 const id=++token,item=current();buffer=null;
 document.getElementById('viewer').setAttribute('aria-busy','true');
 document.querySelectorAll('canvas').forEach(c=>c.getContext('2d',{willReadFrequently:true}).clearRect(0,0,80,80));
 $('trace').replaceChildren();text('now',t('Loading…','加载中…'));text('filmInfo','');
 const img=new Image();
 img.src=window.EMBEDDED_MOVIES?.[item.series.slice(0,-4)]||'movies/'+item.series+'?v='+item.sha.slice(0,14);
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
 const ctx=$(id).getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;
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
function setAnimals(){
 $('animal').replaceChildren();
 raw.animals.forEach((a,i)=>option($('animal'),String(i),a.key));
}
function changeGroup(next){
 if(which===next)return;
 stop();which=next;[raw,stats]=groups[which];selected=0;frame=raw.timeIndex;all=true;buffer=null;
 setAnimals();language();load()
}
function changeSchedule(next){
 if(which===next||which==='m')return;
 const key=current().key;
 stop();which=next;[raw,stats]=groups[which];buffer=null;
 if(current().key!==key)throw Error('Animal switch prohibited');
 language();load();
}
$('budgetPrimary').onclick=()=>changeSchedule('f');
$('budgetLong').onclick=()=>changeSchedule('long');
$('cohort8f').onclick=()=>{if(which==='m')changeGroup('f')};
$('cohort8m').onclick=()=>changeGroup('m');
setAnimals();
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
