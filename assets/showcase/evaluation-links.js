// The existing evaluation app fills tables after the browser's first fragment
// scroll. Reposition the initial target as that content changes the page height.
(() => {
  const hash = location.hash;
  if (!hash || hash.startsWith("#ds-") || hash === "#top") return;
  if (performance.getEntriesByType("navigation")[0]?.type === "back_forward") return;
  let id;
  try { id = decodeURIComponent(hash.slice(1)); } catch { return; }

  const listeners = new AbortController();
  const observer = new ResizeObserver(place);
  function stop() {
    observer.disconnect();
    listeners.abort();
  }
  function place() {
    if (location.hash !== hash) return stop();
    const target = document.getElementById(id);
    if (target?.getClientRects().length) {
      target.scrollIntoView({block: "start", behavior: "instant"});
    }
  }
  // Yield immediately to manual navigation, including keyboard and touch.
  for (const event of ["wheel", "touchstart", "pointerdown", "keydown", "hashchange", "pagehide"]) {
    addEventListener(event, stop, {signal: listeners.signal, passive: true});
  }
  addEventListener("load", place, {signal: listeners.signal, once: true});
  observer.observe(document.body);
  setTimeout(stop, 15000);
})();
