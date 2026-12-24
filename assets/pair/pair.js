(() => {
  "use strict";
  const root = document.getElementById("ring-pair");
  if (!root) return;
  const $ = selector => root.querySelector(selector);
  const all = selector => Array.from(root.querySelectorAll(selector));
  const t = (en, zh) => document.documentElement.dataset.lang === "en" ? en : zh;
  const label = (el, text) => el.setAttribute("aria-label", text);
  const times = all("[data-rp-time]");
  const controls = all("#pair-controls button");
  const keys = ["raw", ...controls.map(el => el.dataset.rpImage), "ours", "gt"];
  const names = Object.fromEntries(controls.map(el => [el.dataset.rpImage, el.textContent.trim()]));
  const frames = times.map(el => Number(el.dataset.rpTime));
  const locations = JSON.parse(root.dataset.markers);
  const nav = $(".rp-nav"), clock = $(".rp-clock"), lens = $(".rp-lens");
  const play = $(".rp-play"), prev = $(".rp-prev"), next = $(".rp-next");
  const chosen = $(".rp-chosen"), link = $(".rp-all");
  const sheets = Object.fromEntries(all(".rp-sheet").map(img => [img.dataset.rpView, img]));
  const panels = all("[data-rp-image]").map(el => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", {alpha: false});
    return {el, canvas, ctx, poster: el.querySelector("img")};
  });
  let frame = Number(root.dataset.frame);
  let mode = "field";
  let timer = null;

  function stamp(n) {
    const delta = (n - 91) * 1000 / 30;
    const ms = delta ? (delta < 0 ? "−" : "+") + Math.abs(delta).toFixed(1) : "0";
    return t("Frame " + n, "第 " + n + " 帧") + " · " + ms + " ms";
  }

  function playLabel() {
    const running = timer !== null;
    play.setAttribute("aria-pressed", String(running));
    clock.setAttribute("aria-live", running ? "off" : "polite");
    label(play, running ? t("Pause", "暂停") :
      t("Play frames 89 to 93 in slow motion", "慢放第 89 至 93 帧"));
  }

  function stop() {
    clearInterval(timer);
    timer = null;
    playLabel();
  }

  function language() {
    label(nav, t("Five frames, times relative to frame 91", "五帧对照，时间以第 91 帧为零点"));
    label(prev, t("Previous frame", "上一帧"));
    label(next, t("Next frame", "下一帧"));
    for (const button of times) label(button, stamp(Number(button.dataset.rpTime)));
    playLabel();
    clock.textContent = stamp(frame);
    for (const {el, canvas} of panels) {
      if (el.tagName !== "FIGURE") continue;
      const text = el.querySelector("figcaption").innerText;
      canvas.setAttribute("role", "img");
      const button = el.querySelector(".rp-photo");
      const action = mode === "field" ? t("Enlarge pair", "放大双环") : t("Fixed view", "固定视野");
      label(button, text + " · " + stamp(frame) + " · " + action);
      button.setAttribute("aria-pressed", String(mode === "detail"));
      label(canvas, text + " · " + stamp(frame));
    }
    label(link, link.querySelector('[lang="' + document.documentElement.dataset.lang + '"]').textContent +
      " · " + names[chosen.dataset.rpImage] + " / MidSpot · " + stamp(frame));
  }

  // All methods change in one synchronous paint. Each PNG contains exactly
  // nine columns by five rows, stored at the source sampling resolution.
  function draw() {
    const row = frames.indexOf(frame);
    const [w, h] = mode === "field" ? [128, 48] : [48, 36];
    const [x, y] = locations[row];
    root.style.setProperty("--rp-x", 100 * x / 128 + "%");
    root.style.setProperty("--rp-y", 100 * y / 48 + "%");
    root.dataset.view = mode;
    for (const {el, canvas, ctx} of panels) {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const key = el.dataset.rpImage;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sheets[mode], keys.indexOf(key) * w, row * h, w, h, 0, 0, w, h);
      canvas.dataset.rpFrame = String(frame);
      canvas.dataset.rpKey = key;
    }
    for (const button of controls) {
      button.setAttribute("aria-pressed", String(button.dataset.rpImage === chosen.dataset.rpImage));
    }
    for (const b of times) b.setAttribute("aria-pressed", String(Number(b.dataset.rpTime) === frame));
    prev.disabled = row === 0;
    next.disabled = row === frames.length - 1;
    const zoomed = mode === "detail";
    lens.setAttribute("aria-pressed", String(zoomed));
    $(".rp-wide").hidden = $(".rp-follow").hidden = !zoomed;
    $(".rp-magnify").hidden = $(".rp-guide").hidden = zoomed;
    root.dataset.frame = String(frame);
    language();
  }

  function select(index) {
    stop();
    frame = frames[Math.max(0, Math.min(frames.length - 1, index))];
    draw();
  }

  function showControl(button) {
    stop();
    chosen.dataset.rpImage = button.dataset.rpImage;
    chosen.querySelector("figcaption").textContent = names[chosen.dataset.rpImage];
    draw();
    revealComparison();
  }

  function revealComparison() {
    // On small screens the chosen method may still be visible after the
    // reference has scrolled away. Keep the whole comparison in view.
    const fields = $(".rp-fields");
    const area = fields.getBoundingClientRect();
    const head = document.querySelector(".masthead")?.getBoundingClientRect().bottom || 0;
    if (area.top < head || area.bottom > innerHeight) {
      const room = innerHeight - head - 16;
      const target = area.bottom - nav.getBoundingClientRect().top <= room ? nav : fields;
      target.scrollIntoView({block: "start", behavior: "instant"});
    }
  }

  // Reuse the existing sampler's public form controls only on explicit hand-off.
  // Its index validation, motion module, rendering and shortcuts remain untouched.
  function handoff(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    stop();
    const target = document.getElementById("hero-cmp");
    if (!target) return;
    const n = frame, key = chosen.dataset.rpImage;
    function sync() {
      // The host sets its own initial frame before clearing aria-busy.
      if (target.getAttribute("aria-busy") === "true") return false;
      const [a, b] = target.querySelectorAll(".ms-choice select");
      const range = target.querySelector(".ms-clock");
      if (!a || !b || !range || +range.min > n || +range.max < n) return false;
      if (!Array.from(a.options).some(option => option.value === key)) return false;
      a.value = key;
      b.value = "ours";
      range.value = String(n);
      range.dispatchEvent(new Event("input", {bubbles: true}));
      return true;
    }
    if (!sync() && target.getAttribute("aria-busy") === "true") {
      const observer = new MutationObserver(() => {
        if (sync() || target.getAttribute("aria-busy") !== "true") observer.disconnect();
      });
      observer.observe(target, {childList:true, attributes:true, attributeFilter:["aria-busy"]});
      setTimeout(() => observer.disconnect(), 10000);
    }
  }

  async function start() {
    link.addEventListener("click", handoff);
    try {
      await Promise.all(Object.values(sheets).map(img => img.decode()));
      for (const img of Object.values(sheets)) {
        if (img.naturalWidth !== img.width || img.naturalHeight !== img.height) throw new Error("Invalid sheet");
      }
    } catch {
      // Frame-91 posters are independent of the optional interactive sheets.
      return;
    }
    draw();
    for (const {poster, canvas} of panels) poster.replaceWith(canvas);
    nav.hidden = lens.hidden = false;
    for (const button of controls) button.disabled = false;
    root.dataset.ready = "true";
    prev.onclick = () => select(frames.indexOf(frame) - 1);
    next.onclick = () => select(frames.indexOf(frame) + 1);
    times.forEach((button, index) => { button.onclick = () => select(index); });
    controls.forEach(button => { button.onclick = () => showControl(button); });
    nav.addEventListener("keydown", e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const i = frames.indexOf(frame);
      const jump = {ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:frames.length-1};
      if (!Object.hasOwn(jump, e.key)) return;
      e.preventDefault();
      select(jump[e.key]);
      times[frames.indexOf(frame)].focus({preventScroll:true});
    });
    function toggleDetail() {
      mode = mode === "field" ? "detail" : "field";
      draw();
      revealComparison();
    }
    lens.onclick = toggleDetail;
    for (const button of all(".rp-photo")) {
      button.disabled = false;
      button.onclick = toggleDetail;
    }
    play.onclick = () => {
      if (timer !== null) return stop();
      timer = setInterval(() => {
        frame = frames[(frames.indexOf(frame) + 1) % frames.length];
        draw();
      }, 500);
      playLabel();
    };
    new MutationObserver(language).observe(document.documentElement, {
      attributes:true, attributeFilter:["data-lang"]
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
    window.addEventListener("pagehide", stop);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries => {
        if (!entries[0].isIntersecting) stop();
      }).observe(root);
    }
  }

  start();
})();
