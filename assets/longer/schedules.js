(() => {
  'use strict';
  const root = document.getElementById('training-schedules');
  if (!root) return;
  const grid = root.querySelector('.ts-pics');
  const controls = Array.from(root.querySelectorAll('[name="ts-case"]'));
  const views = Array.from(grid.querySelectorAll('canvas'));
  const stamp = root.querySelector('.ts-label');
  const pending = root.querySelector('.ts-loading');
  const failed = root.querySelector('.ts-failed');
  const method = views.map(c => c.dataset.name);
  if (controls.length !== 8 || views.length !== 9) return;
  const permitted = () => controls.find(a => a.checked) || controls[3];
  function activate() {
    const selected = new URL(location.href).searchParams.get('schedule');
    const target = controls.find(a => a.value === selected);
    if (target) target.checked = true;
    if (location.hash === '#training-schedules') {
      root.open = true;
      requestAnimationFrame(() => root.scrollIntoView({block:'start', behavior:'instant'}));
    }
  }
  let source;
  let fetching;
  function draw() {
    if (!source) return;
    const current = permitted();
    const i = controls.indexOf(current);
    views.forEach((canvas, j) => {
      const ctx = canvas.getContext('2d', {alpha:false, willReadFrequently:true});
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(source, 64 * j, 64 * i, 64, 64, 0, 0, 64, 64);
      canvas.dataset.case = current.value;
      canvas.dataset.frame = current.dataset.frame;
      canvas.setAttribute('aria-label', method[j] + ' · ' + current.value + ' · ' + current.dataset.frame);
    });
    ['zh','en'].forEach(lang => {
      stamp.querySelector('[lang="'+lang+'"]').textContent = current.dataset[lang];
    });
    grid.hidden = true;
    root.dataset.case = current.value;
    root.dataset.frame = current.dataset.frame;
    pending.hidden = true;
    failed.hidden = true;
    grid.hidden = false;
    grid.setAttribute('aria-busy','false');
  }
  function load() {
    if (source) {draw();return}
    if (fetching || !root.open) return;
    fetching = true;
    pending.hidden = false;
    failed.hidden = true;
    grid.setAttribute('aria-busy','true');
    const sheet = new Image();
    sheet.src = root.dataset.pixels;
    sheet.decode().then(() => {
      if (sheet.naturalWidth !== 576 || sheet.naturalHeight !== 512) throw new Error('Sheet dimensions');
      source = sheet;
      draw();
    }).catch(() => {
      source = null;
      pending.hidden = true;
      failed.hidden = false;
      grid.setAttribute('aria-busy','false');
    }).finally(() => {fetching = false;});
  }
  root.addEventListener('toggle', () => { if (root.open) load(); });
  root.addEventListener('change', e => {
    if (!controls.includes(e.target)) return;
    load();
    if (location.hash === '#training-schedules') {
      const url = new URL(location.href);
      url.searchParams.set('schedule',permitted().value);
      history.replaceState(history.state,'',url);
    }
  });
  window.addEventListener('hashchange',()=>{if (location.hash==='#training-schedules'){activate();load();}});
  activate();
  load();
})();
