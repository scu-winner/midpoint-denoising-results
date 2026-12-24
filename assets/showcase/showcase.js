(() => {
  "use strict";
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const root = document.documentElement;
  const t = (en, zh) => root.dataset.lang === "en" ? en : zh;
  const visibleText = el => el.innerText.trim();
  const remember = (key, value) => {
    try { localStorage.setItem("midspot-" + key, value); } catch { /* Session only. */ }
  };

  // The same preferences and query format are used by the original site.
  const evaluationLinks = $$('a[href^="evaluation.html"]').map(a => [a, a.getAttribute("href")]);
  const viewers = $$("[data-viewer]").map(a => [a, a.getAttribute("href")]);
  function viewerLinks() {
    for (const [link, href] of viewers) {
      const [path, query] = href.split("?");
      const params = new URLSearchParams(query);
      params.set("lang", root.dataset.lang);
      if (link.hasAttribute("data-theme-link") && root.dataset.theme === "dark") params.set("theme", "dark");
      link.setAttribute("href", path + "?" + params);
    }
  }
  function applyLanguage() {
    const lang = root.dataset.lang;
    root.lang = t("en", "zh-CN");
    document.title = "MidSpot · " + t("Fluorescence microscopy denoising", "荧光显微图像去噪");
    $("#lang").title = t("切换到中文", "Switch to English");
    for (const group of $$("[data-group]")) {
      const name = visibleText($(".plate-title", group));
      group.setAttribute("aria-label", name);
      $("[data-compare]", group).setAttribute("aria-label", t("Compare and zoom", "放大对比") + " · " + name);
      for (const tile of $$(".tile", group)) {
        const method = visibleText($(".label", tile));
        tile.setAttribute("aria-label", method + " · " + name);
        $("img", tile).alt = name + " · " + method;
      }
    }
    for (const figure of $$(".figures figure")) {
      const name = visibleText($(".figure-name", figure)).replace(/\n/g, " · ");
      $(".figure-open", figure).setAttribute("aria-label", name);
      $("img", figure).alt = name;
      for (const a of $$("figcaption a", figure)) {
        a.setAttribute("aria-label", t("Download", "下载") + " " + name + " · " + a.textContent);
      }
    }
    viewerLinks();
    const hasQuery = new URLSearchParams(location.search).has("lang");
    for (const [link, path] of evaluationLinks) {
      link.setAttribute("href", hasQuery ? path.replace("evaluation.html", "evaluation.html?lang=" + lang) : path);
    }
  }
  function applyTheme() {
    const dark = root.dataset.theme === "dark";
    $("#theme").setAttribute("aria-pressed", String(dark));
    viewerLinks();
    $('meta[name="theme-color"]').content = dark ? "#0e2025" : "#ffffff";
  }
  $("#lang").onclick = () => {
    const lang = t("zh", "en");
    root.dataset.lang = lang;
    remember("lang", lang);
    const url = new URL(location.href);
    if (url.searchParams.has("lang")) {
      url.searchParams.set("lang", lang);
      history.replaceState(null, "", url);
    }
    applyLanguage();
    markChapter();
  };
  $("#theme").onclick = () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    remember("theme", root.dataset.theme);
    applyTheme();
  };
  applyLanguage();
  applyTheme();

  const menu = $("#menu"), chapters = $("#chapters");
  const locations = $$('#chapters a[href^="#"]').map(link => [link, $(link.hash)]);
  function showMenu(open) {
    chapters.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
  }
  menu.onclick = () => {
    const open = !chapters.classList.contains("open");
    showMenu(open);
    if (open) $("a", chapters).focus({preventScroll: true});
  };
  matchMedia("(max-width: 935px)").addEventListener("change", () => showMenu(false));
  document.addEventListener("click", e => {
    if (!menu.contains(e.target)) showMenu(false);
  });
  document.addEventListener("focusin", e => {
    if (!e.target.closest(".mast")) showMenu(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && chapters.classList.contains("open")) {
      showMenu(false);
      menu.focus();
    }
  });
  let current;
  function markChapter() {
    const atBottom = scrollY + innerHeight >= root.scrollHeight - 2;
    const selected = locations.find(([link, section]) =>
      link.hash === location.hash && section.getBoundingClientRect().top >= 0);
    const next = atBottom ? selected || locations[locations.length - 1] :
      locations.filter(([, section]) => section.getBoundingClientRect().top < innerHeight * .32).pop();
    if (!next || current === next[0]) return;
    current?.removeAttribute("aria-current");
    current = next[0];
    current.setAttribute("aria-current", "location");
  }
  addEventListener("scroll", markChapter, {passive: true});
  addEventListener("resize", markChapter);
  addEventListener("hashchange", markChapter);
  markChapter();

  // Use the original module and the evaluation table independently. enhanceMotion
  // verifies each displayed method against its own frame index before attaching.
  async function startMotion() {
    const host = $("#hero-cmp"), loading = $(".loading", host), note = $(".unavailable", host);
    const revision = "?v=20261223vd83023bdb2";
    loading.hidden = false;
    note.hidden = true;
    host.setAttribute("aria-busy", "true");
    try {
      if (host.dataset.motion100) {
        const {matchedMotion} = await import("../motion100/matched.js?v=" + host.dataset.motion100);
        await matchedMotion(host);
        return;
      }
      const [module, response] = await Promise.all([
        import("../motion.js" + revision),
        fetch("all_ds/manifest.json" + revision)
      ]);
      if (!response.ok) throw new Error("Missing evaluation manifest");
      const card = (await response.json()).find(item => item.id === "motion_v16");
      const scoreFor = key => card.rows.find(row => row[0] === key)?.[2][card.cmp];
      await module.enhanceMotion(host, scoreFor);
      if (!host.classList.contains("motion-ready")) throw new Error("Missing synchronized player");
      const range = host.querySelector(".ms-clock");
      if (range) {
        range.value = "91";
        range.dispatchEvent(new Event("input", {bubbles:true}));
      }
    } catch {
      loading.hidden = true;
      note.hidden = false;
    } finally {
      host.setAttribute("aria-busy", "false");
    }
  }
  $("#retry").onclick = startMotion;
  const motionHost = $("#hero-cmp");
  if (motionHost.dataset.motion100 && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      startMotion();
    }, {rootMargin: "180px 0px"});
    observer.observe(motionHost);
  } else startMotion();

  // Both sides use the same normalized center and magnification. Changing
  // the method preserves this view. The original pixels stay in <img> elements.
  const viewer = $("#viewer"), body = $(".view-body", viewer), title = $("#view-title");
  if (!viewer.showModal) return;
  const buttons = Object.fromEntries($$("[data-do]", viewer).map(b => [b.dataset.do, b]));
  const figures = $$(".figure-open");
  const methodOrder = ["raw", "support", "deepsemi", "deepinterp", "fast", "srdtrans", "deepcad", "ours", "gt"];
  const pointers = new Map();
  let images = [], scale = 1, x = 0, y = 0, page = 0;
  const clamp = (a, n, b) => Math.max(a, Math.min(n, b));

  function render() {
    if (!viewer.open) return;
    for (const image of images) {
      const surface = image.parentNode;
      const w = surface.clientWidth, h = surface.clientHeight;
      const ratio = image.naturalWidth / image.naturalHeight;
      if (!w || !h || !ratio) continue;
      const width = scale * Math.min(w, h * ratio), height = width / ratio;
      const limitX = Math.max(0, (width - w) / 2), limitY = Math.max(0, (height - h) / 2);
      x = clamp(-limitX, x, limitX);
      y = clamp(-limitY, y, limitY);
      image.style.width = width + "px";
      image.style.height = height + "px";
      image.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
      surface.toggleAttribute("data-zoomed", scale > 1);
    }
    $("#scale").textContent = Number(scale.toFixed(2)) + "×";
    buttons.out.disabled = scale <= 1;
    buttons.in.disabled = scale >= 12;
  }

  function fit() {
    scale = 1;
    x = y = 0;
    render();
  }
  function zoom(factor, cx = 0, cy = 0) {
    const next = clamp(1, scale * factor, 12);
    x = cx + (x - cx) * next / scale;
    y = cy + (y - cy) * next / scale;
    scale = next;
    render();
  }
  function around(surface, pointer, factor) {
    const rect = surface.getBoundingClientRect();
    zoom(factor, pointer.clientX - rect.left - rect.width / 2, pointer.clientY - rect.top - rect.height / 2);
  }

  function createSurface() {
    const surface = document.createElement("div");
    surface.className = "surface";
    const image = new Image();
    image.draggable = false;
    const status = document.createElement("span");
    status.className = "status";
    status.setAttribute("role", "status");
    image.onload = () => {
      status.hidden = true;
      image.hidden = false;
      render();
    };
    image.onerror = () => {
      status.textContent = t("Image unavailable", "无法载入图像");
    };
    images.push(image);
    surface.append(image, status);
    surface.addEventListener("wheel", e => {
      e.preventDefault();
      around(surface, e, Math.exp(-e.deltaY * .0025));
    }, {passive: false});
    surface.ondblclick = e => scale > 1 ? fit() : around(surface, e, 2.5);
    surface.onpointerdown = e => {
      if (e.button !== 0) return;
      surface.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, e);
    };
    surface.onpointermove = e => {
      const old = pointers.get(e.pointerId);
      if (!old) return;
      const second = [...pointers.values()].find(p => p.pointerId !== e.pointerId && p.target === surface);
      if (second) {
        const distance = p => Math.hypot(p.clientX - second.clientX, p.clientY - second.clientY);
        if (distance(old) > 5) around(surface, {
          clientX: (e.clientX + second.clientX) / 2, clientY: (e.clientY + second.clientY) / 2
        }, distance(e) / distance(old));
      } else {
        x += e.clientX - old.clientX;
        y += e.clientY - old.clientY;
        render();
      }
      pointers.set(e.pointerId, e);
    };
    surface.onlostpointercapture = surface.onpointerup = surface.onpointercancel = e => pointers.delete(e.pointerId);
    return surface;
  }

  function showImage(image, source, label) {
    // A newly selected label must never accompany the old image while decoding.
    const status = image.nextElementSibling;
    status.hidden = false;
    status.textContent = t("Loading…", "正在载入…");
    image.hidden = true;
    image.alt = label;
    image.src = source;
  }

  function open(paper) {
    const running = $('.ms-play[aria-pressed="true"]');
    running?.click();
    viewer.classList.toggle("paper-mode", paper);
    pointers.clear();
    images = [];
    body.replaceChildren();
    if (!viewer.open) viewer.showModal();
    fit();
  }
  function compare(group, selected) {
    const tiles = new Map($$(".tile", group).map(link => [link.dataset.method, link]));
    const left = selected === "ours" ? "raw" : selected;
    const sides = left === "gt" ? ["ours", "gt"] : [left, "ours"];
    title.textContent = visibleText($(".plate-title", group));
    open(false);
    for (const [index, key] of sides.entries()) {
      const pane = document.createElement("div");
      pane.className = "pane";
      const select = document.createElement("select");
      select.setAttribute("aria-label", index === 0 ? t("First image", "第一幅图") : t("Second image", "第二幅图"));
      for (const name of methodOrder) {
        if (tiles.has(name)) select.add(new Option(visibleText($(".label", tiles.get(name))), name));
      }
      select.value = key;
      const surface = createSurface(), image = surface.firstChild;
      select.onchange = () => {
        pane.dataset.method = select.value;
        showImage(image, tiles.get(select.value).getAttribute("href"),
          title.textContent + " · " + select.selectedOptions[0].text);
      };
      pane.append(select, surface);
      body.append(pane);
      select.onchange();
    }
    render();
  }
  function showFigure(i) {
    page = (i + figures.length) % figures.length;
    const link = figures[page];
    title.textContent = visibleText($(".figure-name", link)).replace(/\n/g, " · ");
    open(true);
    const surface = createSurface(), image = surface.firstChild;
    showImage(image, link.getAttribute("href"), title.textContent);
    body.append(surface);
    $(".downloads").replaceChildren(...$$("figcaption a", link.parentElement).map(a => a.cloneNode(true)));
    render();
  }
  function intercept(link, action) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      action();
    });
  }
  for (const group of $$("[data-group]")) {
    for (const link of $$(".tile, [data-compare]", group)) {
      intercept(link, () => compare(group, link.dataset.method || "raw"));
    }
  }
  figures.forEach((link, i) => intercept(link, () => showFigure(i)));
  buttons.in.onclick = () => zoom(1.5);
  buttons.out.onclick = () => zoom(1 / 1.5);
  buttons.fit.onclick = fit;
  buttons.close.onclick = () => viewer.close();
  buttons.prev.onclick = () => showFigure(page - 1);
  buttons.next.onclick = () => showFigure(page + 1);
  viewer.onclick = e => { if (e.target === viewer) viewer.close(); };
  viewer.onclose = () => {
    pointers.clear();
    images = [];
    body.replaceChildren();
  };
  viewer.onkeydown = e => {
    if (e.metaKey || e.altKey || e.ctrlKey || e.target.tagName === "SELECT") return;
    const direction = {ArrowRight: [-40, 0], ArrowLeft: [40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40]}[e.key];
    if (e.key === "+" || e.key === "=") zoom(1.5);
    else if (e.key === "-") zoom(1 / 1.5);
    else if (e.key === "0") fit();
    else if (direction && scale > 1) {
      x += direction[0];
      y += direction[1];
      render();
    } else if (direction?.[0] && viewer.classList.contains("paper-mode")) {
      showFigure(page - Math.sign(direction[0]));
    } else return;
    e.preventDefault();
  };
  new ResizeObserver(render).observe(body);
})();
