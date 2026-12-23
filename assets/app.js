// MidSpot project page. No framework, no build step. Data: data/site.json, all_ds/manifest.json (both generated from the result files).
const V = '?v=20261223v44', NS = 'http://www.w3.org/2000/svg', D = document, root = D.documentElement;
const $ = (s, e = D) => e.querySelector(s), $$ = (s, e = D) => [...e.querySelectorAll(s)];
const lang = () => root.dataset.lang, pick = o => Array.isArray(o) ? o[lang() === 'en' ? 0 : 1] : o;      // [english, chinese]
const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
function h(tag, props = {}, ...kids) {
  const e = D.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v); }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : D.createTextNode(c)); return e;
}
const bi = t => Array.isArray(t) ? (() => { const f = D.createDocumentFragment(); f.append(h('span', {lang: 'zh'}, t[1]), h('span', {lang: 'en'}, t[0])); return f; })() : D.createTextNode(t);
function sv(tag, a, parent, text) { const e = D.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; if (parent) parent.append(e); return e; }
const css = n => getComputedStyle(root).getPropertyValue(n).trim(), num = s => parseFloat(String(s).replace(/[^\d.eE+-]/g, ''));
const redraw = new Set(), onRedraw = f => { redraw.add(f); f(); }, repaint = () => redraw.forEach(f => f());

/* ------------------------------------------------------------------ language, theme, navigation */
$('#lang').addEventListener('click', () => { const l = lang() === 'zh' ? 'en' : 'zh'; root.dataset.lang = l; root.lang = l === 'en' ? 'en' : 'zh-CN'; store('midspot-lang', l); repaint(); });
$('#theme').addEventListener('click', () => { const t = root.dataset.theme === 'dark' ? 'light' : 'dark'; root.dataset.theme = t; store('midspot-theme', t); repaint(); });
const nav = $('#nav'), stuck = () => nav.classList.toggle('stuck', scrollY > 8); addEventListener('scroll', stuck, {passive: true}); stuck();
const links = $$('#nav-links a'), spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.setAttribute('aria-current', a.hash === '#' + e.target.id)); }), {rootMargin: '-30% 0px -62% 0px'});
links.forEach(a => { const s = $(a.hash); if (s) spy.observe(s); });

/* ------------------------------------------------------------------ tabs: one keyboard model for every switcher */
function tabs(host, items, show, start = 0) {
  const bs = items.map((it, i) => h('button', {type: 'button', role: 'tab', onclick: () => go(i)}, bi(it))); host.replaceChildren(...bs);
  const go = (i, focus) => { bs.forEach((b, j) => { b.setAttribute('aria-selected', i === j); b.tabIndex = i === j ? 0 : -1; }); if (focus) bs[i].focus(); show(i); };
  host.addEventListener('keydown', e => { const i = bs.indexOf(D.activeElement), d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (i < 0 || !d) return; e.preventDefault(); go((i + d + bs.length) % bs.length, true); });
  go(start); return go;
}

/* ------------------------------------------------------------------ lightbox with wheel, pinch, drag and keyboard */
const LB = (() => {
  const d = $('#lb'), v = $('#lb-view'), im = $('#lb-img'); let L = [], k = 0, s = 1, x = 0, y = 0, fitS = 1; const P = new Map();
  const put = () => { im.style.transform = `translate(${x}px,${y}px) scale(${s})`; im.style.imageRendering = s > 2.5 && L[k]?.pix ? 'pixelated' : 'auto'; };
  const fit = () => { const w = v.clientWidth, H = v.clientHeight, a = im.naturalWidth, b = im.naturalHeight; if (!a) return; fitS = Math.min(w / a, H / b) * .985; if (L[k]?.pix) fitS = Math.min(fitS, 6); s = fitS; x = (w - a * s) / 2; y = (H - b * s) / 2; put(); };
  const zoom = (f, cx = v.clientWidth / 2, cy = v.clientHeight / 2) => { const n = Math.min(Math.max(s * f, fitS * .8), Math.max(8, fitS * 12)); x = cx - (cx - x) * n / s; y = cy - (cy - y) * n / s; s = n; put(); };
  const show = i => { k = (i + L.length) % L.length; const it = L[k]; im.alt = pick(it.title); im.src = it.src; $('#lb-title').replaceChildren(bi(it.title)); $('#lb-cap').replaceChildren(...(it.cap ? [bi(it.cap)] : [])); $('#lb-prev').hidden = $('#lb-next').hidden = L.length < 2; };
  im.addEventListener('load', fit); addEventListener('resize', () => d.open && fit());
  v.addEventListener('wheel', e => { e.preventDefault(); const r = v.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * .0016), e.clientX - r.left, e.clientY - r.top); }, {passive: false});
  v.addEventListener('pointerdown', e => { v.setPointerCapture(e.pointerId); P.set(e.pointerId, e); v.classList.add('drag'); });
  v.addEventListener('pointermove', e => { const o = P.get(e.pointerId); if (!o) return; const q = [...P.values()].find(p => p.pointerId !== e.pointerId); if (q) { const r = v.getBoundingClientRect(), a = Math.hypot(o.clientX - q.clientX, o.clientY - q.clientY), b = Math.hypot(e.clientX - q.clientX, e.clientY - q.clientY); if (a > 5) zoom(b / a, (e.clientX + q.clientX) / 2 - r.left, (e.clientY + q.clientY) / 2 - r.top); } else { x += e.clientX - o.clientX; y += e.clientY - o.clientY; put(); } P.set(e.pointerId, e); });
  for (const t of ['pointerup', 'pointercancel']) v.addEventListener(t, e => { P.delete(e.pointerId); if (!P.size) v.classList.remove('drag'); });
  v.addEventListener('dblclick', e => { const r = v.getBoundingClientRect(); s > fitS * 1.4 ? fit() : zoom(2.6, e.clientX - r.left, e.clientY - r.top); });
  $('#lb-in').onclick = () => zoom(1.5); $('#lb-out').onclick = () => zoom(1 / 1.5); $('#lb-fit').onclick = fit; $('#lb-close').onclick = () => d.close(); $('#lb-prev').onclick = () => show(k - 1); $('#lb-next').onclick = () => show(k + 1);
  d.addEventListener('keydown', e => { const f = {ArrowLeft: () => show(k - 1), ArrowRight: () => show(k + 1), '+': () => zoom(1.5), '=': () => zoom(1.5), '-': () => zoom(1 / 1.5), 0: fit}[e.key]; if (f) { e.preventDefault(); e.stopPropagation(); f(); } });
  d.addEventListener('close', () => im.removeAttribute('src'));
  return {open(list, i = 0) { L = list; d.showModal(); show(i); }};
})();

/* ------------------------------------------------------------------ before / after slider: controls sit under the picture, never on it */
function compare(host, c) {
  const A = h('img', {alt: '', draggable: 'false'}), B = h('img', {class: 'top', alt: '', draggable: 'false'}), stage = h('div', {class: 'cmp-stage'}, A, B), box = h('div', {class: 'cmp'}, stage);
  const range = h('input', {type: 'range', min: 0, max: 100, step: .5, value: 50, 'aria-label': 'Compare / 比较'}), set = p => { p = Math.min(100, Math.max(0, p)); box.style.setProperty('--p', p + '%'); range.value = p; };
  range.addEventListener('input', () => set(+range.value));
  const move = e => { const r = stage.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); }; stage.addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); move(e); }); stage.addEventListener('pointermove', e => { if (stage.hasPointerCapture(e.pointerId)) move(e); });
  const side = (img, first, label) => {
    const sel = h('select', {'aria-label': label}), sc = h('span', {class: 'cmp-score'}), w = h('label', {class: 'pick'}, sel, sc);
    const up = () => { img.src = c.src(sel.value); img.alt = c.name(sel.value); sc.textContent = c.score ? c.score(sel.value) : ''; w.classList.toggle('ours', sel.value === 'ours'); };
    const fill = () => { const v = sel.value || first; sel.replaceChildren(...c.methods.map(m => h('option', {value: m}, c.name(m)))); sel.value = v; }; onRedraw(() => { if (!sel.isConnected && sel.childElementCount) return; fill(); up(); }); sel.addEventListener('change', up); return w;
  };
  const bar = h('div', {class: 'cmp-sides'}); host.replaceChildren(box); box.append(h('div', {class: 'cmp-bar'}, range), bar); bar.append(side(B, c.left, 'Left / 左侧'), side(A, c.right, 'Right / 右侧')); set(50);
}

