(() => {
  'use strict';
  const hero = document.getElementById('hero-cmp');
  const panel = document.getElementById('motion-samples');
  if (!hero || !panel) return;
  const buttons = Array.from(panel.querySelectorAll('[data-sample-frame]'));
  function attach() {
    const player = hero.querySelector('.ms-motion');
    const range = player?.querySelector('input.ms-clock');
    if (!range || range.min !== '30' || range.max !== '129') return false;
    function sync() {
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(button.dataset.sampleFrame === player.dataset.frame));
      }
    }
    for (const button of buttons) {
      button.addEventListener('click', () => {
        range.value = button.dataset.sampleFrame;
        range.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    sync();
    new MutationObserver(sync).observe(player, { attributes: true, attributeFilter: ['data-frame','aria-busy'] });
    panel.querySelector('.sample-pair').hidden = false;
    return true;
  }
  if (!attach()) {
    const observer = new MutationObserver(() => { if (attach()) observer.disconnect(); });
    observer.observe(hero, { childList: true });
  }
})();