/* ------------------------------------------------------------------ chart helpers */
function frame(host, W, H, label) { const s = sv('svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label}); host.replaceChildren(s); const tip = h('div', {class: 'tipbox', hidden: true}); host.append(tip); return {s, tip}; }
function tipAt(host, tip, e, title, rows) {
  tip.replaceChildren(h('b', {}, title), ...rows.map(([n, v]) => h('div', {}, h('span', {}, n), h('strong', {}, v)))); tip.hidden = false;
  const r = host.getBoundingClientRect(), px = (e.clientX ?? r.left + r.width / 2) - r.left, py = (e.clientY ?? r.top + 40) - r.top; tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth, px + 16 + tip.offsetWidth > r.width ? px - tip.offsetWidth - 16 : px + 16)) + 'px'; tip.style.top = Math.max(-10, py - tip.offsetHeight - 12) + 'px';
}
const ticks = (a, b, n) => { const s = (b - a) / n, m = 10 ** Math.floor(Math.log10(s)), t = [1, 2, 2.5, 5, 10].map(q => q * m).find(q => q >= s), o = []; for (let v = Math.ceil(a / t - 1e-9) * t; v <= b + 1e-9; v += t) o.push(+v.toFixed(8)); return o; };
const pathOf = (xs, ys, X, Y) => ys.map((v, i) => v == null ? '' : `${i && ys[i - 1] != null ? 'L' : 'M'}${X(xs[i]).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
const nameOf = {raw: ['Raw', '原始数据'], support: 'SUPPORT', srdtrans: 'SRDTrans', fast: 'FAST', deepinterp: 'DeepInterp', deepcad: 'DeepCAD-RT', deepsemi: 'DeepSeMi', ours: 'MidSpot v4', gt: ['Reference', '参考']};
const mname = m => pick(nameOf[m]);

/* ------------------------------------------------------------------ simulation of the midpoint idea */
(() => {
  const N = 112, cv = $$('#toy canvas'), db = $$('#toy .db'), vi = $('#toy-v'), ni = $('#toy-n'); let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
  const S = new Float32Array(N * N).fill(.17), cells = []; while (cells.length < 17) { const c = {x: rnd() * N, y: 9 + rnd() * (N - 18), r: 5.2 + rnd() * 3.2, a: .45 + rnd() * .5, dark: rnd() < .22}; if (cells.every(q => Math.hypot(Math.min(Math.abs(q.x - c.x), N - Math.abs(q.x - c.x)), q.y - c.y) > q.r + c.r + 3)) cells.push(c); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = .17 + .05 * Math.sin(x / N * 6.2832 + y / 23) * Math.sin(y / 17); for (const c of cells) { const dx = Math.min(Math.abs(x - c.x), N - Math.abs(x - c.x)), d = Math.hypot(dx, y - c.y); v += c.dark ? -.15 * Math.exp(-((d / c.r) ** 4)) : c.a * Math.exp(-(((d - c.r) / 1.7) ** 2)) * .8 + .1 * Math.exp(-((d / c.r) ** 4)); } S[y * N + x] = Math.max(0, Math.min(1, v)); }
  const gx = Math.round(cells.filter(c => !c.dark && c.x > 34 && c.x < 78).sort((a, b) => b.a - a.a)[0].x), roll = (a, k) => { const o = new Float32Array(N * N); k = ((k % N) + N) % N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] = a[y * N + (x - k + N) % N]; return o; }, mean = L => { const o = new Float32Array(N * N); for (const a of L) for (let i = 0; i < o.length; i++) o[i] += a[i] / L.length; return o; };
  const blur = a => { const w = [.06, .24, .4, .24, .06], t = new Float32Array(N * N), o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let k = -2; k < 3; k++) s += w[k + 2] * a[y * N + (x + k + N) % N]; t[y * N + x] = s; } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let k = -2; k < 3; k++) s += w[k + 2] * t[Math.min(N - 1, Math.max(0, y + k)) * N + x]; o[y * N + x] = s; } return o; };
  const Z = {}; for (const k of [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3]) { Z[k] = new Float32Array(N * N); for (let i = 0; i < N * N; i++) Z[k][i] = gauss(); }
  const paint = (c, a, lo = 0, hi = .92) => { const g = c.getContext('2d'), I = g.createImageData(N, N); for (let i = 0; i < N * N; i++) { const v = Math.max(0, Math.min(255, (a[i] - lo) / (hi - lo) * 255)); I.data[4 * i] = I.data[4 * i + 1] = I.data[4 * i + 2] = v; I.data[4 * i + 3] = 255; } g.putImageData(I, 0, 0); g.fillStyle = 'rgba(240,113,92,.9)'; g.fillRect(gx, 0, 1, N); };
  const psnr = a => { let e = 0; for (let i = 0; i < a.length; i++) e += (a[i] - S[i]) ** 2; return 10 * Math.log10(1 / (e / a.length)); };
  function run() {
    const v = +vi.value, sd = +ni.value / 100, f = {}; for (const k in Z) { const s = roll(S, k * v), z = Z[k]; f[k] = s.map((q, i) => q + sd * z[i]); }
    const a = blur(blur(mean([f[-1]]))), b = blur(blur(mean([f[1]]))); let best = -1e9, d = 0; for (let s = 0; s <= 40; s++) { const q = roll(a, s); let c = 0; for (let i = 0; i < q.length; i += 3) c += q[i] * b[i]; if (c > best) { best = c; d = s; } }            // displacement between t - 1 and t + 1, measured from those two frames only
    const u = d / 2, R = k => roll(f[k], Math.round(-k * u)), past = blur(mean([-1, -2, -3, -4, -5, -6].map(k => roll(f[k], Math.round((-k - 1) * u))))), avg = blur(mean([-3, -2, -1, 1, 2, 3].map(k => f[k]))), mid = blur(mean([-3, -2, -1, 1, 2, 3].map(R)));
    [f[0], past, avg, mid, S].forEach((q, i) => { paint(cv[i], q); db[i].textContent = i === 4 ? '' : psnr(q).toFixed(1) + ' dB'; });
    $('#toy-vo').textContent = v + (lang() === 'en' ? ' px/frame' : ' 像素/帧'); $('#toy-no').textContent = sd.toFixed(2);
  }
  vi.addEventListener('input', run); ni.addEventListener('input', run); onRedraw(run);
})();

/* ------------------------------------------------------------------ static lists: proof sheets, figures, videos, supplement, commands, notes */
const PROOF = [
  ['motion_v16_retrained', ['Neurons at 7 px per frame', '每帧 7 像素的神经元'], ['Every method was trained on this clip. The aligned midpoint keeps the rings of individual cells.', '所有方法都在这段录像上训练。对齐的中点保留了单个细胞的环状轮廓。']],
  ['ablation_III_heart', ['Beating heart at its fastest moment', '心脏运动最快的时刻'], ['A withheld frame at 200 frames per second. Past-only synthesis displaces nuclei, the unaligned average doubles them.', '每秒 200 帧录像中被抽掉的一帧。只用过去帧会使细胞核移位，直接平均则出现重影。']],
  ['ablation_I_fast1k_half', ['Spikes at withheld frames, 1 kHz', '1 kHz 下被抽掉的尖峰'], ['Only symmetric neighbours put the reconstructed spikes at the time measured by the electrode.', '只有对称取帧才能把重建的尖峰放在电极测得的时刻。']],
  ['ablation_IV_tribolium_half', ['Withheld planes of an embryo', '胚胎中被抽掉的层'], ['Tribolium light-sheet volume, every second plane rebuilt.', '赤拟谷盗光片体积，重建抽掉的一半切层。']],
  ['voltage_fast1k', ['One action potential in one frame', '单帧中的单个动作电位'], ['A single cell at 1 kHz with simultaneous electrode. Traces are scaled to the raw spike height.', '1 kHz 单细胞与同步电极。曲线按原始尖峰高度归一。']],
  ['voltage_cohort16', ['Sixteen cells, three measures', '16 个细胞，三种指标'], ['All cells with simultaneous electrodes from three laboratories.', '来自三个实验室、均有同步电极的全部细胞。']],
  ['unseen_neutrophil', ['Neutrophils, never scored before', '从未评分的中性粒细胞'], ['Released file, default settings, one run. Thin cell outlines appear that no other method shows.', '发布文件，默认设置，只运行一次。其他方法均未显示的细胞薄边缘清晰可见。']]];
const FIGS = [
  [['Principle', '原理'], [['a', ['Training uses only raw frames: noise autocorrelation gives the blind region Ψ, and same-parity neighbours predict the frame between them.', '训练只用原始帧：由噪声自相关得到盲区 Ψ，用同奇偶的相邻帧预测它们之间的那一帧。']], ['b', ['Three failure modes and their remedies: correlated noise, temporal pooling, displacement.', '三种失效方式与对策：相关噪声、时间汇聚、位移。']], ['c', ['Blind regions for four kinds of detector noise.', '四类探测器噪声对应的盲区。']], ['d', ['Measured gradients: exactly zero inside Ψ.', '实测梯度：Ψ 内严格为 0。']]]],
  [['Three standard benchmarks', '三个标准基准'], [['a', ['Zebrafish optic tectum in vivo, two-photon calcium imaging.', '在体斑马鱼视顶盖，双光子钙成像。']], ['b', ['Tribolium embryo, 48 light-sheet planes, rendered in 3D.', '赤拟谷盗胚胎，48 层光片，3D 渲染。']], ['c', ['Voltage imaging at 1 kHz with patch clamp.', '1 kHz 电压成像与膜片钳。']], ['d', ['Scores of all methods.', '全部方法的得分。']]]],
  [['Millisecond voltage', '毫秒级电压'], [['a', ['One action potential at 500 Hz (BeRST1).', '500 Hz 下的单个动作电位（BeRST1）。']], ['b', ['Three voltage indicators from different laboratories.', '来自不同实验室的三种电压探针。']], ['c', ['Kymograph and electrode, and doubling of the frame rate.', '时空图与电极记录，以及帧率加倍。']], ['d', ['Sixteen cells, paired.', '16 个细胞的配对比较。']]]],
  [['Fast motion and 4D', '快速运动与 4D'], [['a', ['Simulated moving cell bodies and the score against speed. The curve is outdated: its baselines were trained on the static recording and MidSpot is the previous release. The chart in the results section above has every method retrained on the moving clips; this figure is being redrawn from it.', '模拟的移动胞体，以及得分随速度的变化。该曲线已过时：其中的对比方法是在静止录像上训练的，MidSpot 为上一版本。上方结果部分的图表已将所有方法在运动录像上重新训练，本图正据此重画。']], ['b', ['Beating zebrafish heart at 200 frames per second, withheld frame.', '每秒 200 帧的跳动斑马鱼心脏，被抽掉的一帧。']], ['c', ['C. elegans embryo in 3D over time. See “Reading the numbers” for this benchmark.', '线虫胚胎的 3D 时间序列。该基准的说明见“如何阅读这些数字”。']]]],
  [['Beyond microscopy', '显微之外'], [['a', ['Cryo-EM of the 20S proteasome.', '20S 蛋白酶体冷冻电镜。']], ['b', ['High-speed camera at 5 kHz.', '5 kHz 高速相机。']], ['c', ['Single-photon camera at 95.2 kHz.', '95.2 kHz 单光子相机。']], ['d', ['JWST NIRCam, WASP-39.', 'JWST 近红外相机，WASP-39。']], ['e', ['Gains in eight modalities. The brain MRI bar mixes two PSNR definitions and is being corrected.', '八种模态的增益。脑 MRI 一项混用了两种 PSNR 定义，正在更正。']]]]];
const VIDS = [
  ['Video1_FAST_1kHz_AP_flash.mp4', ['Voltage at 1 kHz', '1 kHz 电压成像'], ['A burst of five action potentials, slowed 20 times, with the simultaneous electrode below.', '连续五个动作电位，放慢 20 倍，下方为同步电极。']],
  ['Video2_V2P_400Hz_cortical_burst.mp4', ['Two cortical neurons at 400 Hz', '400 Hz 双皮层神经元'], ['Two-photon voltage imaging in vivo: a synchronous burst, slowed 20 times.', '在体双光子电压成像：同步爆发，放慢 20 倍。']],
  ['Video3_Hydra_50pct_midpoint.mp4', ['Hydra, half the frames', '水螅，一半帧数'], ['Withheld frames of a contracting tentacle, rebuilt by interpolation, optical flow and MidSpot.', '收缩触手中被抽掉的帧，分别由插值、光流和 MidSpot 重建。']],
  ['Video4_Neutrophil_10Hz_migration.mp4', ['Migrating neutrophils', '迁移的中性粒细胞'], ['Low-power recording at 10 Hz next to the high-power reference.', '10 Hz 低功率录像与高功率参考并排。']],
  ['Video5_Tribolium_3D_half_dose.mp4', ['Tribolium embryo, half the light dose', '赤拟谷盗胚胎，一半光剂量'], ['A pass through the volume with every second plane withheld.', '抽掉一半切层后逐层穿过整个体积。']],
  ['Video6_Celegans_4D_embryogenesis.mp4', ['C. elegans embryogenesis', '线虫胚胎发育'], ['From 4 to 362 nuclei, coloured by depth.', '从 4 个到 362 个细胞核，颜色表示深度。']]];
const SI = [
  ['SFig1_psi_ablation', ['Calibration of the blind region Ψ', '盲区 Ψ 的标定'], ['Zebrafish optic tectum with row noise, and 1 kHz voltage imaging with shot noise.', '带行噪声的斑马鱼视顶盖，以及散粒噪声下的 1 kHz 电压成像。']],
  ['SFig2_module_ablation', ['Midpoint alignment in four settings', '四种场景下的中点对齐'], ['Calcium imaging, voltage, half-dose volumes and fast motion.', '钙成像、电压、半剂量体积与快速运动。']],
  ['SFig3_motion_ablation', ['Error against speed', '误差与速度'], ['Hydra and neutrophils, grouped by local speed.', '水螅与中性粒细胞，按局部速度分组。']],
  ['SFig4_noise_sweep', ['Light level sweep', '光照水平扫描'], ['Five photon levels from −5 to +15 dB, and doubling from 15 to 30 Hz.', '从 −5 到 +15 dB 的五档光子水平，以及 15 到 30 Hz 的倍频。']],
  ['SFig5_cohort_all16', ['All sixteen voltage cells', '全部 16 个电压细胞'], ['Traces and electrode-triggered maps of every cell, previous release. v4 values are in the chart above.', '每个细胞的轨迹和电极触发图，上一版模型。v4 数值见上方图表。']],
  ['SFig6_single_ap_v2p6', ['Single, unaveraged spikes', '未平均的单个尖峰'], ['The 1 kHz cell and six cortical neurons imaged with two photons.', '1 kHz 细胞，以及六个双光子成像的皮层神经元。']],
  ['SFig7_halfrate_extended', ['Half frame rate, further cases', '半帧率的更多案例'], ['HeLa, Hydra and the fly wing. In panel c the reference is almost entirely noise.', 'HeLa、水螅与果蝇翅盘。c 图中的参考几乎全是噪声。']],
  ['SFig8_celegans_extended', ['C. elegans tracking in depth', '线虫追踪的深入分析'], ['Detection thresholds, development over time and half the volumes. The official detector favours blur.', '检测阈值、发育时程与一半体积。官方检测器偏好模糊图像。']],
  ['SFig9_crossmod_boundaries', ['Where denoising should do nothing', '去噪不应起作用的地方'], ['Light-sheet and confocal volumes, and reconstructed super-resolution data with correlated noise.', '光片与共聚焦体积，以及带相关噪声的超分辨重建数据。']],
  ['SFig10_multimodal_extreme_snr', ['Extreme noise in other modalities', '其他模态的极端噪声'], ['Single-photon camera, dark-room video, CT, MRI, FIB-SEM and ultrasound.', '单光子相机、暗室视频、CT、MRI、FIB-SEM 与超声。']],
  ['SFig11_new_highspeed_paired', ['Paired two-photon and kilohertz data', '配对双光子与千赫兹数据'], ['Panel d (electrode array) scored amplifier saturation, not spikes, and is withdrawn; the rebuilt benchmark is in the data set list.', 'd 图（电极阵列）评的是放大器饱和而非尖峰，已撤下；重建后的基准见数据集列表。']],
  ['SFig12_calibration_jinv_whiteness', ['Gradient, linearity and noise checks', '梯度、线性与噪声检验'], ['Zero gradient in four blind-region shapes, intensity linearity, noise calibration, residual whiteness.', '四种盲区形状的零梯度、强度线性、噪声标定与残差白化。']],
  ['SFig13_otf_frc_axial_nyquist', ['Resolution in frequency space', '频率空间中的分辨率'], ['Ring correlation, power spectra and axial sampling limits.', '环相关、功率谱与轴向采样极限。']],
  ['SFig14_temporal_sweep_pareto_spatial', ['Window size, speed and memory', '窗口长度、速度与显存'], ['DeepCAD-RT with five window lengths, and the cost of each method.', 'DeepCAD-RT 的五种窗口长度，以及各方法的开销。']]];
const CLI = [
  [['Denoise', '去噪'], [['# movie (T, Y, X); also --axes ZYX for stacks, TZYX for volume movies', '# 录像 (T, Y, X)；图像栈用 --axes ZYX，体积录像用 TZYX']], 'python midspot.py --input movie.tif --axes TYX --out result/', ['Writes the denoised movie, a report of every automatic decision, and the trained model.', '输出去噪录像、全部自动决策的报告，以及训练好的模型。']],
  [['Double the frame rate', '帧率加倍'], [['# frames between the recorded ones', '# 生成已记录帧之间的帧']], 'python midspot.py --input movie.tif --axes TYX --out result/ --preset halfrate', ['Trained on the recorded frames only; it never sees a frame at the time it predicts.', '只用已记录的帧训练，从不接触所预测时刻的图像。']],
  [['Voltage imaging', '电压成像'], [['# 100 Hz to several kHz, spikes one to a few frames wide', '# 100 Hz 到数 kHz，尖峰宽一帧到数帧']], 'python midspot.py --input voltage.tif --axes TYX --out result/ --preset voltage', ['Flattens the baseline. Use the frame-blind output for subthreshold work.', '会压平基线；研究阈下信号时请使用逐帧盲估计的输出。']]];
const NOTES = [
  [['Two kinds of spike SNR', '两种尖峰信噪比'], ['A method that flattens the baseline raises the robust SNR (based on the median absolute deviation) by itself. We therefore list the SNR against the standard deviation and the correlation with the electrode next to it.', '只要把基线压平，稳健信噪比（基于中位绝对偏差）就会升高。因此我们同时列出相对标准差的信噪比，以及与电极的相关。']],
  [['Calm scenes', '平静的场景'], ['When little moves, a plain average of the same neighbours does as well as the ordered midpoint. The gain there comes from using both sides, not from alignment.', '几乎没有运动时，对同样的相邻帧直接平均与有序中点效果相当。此时的增益来自使用两侧，而不是对齐。']],
  [['C. elegans detection', '线虫细胞核检测'], ['The official detector is smaller than a nucleus and rewards blur, so MidSpot scores lower than DeepCAD-RT there (0.762 against 0.835). With a detector of nuclear size every method, and the raw data, reach 0.95.', '官方检测器小于细胞核，偏好模糊图像，因此 MidSpot 在该指标上低于 DeepCAD-RT（0.762 对 0.835）。换用核尺度检测器后，所有方法和原始数据都达到 0.95。']],
  [['References that share noise', '与输入共享噪声的参考'], ['The usual cryo-EM and JWST references are averages of the input frames, which rewards averaging. The cryo-EM row therefore trains on one half of the movie and is scored against the other half.', '冷冻电镜与 JWST 的常用参考由输入帧平均而成，偏向做平均。因此冷冻电镜一行改为只用电影的一半训练，并与另一半比较。']],
  [['What was corrected', '更正内容'], ['The electrode-array score of the previous page (287 σ) measured amplifier saturation and has been replaced by a benchmark on real spikes. The fly wing value of 16.85 dB could not be reproduced and was removed. The moving neurons first shown here travel 7 pixels per frame, not 16; they were replaced by a clip that does, and the gain is 5.3 instead of 6.2 dB.', '旧页面的电极阵列得分（287 σ）测的是放大器饱和，已换成基于真实尖峰的基准。果蝇翅盘的 16.85 dB 无法复现，已移除。最初展示的移动神经元实际每帧移动 7 像素而非 16 像素；现已换成确实移动 16 像素的录像，增益为 5.3 dB 而非 6.2 dB。']],
  [['How blind is it', '盲到什么程度'], ['Training, stopping and all thresholds use the raw recording only. Some design choices were made after seeing reference scores, which is why the neutrophil recording was kept aside and scored once at the end.', '训练、停止与全部阈值只用原始录像。部分设计选择是在看过参考得分后做出的，因此我们把中性粒细胞录像留到最后，只评分一次。']]];
const plateSwitch = (listSel, btnSel, imgSel, capSel, items, src) => { const L = items.map(([f, t, c]) => ({src: src(f), title: t, cap: c})); let k = 0; tabs($(listSel), items.map(i => i[1]), i => { k = i; const im = $(imgSel); im.src = L[i].src; im.alt = pick(L[i].title); $(capSel).replaceChildren(h('b', {}, bi(L[i].title)), ' ', bi(L[i].cap)); }); $(btnSel).addEventListener('click', () => LB.open(L, k)); };
plateSwitch('#proof-list', '#proof-btn', '#proof-img', '#proof-cap', PROOF, f => `proofs/${f}.webp${V}`);
plateSwitch('#si-list', '#si-btn', '#si-img', '#si-cap', SI, f => `si_figs/${f}.png${V}`);
{ const L = FIGS.map(([t], i) => ({src: `paper_figs/Fig${i + 1}.png${V}`, title: [`Figure ${i + 1}. ${t[0]}`, `图 ${i + 1}　${t[1]}`]})); let k = 0;
  tabs($('#fig-tabs'), FIGS.map(([t], i) => [`${i + 1}  ${t[0]}`, `${i + 1}　${t[1]}`]), i => { k = i; const im = $('#fig-img'); im.src = L[i].src; im.alt = pick(L[i].title); $('#fig-side').replaceChildren(h('h3', {}, bi(L[i].title)), h('ul', {}, FIGS[i][1].map(([a, t]) => h('li', {}, h('b', {}, a), bi(t))))); }); $('#fig-btn').addEventListener('click', () => LB.open(L, k)); }
{ const v = $('#vid'); let first = true; tabs($('#vid-list'), VIDS.map(q => q[1]), i => { v.src = `videos/${VIDS[i][0]}${V}`; $('#vid-cap').replaceChildren(h('b', {}, bi(VIDS[i][1])), ' ', bi(VIDS[i][2])); if (!first) v.play().catch(() => {}); first = false; }); }
{ let k = 0; const pre = $('#cli'); tabs($('#cli-tabs'), CLI.map(c => c[0]), i => { k = i; pre.replaceChildren(h('span', {class: 'c'}, 'pip install torch numpy scipy tifffile opencv-python'), '\n\n', h('span', {class: 'c'}, bi(CLI[i][1][0])), '\n', CLI[i][2]); $('#cli-note').replaceChildren(bi(CLI[i][3])); });
  const copy = (b, t) => navigator.clipboard.writeText(t).then(() => { const o = [...b.childNodes]; b.replaceChildren(bi(['Copied', '已复制'])); setTimeout(() => b.replaceChildren(...o), 1500); }, () => {}); $('#cli-copy').addEventListener('click', e => copy(e.currentTarget, CLI[k][2])); $('#bib-copy').addEventListener('click', e => copy(e.currentTarget, $('#bib').textContent)); }
$('#notes-list').replaceChildren(...NOTES.map(([t, p]) => h('div', {}, h('h3', {}, bi(t)), h('p', {}, bi(p)))));

/* ------------------------------------------------------------------ data-driven parts */
const [site, cards] = await Promise.all([fetch('data/site.json' + V).then(r => r.json()), fetch('all_ds/manifest.json' + V).then(r => r.json())]), byId = Object.fromEntries(cards.map(c => [c.id, c]));
const rowOf = (c, k) => c.rows.find(r => r[0] === k), val = (c, k, j) => { const r = rowOf(c, k); return r ? num(r[2][j]) : NaN; }, unit = t => /dB/.test(t) ? ' dB' : /σ/.test(t) ? ' σ' : '';
function best(c, j) { let b = null; for (const r of c.rows) if (!['raw', 'ours', 'ours2', 'oursd'].includes(r[0])) { const v = num(r[2][j]); if (Number.isFinite(v) && (!b || v > b.v)) b = {k: r[0], v, s: r[2][j]}; } return b; }
const img = (c, m) => `all_ds/${c.id}_${m}.webp${V}`, score = (c, m, j = c.cmp) => { const r = c.cols.length && rowOf(c, m); return r && r[2][j] !== '–' ? r[2][j] + unit(c.cols[j][0]) : ''; };
{ const c = byId.motion_v16; compare($('#hero-cmp'), {methods: c.panels, left: 'raw', right: 'ours', src: m => img(c, m), name: mname, score: m => score(c, m)}); }

/* ---- result table */
const GROUPS = [[['Living samples', '活体样本'], ['motion_v16', 'srdtrans30', 'zebrafish_ot', 'neutrophil', 'spine_gcamp6f', 'atp_2p', 'tribolium48', 'celegans4d', 'flywing_3d']], [['Voltage', '电压'], ['fast1k', 'voltage_cohort16', 'berst500']], [['Withheld frames, rebuilt', '重建被抽掉的帧'], ['zebrafish_heart_4d', 'hydra_half', 'hela_half']], [['Beyond microscopy', '显微之外'], ['spad_car', 'jwst_wasp39', 'cryoem_20s', 'crvd_iso', 'vib5khz', 'ct_3d', 'mri_3d', 'fibsem_3d', 'ultrasound_cardiac', 'fmri_7t', 'hdmea_13khz']]];
onRedraw(() => {
  const T = $('#board'), body = h('tbody'); let prev = false;
  for (const [g, ids] of GROUPS) {
    body.append(h('tr', {class: 'grp'}, h('th', {colspan: 7, scope: 'rowgroup'}, bi(g))));
    for (const id of ids) {
      const c = byId[id]; if (!c || !c.cols.length) continue; const j = c.cmp ?? 0, b = best(c, j), o = val(c, 'ours', j), t = c.cols[j][0], db = /dB/.test(t), sig = /σ/.test(t), d = j === 0 && c.gain != null ? c.gain : o - b.v, raw = rowOf(c, 'raw'), old = c.status === 'prev'; prev ||= old;
      const txt = sig ? (o / b.v).toFixed(1) + '×' : (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(db ? 2 : 3) + (db ? ' dB' : ''), tie = db ? Math.abs(d) < .15 : Math.abs(d) < .01;
      body.append(h('tr', {}, h('td', {}, h('a', {href: '#ds-' + id}, bi([c.en, c.zh]), old ? ' ◦' : ''), h('span', {class: 'who narrow'}, bi(c.cols[j]))), h('td', {class: 'wide'}, bi(c.cols[j])), h('td', {class: 'n wide'}, raw ? raw[2][j] : '–'), h('td', {class: 'who wide'}, mname(b.k)), h('td', {class: 'n'}, b.s), h('td', {class: 'n v4'}, rowOf(c, 'ours')[2][j], h('span', {class: 'dag'}, c.tuned && !old ? '†' : '')), h('td', {}, h('div', {class: 'gain'}, h('span', {}, txt), db && d > 0 ? h('div', {class: 'bar' + (tie ? ' tie' : ''), style: `width:${Math.min(100, d * 10).toFixed(1)}%`}) : h('span')))));
    }
  }
  T.replaceChildren(h('thead', {}, h('tr', {}, h('th', {}, bi(['Data set', '数据集'])), h('th', {class: 'wide'}, bi(['Measure', '指标'])), h('th', {class: 'n wide'}, bi(['Raw', '原始'])), h('th', {class: 'wide'}), h('th', {class: 'n'}, bi(['Best baseline', '最好的基线'])), h('th', {class: 'n'}, 'MidSpot v4'), h('th', {}, bi(['Gain', '增益'])))), body);
  $('#board-note').replaceChildren(bi(['† Average of several models, or settings adapted to the data set, partly with the reference scores in view: read these rows as exploratory. Each data set page also lists one run with the released defaults where available. The neutrophil recording is the only one that was kept unseen until the end. Bars show dB; a full bar is 10 dB. Grey bars are below 0.15 dB, within the spread between training runs. Spike SNR is given as a factor.' + (prev ? ' ◦ Previous release of the model; the v4 run is in progress.' : ''), '† 多个模型的平均，或针对该数据集调整过设置，其中部分调整是在看过参考得分后做出的，请视为探索性结果。数据集页面另列出发布默认设置下单次训练的结果（如有）。只有中性粒细胞录像直到最后都未被看过。条形表示 dB，满格为 10 dB；灰色表示不足 0.15 dB，与不同训练之间的波动相当。尖峰信噪比以倍数表示。' + (prev ? '标 ◦ 的行仍为上一版模型，v4 正在训练。' : '')]));
});

/* ---- score against speed */
onRedraw(() => {
  const S = site.speed, box = $('#speed'), ch = h('div', {class: 'chart'}), W = 560, H = 390, m = {l: 44, r: 112, t: 14, b: 44}, ks = Object.keys(S.y), X = v => m.l + (v - S.x[0]) / (S.x.at(-1) - S.x[0]) * (W - m.l - m.r), all = ks.flatMap(k => S.y[k]).filter(Number.isFinite), y0 = Math.floor(Math.min(...all) / 2) * 2, y1 = Math.ceil(Math.max(...all) / 2) * 2, Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
  box.replaceChildren(h('div', {class: 'chart-h'}, h('h3', {}, bi(['Quality holds as speed rises', '速度加快，画质不降']))), h('div', {class: 'legend'}, h('span', {}, h('i', {class: 'ln', style: 'border-color:var(--ours)'}), 'MidSpot v4'), h('span', {}, h('i', {class: 'ln', style: 'border-color:var(--rawc)'}), bi(['Baselines', '各基线']))), ch, h('p', {class: 'cap', style: 'margin-top:10px'}, bi(S.note)));
  const {s, tip} = frame(ch, W, H, pick(['PSNR against speed for all methods', '全部方法的 PSNR 随速度变化']));
  for (const v of ticks(y0, y1, 5)) { sv('line', {x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: 'gr'}, s); sv('text', {x: m.l - 9, y: Y(v) + 4, 'text-anchor': 'end'}, s, v); }
  for (const v of S.x) sv('text', {x: X(v), y: H - m.b + 21, 'text-anchor': 'middle'}, s, v); sv('text', {x: (m.l + W - m.r) / 2, y: H - 4, 'text-anchor': 'middle'}, s, pick(['Speed (pixels per frame)', '速度（像素/帧）'])); sv('text', {x: 0, y: 8}, s, 'PSNR (dB)');
  const bb = ks.filter(k => !['ours', 'raw'].includes(k)).sort((a, b) => S.y[b].at(-1) - S.y[a].at(-1))[0];
  for (const k of ks.filter(k => k !== 'ours')) sv('path', {d: pathOf(S.x, S.y[k], X, Y), fill: 'none', stroke: 'var(--rawc)', 'stroke-width': k === bb ? 2 : 1.4, opacity: k === bb ? 1 : .6, 'stroke-linejoin': 'round'}, s);
  sv('path', {d: pathOf(S.x, S.y.ours, X, Y), fill: 'none', stroke: 'var(--ours)', 'stroke-width': 2.5, 'stroke-linejoin': 'round'}, s); S.x.forEach((v, i) => sv('circle', {cx: X(v), cy: Y(S.y.ours[i]), r: 4.5, fill: 'var(--ours)', stroke: 'var(--bg)', 'stroke-width': 2}, s));
  sv('text', {x: X(S.x.at(-1)) + 12, y: Y(S.y.ours.at(-1)) + 4, class: 'lab-ours'}, s, 'MidSpot v4'); sv('text', {x: X(S.x.at(-1)) + 12, y: Y(S.y[bb].at(-1)) + 4}, s, mname(bb)); sv('text', {x: X(S.x.at(-1)) + 12, y: Y(S.y.raw.at(-1)) + 4}, s, mname('raw'));
  const cr = sv('line', {y1: m.t, y2: H - m.b, class: 'ax', visibility: 'hidden'}, s), hit = sv('rect', {x: m.l - 20, y: 0, width: W - m.l - m.r + 40, height: H - m.b, class: 'hit', tabindex: 0}, s); let cur = 3;
  const at = (i, e) => { cur = i; cr.setAttribute('x1', X(S.x[i])); cr.setAttribute('x2', X(S.x[i])); cr.setAttribute('visibility', 'visible'); tipAt(ch, tip, e, `${S.x[i]} ${pick(['px per frame', '像素/帧'])}`, ks.slice().sort((a, b) => S.y[b][i] - S.y[a][i]).map(k => [mname(k), S.y[k][i].toFixed(1) + ' dB'])); }, off = () => { tip.hidden = true; cr.setAttribute('visibility', 'hidden'); };
  hit.addEventListener('pointermove', e => { const r = s.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; at(S.x.reduce((a, v, i) => Math.abs(X(v) - px) < Math.abs(X(S.x[a]) - px) ? i : a, 0), e); }); hit.addEventListener('pointerleave', off); hit.addEventListener('blur', off); hit.addEventListener('focus', () => at(cur, {})); hit.addEventListener('keydown', e => { const d = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (d) { e.preventDefault(); at(Math.max(0, Math.min(S.x.length - 1, cur + d)), {}); } });
});

/* ---- sixteen cells */
let cohM = 'snr';
onRedraw(function draw() {
  const C = site.cohort, box = $('#cohort'), ch = h('div', {class: 'chart'}), M = {snr: ['Robust SNR', '稳健信噪比'], snr_std: ['SNR, s.d.', '标准差信噪比'], corr: ['Electrode r', '电极相关']}, log = cohM !== 'corr', cells = C.cells.slice().sort((a, b) => b.ours[cohM] - a.ours[cohM]), rh = 21, W = 560, m = {l: 150, r: 18, t: 6, b: 42}, H = m.t + m.b + cells.length * rh;
  const lo = log ? .4 : 0, hi = cohM === 'snr' ? 300 : log ? 80 : 1, X = v => m.l + (log ? Math.log(Math.max(v, lo) / lo) / Math.log(hi / lo) : Math.max(0, v)) * (W - m.l - m.r);
  const seg = h('div', {class: 'seg', role: 'group'}, Object.keys(M).map(k => h('button', {type: 'button', 'aria-pressed': k === cohM, onclick: () => { cohM = k; draw(); }}, bi(M[k])))), mu = C.means, dg = cohM === 'corr' ? 3 : 1, T = C.test[cohM];
  box.replaceChildren(h('div', {class: 'chart-h'}, h('h3', {}, bi(['Sixteen cells with electrodes', '16 个带电极的细胞'])), seg), h('div', {class: 'legend'}, [['ours', 'MidSpot v4', '--ours'], ['deepcad', 'DeepCAD-RT', '--base'], ['raw', null, '--rawc']].map(([k, n, c]) => h('span', {}, h('i', {style: `background:var(${c})`}), n || bi(nameOf.raw), ` ${mu[k][cohM].toFixed(dg)}`))), ch,
    h('p', {class: 'cap', style: 'margin-top:10px'}, bi([`Numbers in the legend are means. MidSpot is higher than DeepCAD-RT in ${T.wins} of ${T.n} cells (Wilcoxon p = ${T.wilcoxon_p.toPrecision(1)}).`, `图例中的数字为平均值。MidSpot 在 ${T.n} 个细胞中的 ${T.wins} 个高于 DeepCAD-RT（Wilcoxon p = ${T.wilcoxon_p.toPrecision(1)}）。`])));
  const {s, tip} = frame(ch, W, H, pick(['Per-cell comparison', '逐细胞比较']));
  for (const v of log ? [1, 3, 10, 30, 100, 300].filter(v => v <= hi) : [0, .25, .5, .75, 1]) { sv('line', {x1: X(v), x2: X(v), y1: m.t, y2: H - m.b, class: 'gr'}, s); sv('text', {x: X(v), y: H - m.b + 19, 'text-anchor': 'middle'}, s, v); }
  sv('text', {x: (m.l + W - m.r) / 2, y: H - 3, 'text-anchor': 'middle'}, s, pick(cohM === 'corr' ? ['Correlation with the electrode', '与电极的相关'] : ['Spike SNR (σ), logarithmic', '尖峰信噪比 (σ)，对数坐标']));
  cells.forEach((c, i) => { const y = m.t + i * rh + rh / 2, q = ['raw', 'deepcad', 'ours'].map(k => X(c[k][cohM])); sv('text', {x: m.l - 14, y: y + 4, 'text-anchor': 'end'}, s, c.name); sv('line', {x1: Math.min(...q), x2: Math.max(...q), y1: y, y2: y, class: 'ax'}, s); ['--rawc', '--base', '--ours'].forEach((f, j) => sv('circle', {cx: q[j], cy: y, r: j === 2 ? 5.5 : 4.5, fill: `var(${f})`, stroke: 'var(--bg)', 'stroke-width': 1.5}, s));
    const hit = sv('rect', {x: 0, y: y - rh / 2, width: W, height: rh, class: 'hit', tabindex: 0, 'aria-label': `${c.name}: ${c.ours[cohM].toFixed(dg)}`}, s), on = e => tipAt(ch, tip, e, c.name, ['ours', 'deepcad', 'raw'].map(k => [mname(k), c[k][cohM].toFixed(dg)])), off = () => { tip.hidden = true; }; hit.addEventListener('pointermove', on); hit.addEventListener('pointerleave', off); hit.addEventListener('focus', () => { const r = hit.getBoundingClientRect(); on({clientX: r.left + r.width / 2, clientY: r.top}); }); hit.addEventListener('blur', off); });
});

/* ---- ablation */
const SAY = {I: ['Past frames alone delay the spikes by 1.8 ms, and an unaligned average almost erases them. Restricting the neighbours to one parity makes little difference.', '只用过去帧会让尖峰推迟 1.8 毫秒，直接平均几乎抹掉尖峰。只取单一奇偶的相邻帧则差别很小。'], II: ['Dropping one side costs 1.4 to 2.4 dB. In these calm scenes the unaligned average ties with the full midpoint.', '去掉一侧损失 1.4 到 2.4 dB。在这些平静的场景中，直接平均与完整中点打平。'], III: ['For neurons moving 12 pixels per frame, alignment is worth 2.5 dB and using both sides 1.9 dB; every single frame gains. In the heart most of the field is slow; where nuclei move more than 12 pixels, alignment is worth 3.5 dB. The 16 pixel version is being repeated because its displacement search was too short.', '对每帧移动 12 像素的神经元，对齐贡献 2.5 dB，使用两侧贡献 1.9 dB，每一帧都有提升。心脏视野大部分运动缓慢；在细胞核移动超过 12 像素处，对齐贡献 3.5 dB。每帧 16 像素的版本因位移搜索范围过短，正在重做。'], IV: ['When planes or frames are missing, using both sides is worth 1.4 to 2.3 dB.', '当切层或帧缺失时，使用两侧带来 1.4 到 2.3 dB。']};
function dots(host, c) {
  const ch = h('div', {class: 'chart'}), rh = 32, W = 372, m = {l: 138, r: 102, t: 4, b: 28}, H = m.t + m.b + c.rows.length * rh, vv = c.rows.flatMap(r => [r.mean - (r.sd || 0), r.mean + (r.sd || 0)]), span = Math.max(...vv) - Math.min(...vv) || 1, a = Math.min(...vv) - span * .08, b = Math.max(...vv) + span * .06, X = q => m.l + (q - a) / (b - a) * (W - m.l - m.r), f = q => q.toFixed(c.dec);
  host.append(h('div', {}, h('h3', {style: 'font-size:1.04rem'}, bi(c.title)), h('p', {class: 'small', style: 'margin:2px 0 10px'}, bi(c.metric)), ch)); const {s} = frame(ch, W, H, pick(c.title) + ': ' + c.rows.map(r => `${pick(r.name)} ${f(r.mean)}`).join(', '));
  { const T = ticks(a, b, 4), dg = Math.max(...T.map(t => (String(t).split('.')[1] || '').length)); for (const t of T) { sv('line', {x1: X(t), x2: X(t), y1: m.t, y2: H - m.b, class: 'gr'}, s); sv('text', {x: X(t), y: H - m.b + 18, 'text-anchor': 'middle'}, s, t.toFixed(dg)); } }
  c.rows.forEach((r, i) => { const y = m.t + i * rh + rh / 2, o = r.k === 'none', col = o ? 'var(--ours)' : 'var(--rawc)'; sv('text', {x: m.l - 14, y: y + 4, 'text-anchor': 'end', class: o ? 'lab-ours' : ''}, s, pick(r.name)); if (r.sd) sv('line', {x1: X(r.mean - r.sd), x2: X(r.mean + r.sd), y1: y, y2: y, stroke: col, 'stroke-width': 2}, s); sv('circle', {cx: X(r.mean), cy: y, r: o ? 6 : 5, fill: col, stroke: 'var(--bg)', 'stroke-width': 1.5}, s); sv('text', {x: W - m.r + 12, y: y + 4, class: o ? 'strong' : ''}, s, f(r.mean) + (r.sd != null ? ` ± ${r.sd.toFixed(c.dec)}` : '')); });
}
{ let k = 2; const show = i => { k = i; const A = site.ablation[i], host = $('#abl-charts'); $('#abl-say').replaceChildren(bi(SAY[A.id])); host.replaceChildren(); A.charts.forEach(c => dots(host, c)); const p = v => v == null ? '–' : v < 1e-3 ? v.toExponential(0).replace('e-', ' × 10^−') : v.toPrecision(2);
    const pt = v => { const t = p(v), q = t.split('^'); return q.length > 1 ? [q[0], h('sup', {}, q[1])] : [t]; };
    $('#abl-table').replaceChildren(h('thead', {}, h('tr', {}, [['Data set', '数据集'], ['Control', '对照'], ['Full midpoint', '完整中点'], ['Control', '对照'], ['Gain per frame (dB)', '逐帧增益 (dB)'], ['Frames won', '胜出帧比例'], ['p', 'p']].map((t, j) => h('th', {class: j > 1 ? 'n' : ''}, bi(t))))), h('tbody', {}, A.table.map((r, i) => h('tr', {}, i && A.table[i - 1].data[0] === r.data[0] ? null : h('td', {rowspan: A.table.filter(q => q.data[0] === r.data[0]).length}, bi(r.data), h('span', {class: 'who'}, bi(r.metric))), h('td', {}, bi(r.control)), h('td', {class: 'n', style: 'font-weight:600'}, r.full), h('td', {class: 'n'}, r.ctrl), h('td', {class: 'n'}, r.gain == null ? '–' : (r.gain >= 0 ? '+' : '−') + Math.abs(r.gain).toFixed(2)), h('td', {class: 'n'}, r.win == null ? '–' : r.win.toFixed(r.win === 100 ? 0 : 1) + ' %'), h('td', {class: 'n'}, ...pt(r.p)))))); };
  const go = tabs($('#abl-tabs'), site.ablation.map(a => [`${a.id}  ${a.name[0]}`, `${a.id}　${a.name[1]}`]), show, k); redraw.add(() => go(k)); }

/* ---- gallery */
const CATS = [['all', ['All', '全部']], ['ca', ['Calcium and sensors', '钙与分子探针']], ['volt', ['Voltage', '电压']], ['time', ['Motion and missing frames', '运动与缺失帧']], ['vol', ['Volumes', '体积']], ['phys', ['Beyond microscopy', '显微之外']]]; let cat = 'all';
function mini(c) { const s = sv('svg', {viewBox: '0 0 220 130', width: '100%'}), R = c.rows.filter(r => !['ours2', 'oursd'].includes(r[0])), j = c.cmp ?? 0, v = R.map(r => num(r[2][j])), mx = Math.max(...v.filter(Number.isFinite)), bh = 122 / R.length; R.forEach((r, i) => { const y = 6 + i * bh, own = r[0] === 'ours', w = Math.max(2, (v[i] || 0) / mx * 150); sv('text', {x: 60, y: y + bh / 2 + 1, 'text-anchor': 'end', style: `font-size:8.6px;fill:var(${own ? '--ours-text' : '--ink-3'});font-weight:${own ? 600 : 400}`}, s, r[0] === 'raw' ? mname('raw') : mname(r[0])); sv('rect', {x: 66, y, width: w, height: bh - 5, rx: 2, fill: own ? 'var(--ours)' : 'var(--rawc)', opacity: own ? 1 : .55}, s); }); return s; }
onRedraw(() => {
  $('#gal-chips').replaceChildren(...CATS.map(([k, t]) => h('button', {type: 'button', 'aria-pressed': k === cat, onclick: () => { cat = k; repaint(); }}, bi(t), ` ${k === 'all' ? cards.length : cards.filter(c => c.cat === k).length}`)));
  $('#gal').replaceChildren(...cards.filter(c => cat === 'all' || c.cat === cat).map(c => { const o = c.panels.includes('ours'), j = c.cmp ?? 0; return h('button', {type: 'button', class: 'gcard', onclick: () => open(c.id)}, h('span', {class: 'thumb'}, o ? [h('img', {src: img(c, 'ours'), alt: '', loading: 'lazy'}), h('img', {class: 'r', src: img(c, 'raw'), alt: '', loading: 'lazy'})] : h('span', {class: 'plot'}, mini(c))), h('h3', {}, bi([c.en, c.zh])), h('span', {class: 'line'}, c.cols.length ? [h('span', {}, bi(c.cols[j])), h('b', {}, rowOf(c, 'ours')[2][j])] : h('span', {}, bi(['Visual comparison', '目视比较'])))); }));
});

/* ---- line profile or trace: reference dashed, MidSpot in colour, one chosen baseline in blue */
async function curve(host, c, kind, half = false) {
  const P = await fetch(`all_ds/${kind === 'trace' ? c.trace : c.id + '_profile'}.json${V}`).then(r => r.json()), T = P.tracks, ref = P.ref || T.gt, ms = Object.keys(T).filter(k => !['gt', 'ours'].includes(k)); let sel = ms.includes('deepcad') ? 'deepcad' : ms.find(k => k !== 'raw') || ms[0];
  const n = T.ours.length, xs = Array.from({length: n}, (_, i) => kind === 'trace' ? i * P.dt : i * P.step), ch = h('div', {class: 'chart'}), pickr = h('select', {'aria-label': 'Baseline / 对照'}, ms.map(k => h('option', {value: k}, mname(k)))); pickr.value = sel; pickr.addEventListener('change', () => { sel = pickr.value; draw(); });
  const title = kind === 'trace' ? (c.id === 'fast1k' ? ['Voltage trace with electrode', '电压轨迹与电极'] : c.id === 'hdmea_13khz' ? ['Spikes on one electrode', '单个电极上的尖峰'] : ['Activity of one cell body', '单个胞体的活动']) : ['Line profile', '线剖面'], refN = kind === 'trace' ? (c.id === 'fast1k' ? ['Electrode', '电极'] : c.id === 'hdmea_13khz' ? ['Independent template', '独立模板'] : ['High-SNR recording, smoothed', '高信噪比录像（平滑）']) : nameOf.gt;
  host.append(h('div', {class: 'blk'}, h('div', {class: 'chart-h'}, h('h3', {}, bi(title)), h('label', {class: 'pick'}, bi(['Compare with', '对照']), pickr)), h('div', {class: 'legend'}, h('span', {}, h('i', {class: 'ln', style: 'border-color:var(--ours)'}), 'MidSpot v4'), h('span', {}, h('i', {class: 'ln', style: 'border-color:var(--base)'}), h('span', {class: 'who2'})), ref ? h('span', {}, h('i', {class: 'ln', style: 'border-color:var(--ink);border-top-style:dashed;border-top-width:1.5px'}), bi(refN)) : null), ch, kind === 'trace' ? null : h('p', {class: 'small', style: 'margin-top:8px'}, bi([`Intensity along row ${P.row + 1} of ${P.rows} of the pictures above, on their common grey scale.`, `上方图像第 ${P.row + 1} 行（共 ${P.rows} 行）的强度，使用相同灰度范围。`]))));
  function draw() {
    const W = half || innerWidth < 760 ? 560 : 1100, H = half ? 380 : 300, m = {l: 14, r: 14, t: 10, b: 40}; $('.who2', host.lastElementChild).textContent = mname(sel); const {s, tip} = frame(ch, W, H, pick(title)), L = [T[sel], T.ours, ref].filter(Boolean), f = sel === 'raw' ? [T.ours, ref].filter(Boolean).flat() : L.flat(), so = f.slice().sort((a, b) => a - b); let y0 = so[Math.floor(so.length * .001)], y1 = so.at(-1); const pd = (y1 - y0) * .1; y0 -= pd; y1 += pd; const X = v => m.l + v / xs.at(-1) * (W - m.l - m.r), Y = v => H - m.b - (Math.min(y1, Math.max(y0, v)) - y0) / (y1 - y0) * (H - m.t - m.b);
    sv('line', {x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'ax'}, s); for (const t of ticks(0, xs.at(-1), 8)) sv('text', {x: X(t), y: H - m.b + 19, 'text-anchor': 'middle'}, s, t); sv('text', {x: W - m.r, y: H - 2, 'text-anchor': 'end'}, s, pick(P.unit === 'ms' ? ['Time (ms)', '时间（毫秒）'] : P.unit === 's' ? ['Time (s)', '时间（秒）'] : ['Position (pixels)', '位置（像素）']));
    if (ref) sv('path', {d: pathOf(xs, ref, X, Y), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.3, 'stroke-dasharray': '5 4', opacity: .75}, s); sv('path', {d: pathOf(xs, T[sel], X, Y), fill: 'none', stroke: 'var(--base)', 'stroke-width': 1.7, opacity: sel === 'raw' ? .55 : 1}, s); sv('path', {d: pathOf(xs, T.ours, X, Y), fill: 'none', stroke: 'var(--ours)', 'stroke-width': 2.2}, s);
    const cr = sv('line', {y1: m.t, y2: H - m.b, class: 'ax', visibility: 'hidden'}, s), hit = sv('rect', {x: 0, y: 0, width: W, height: H - m.b, class: 'hit'}, s); hit.addEventListener('pointermove', e => { const r = s.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width * W - m.l) / (W - m.l - m.r) * (n - 1)))); cr.setAttribute('x1', X(xs[i])); cr.setAttribute('x2', X(xs[i])); cr.setAttribute('visibility', 'visible'); tipAt(ch, tip, e, `${+xs[i].toFixed(2)} ${P.unit === 'px' ? pick(['px', '像素']) : P.unit}`, [['MidSpot v4', T.ours[i].toFixed(3)], [mname(sel), T[sel][i].toFixed(3)], ...(ref ? [[pick(refN), ref[i].toFixed(3)]] : [])]); }); hit.addEventListener('pointerleave', () => { tip.hidden = true; cr.setAttribute('visibility', 'hidden'); });
  }
  draw();
}

/* ---- data set sheet with its own address (#ds-<id>) */
const sheet = $('#sheet'); let now = null;
function fillSheet(c) {
  now = c.id; $('#sheet-title').replaceChildren(bi([c.en, c.zh])); const body = $('#sheet-body'), left = h('div'), right = h('div'); body.replaceChildren(h('div', {class: 'sheet-top'}, left, right)); body.scrollTop = 0; const L = c.panels.map(m => ({src: img(c, m), pix: true, title: [`${c.en}: ${Array.isArray(nameOf[m]) ? nameOf[m][0] : nameOf[m]}`, `${c.zh}：${Array.isArray(nameOf[m]) ? nameOf[m][1] : nameOf[m]}`], cap: null}));
  if (c.panels.includes('ours')) compare(left, {methods: c.panels, left: 'raw', right: 'ours', src: m => img(c, m), name: mname, score: m => score(c, m, 0)}); else if (c.id === 'voltage_cohort16') left.append(h('p', {class: 'cap'}, bi(['The per-cell chart is in the results section.', '逐细胞图表见结果部分。'])), h('div', {style: 'margin-top:12px'}, mini(c))); else if (c.trace) curve(left, c, 'trace', true).catch(() => {}); else left.append(mini(c));
  right.append(h('p', {class: 'lead', style: 'font-size:1.02rem'}, bi([c.desc_en, c.desc_zh])));
  if (c.cols.length) { const mx = c.cols.map((_, j) => Math.max(...c.rows.filter(r => r[0] !== 'raw').map(r => num(r[2][j])).filter(Number.isFinite))); right.append(h('div', {class: 'scroll', style: 'margin-top:20px'}, h('table', {class: 't-rule'}, h('thead', {}, h('tr', {}, h('th', {}, bi(['Method', '方法'])), c.cols.map(t => h('th', {class: 'n'}, bi(t))))), h('tbody', {}, c.rows.map(r => h('tr', {class: r[0] === 'ours' ? 'ours' : ''}, h('td', {}, r[0] === 'raw' ? bi(nameOf.raw) : r[0] === 'ours2' ? bi(['MidSpot v4, 3-plane consensus', 'MidSpot v4，3 层共识']) : r[0] === 'oursd' ? bi(['MidSpot v4, one run, defaults', 'MidSpot v4，默认设置单次训练']) : r[1] === 'MidSpot (previous release)' ? bi(['MidSpot, previous release', 'MidSpot，上一版']) : r[1]), r[2].map((v, j) => h('td', {class: 'n' + (r[0] !== 'raw' && Math.abs(num(v) - mx[j]) < 1e-9 ? ' best' : '')}, v)))))))); }
  if (c.status === 'prev') right.append(h('p', {class: 'note'}, bi(['This entry still shows the previous release. The v4 run is in progress.', '此项仍为上一版模型的结果，v4 正在训练。']))); if (c.how) right.append(h('p', {class: 'small', style: 'margin-top:14px'}, bi(c.how))); if (c.note) right.append(h('p', {class: 'note'}, bi(c.note)));
  if (c.panels.length > 2) body.append(h('div', {class: 'blk'}, h('h3', {}, bi(['Every method on the same field', '同一视野下的全部方法'])), h('div', {class: 'grid9', style: `--n:${c.panels.length === 9 ? 5 : c.panels.length > 6 ? 4 : c.panels.length === 5 ? 5 : 3}`}, c.panels.map((m, i) => h('button', {type: 'button', class: m === 'ours' ? 'is-ours' : '', onclick: () => LB.open(L, i)}, h('img', {src: img(c, m), alt: mname(m), loading: 'lazy'}), h('span', {}, bi(nameOf[m])))))));
  if (c.extra?.panels.length) { const t = c.extra.kind === 'xz' ? ['Side view (depth runs downwards)', '侧视图（深度向下）'] : ['One line of pixels over 13 seconds', '一行像素在 13 秒内的变化'], src = m => `all_ds/${c.id}_${c.extra.kind}_${m}.webp${V}`, E = c.extra.panels.map(m => ({src: src(m), pix: true, title: Array.isArray(nameOf[m]) ? nameOf[m] : [nameOf[m], nameOf[m]]})); body.append(h('div', {class: 'blk'}, h('h3', {}, bi(t)), h('div', {class: 'grid9', style: `--n:${c.extra.panels.length === 9 ? 5 : 4}`}, c.extra.panels.map((m, i) => h('button', {type: 'button', class: m === 'ours' ? 'is-ours' : '', onclick: () => LB.open(E, i)}, h('img', {src: src(m), alt: mname(m), loading: 'lazy'}), h('span', {}, bi(nameOf[m]))))))); }
  if (c.trace && c.panels.length) curve(body, c, 'trace').catch(() => {}); if (c.profile) curve(body, c, 'profile').catch(() => {});
}
function open(id, push = true) { const c = byId[id]; if (!c) return; fillSheet(c); if (!sheet.open) sheet.showModal(); $('#sheet-body').focus({preventScroll: true}); if (push) history.replaceState(null, '', '#ds-' + id); }
const step = d => { const v = cards.filter(c => cat === 'all' || c.cat === cat), i = v.findIndex(c => c.id === now); open(v[(i + d + v.length) % v.length].id); };
$('#sheet-close').onclick = () => sheet.close(); $('#sheet-prev').onclick = () => step(-1); $('#sheet-next').onclick = () => step(1);
sheet.addEventListener('close', () => { now = null; if (location.hash.startsWith('#ds-')) history.replaceState(null, '', location.pathname + location.search); }); sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
redraw.add(() => { if (sheet.open && now) fillSheet(byId[now]); });
const fromHash = () => { const m = location.hash.match(/^#ds-(.+)$/); if (m) open(decodeURIComponent(m[1]), false); }; addEventListener('hashchange', fromHash); fromHash();
