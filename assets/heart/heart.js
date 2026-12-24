(() => {
  "use strict";
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const root = document.documentElement;
  const rec = JSON.parse($("#record").textContent);
  const camera = $("#camera-data");
  const estimates = $("#estimate-data");
  const timeline = $("#timeline");
  const slider = $("#clock");
  const modal = $("#inspect");
  const view = $(".view", modal);
  const main = $("#sequence");
  const t = (en, zh) => root.dataset.lang === "en" ? en : zh;
  const element = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const name = (node, text) => node.setAttribute("aria-label", text);
  const saved = (key, value) => {
    try { localStorage.setItem("midspot-" + key, value); } catch {}
  };
  const frames = rec.odd;
  const sides = ["before", "measured", "after"];
  const midspot = ["noalign_s1", "default_s1"];
  const methods = {
    linear: ["Linear", "线性"], flow: ["Flow", "光流"], flow_blur: ["Flow + blur", "光流加模糊"],
    cubic: ["Cubic", "三次样条"], support_cubic: ["SUPPORT"], deepsemi_cubic: ["DeepSeMi"],
    deepinterp_cubic: ["DeepInterp"], fast_cubic: ["FAST"], srdtrans_cubic: ["SRDTrans"],
    deepcad_cubic: ["DeepCAD-RT"]
  };
  let current = rec.start;
  let fieldRole = "measured", ready = false, timer = null;
  let detail = null;
  const compact = matchMedia("(max-width: 920px)");
  const phone = matchMedia("(max-width: 760px)");

  const frameName = n => t("Frame " + n, "第 " + n + " 帧");
  const frameOf = method => current + (method === "before" ? -1 : method === "after" ? 1 : 0);
  const roiName = box => box === "b" ? t("Fast motion", "快速运动区") : t("Matched landmark", "配对亮点");
  function shortLabel(key) {
    const [en, zh = en] = methods[key];
    return t(en, zh);
  }
  function parts(key) {
    if (key === "before" || key === "after") {
      return [frameName(frameOf(key)), t("Input", "输入") + (key === "before" ? " −5 ms" : " +5 ms")];
    }
    if (key === "measured") return [frameName(current), t("Withheld", "留出实测")];
    if (key === "cubic") return [t("Raw", "原始输入"), t("Cubic spline", "三次样条")];
    if (midspot.includes(key)) {
      return ["MidSpot", key === "default_s1" ? t("Alignment on", "开启对齐") : t("Alignment off", "关闭对齐")];
    }
    if (key.endsWith("_cubic")) return [shortLabel(key), t("Cubic spline", "三次样条")];
    return [t("Raw", "原始输入"), shortLabel(key)];
  }

  function updateLinks() {
    const lang = root.dataset.lang;
    const dark = root.dataset.theme === "dark";
    root.lang = t("en", "zh-CN");
    document.title = "MidSpot · " + t("Zebrafish heart in motion", "斑马鱼心脏运动");
    $("#home").setAttribute("href", "index.html?lang=" + lang + "#exposures");
    name($("#home"), t("Back to MidSpot", "返回 MidSpot"));
    name($(".pdf"), t("Supporting figure for cardiac motion, PDF", "心脏运动补充图 PDF"));
    name($("#lang"), t("切换到中文", "Switch to English"));
    name($("#theme"), t("Dark theme", "深色模式"));
    $("#theme").setAttribute("aria-pressed", String(dark));
    $('meta[name="theme-color"]').content = dark ? "#0e2025" : "#ffffff";
    $("#previous-study").setAttribute("href", "heart-200/?lang=" + lang + "&frame=59" + (dark ? "&theme=dark" : ""));
    name($("#close"), t("Close", "关闭"));
    name($("#prev"), t("Previous withheld frame", "上一张留出帧"));
    name($("#next"), t("Next withheld frame", "下一张留出帧"));
    name($("#reset"), t("Return to frame 105", "回到第 105 帧"));
    name(slider, t("Withheld frame, 95 to 115", "选择留出帧，95 至 115"));
    $$("[data-label]").forEach(el => { el.textContent = shortLabel(el.dataset.label); });
    $$(".expand").forEach(el => {
      const key = el.dataset.open;
      name(el, key === "field" ? t("View all three camera frames", "查看三张相机曝光") :
        t("Compare", "放大对比") + " " + key + " · " + roiName(key));
    });
    if (root.dataset.failed) error();
    else if (!ready) $("#notice").textContent = t("Loading exposures…", "正在载入曝光序列…");
    updatePlay();
  }
  function changePreference(key, value) {
    root.dataset[key] = value;
    saved(key, value);
    const url = new URL(location.href);
    if (url.searchParams.has(key)) {
      url.searchParams.set(key, value);
      try { history.replaceState(null, "", url); } catch { /* A local file may disallow this. */ }
    }
    updateLinks();
    render();
  }
  $("#lang").onclick = () => changePreference("lang", t("zh", "en"));
  $("#theme").onclick = () => changePreference("theme", root.dataset.theme === "light" ? "dark" : "light");

  // Geometry comes from the two fixed windows in Fig. 4 supporting panels b and c.
  // All marks are separate vector layers. They never enter the image buffers.
  function vector(tag, attrs) {
    const obj = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, val] of Object.entries(attrs)) obj.setAttribute(key, val);
    return obj;
  }
  function guides() {
    const layer = vector("svg", {viewBox: "0 0 512 512", class: "guides", "aria-hidden": true});
    for (const [region, [y, x, height, width]] of Object.entries(rec.boxes)) {
      const letter = vector("text", {x, y: y - 8});
      letter.textContent = region;
      layer.append(vector("rect", {x, y, width, height}), letter);
    }
    const ticks = vector("g", {class: "marks"});
    for (const [i, role] of ["before", "after"].entries()) {
      // Pixel centres in the source have integer coordinates. SVG origin is the pixel corner.
      const y = rec.marks[2 * i] + .5;
      const x = rec.marks[2 * i + 1] + .5;
      for (const [a, b] of [[-27, -15], [15, 27]]) {
        ticks.append(vector("line", {x1: x + a, y1: y, x2: x + b, y2: y, class: role}));
      }
    }
    layer.append(ticks);
    return layer;
  }
  function image(area, method, showBar = false) {
    const box = element("span", "pixels");
    const canvas = element("canvas");
    canvas.width = canvas.height = area === "field" ? 512 : 96;
    canvas.dataset.region = area;
    canvas.dataset.method = method;
    canvas.setAttribute("role", "img");
    box.append(canvas);
    if (area === "field") box.append(guides());
    if (showBar) {
      const n = area === "field" ? 80 : 20;
      const bar = element("span", "scale" + (area === "c" ? " right" : ""));
      bar.setAttribute("aria-hidden", "true");
      bar.style.width = (100 * n / canvas.width) + "%";
      bar.append(element("span", "", n + " px"));
      box.append(bar);
    }
    return box;
  }
  function draw(canvas) {
    const {region, method} = canvas.dataset;
    const frame = frameOf(method);
    const i = frames.indexOf(current);
    const field = region === "field";
    const size = canvas.width;
    let source, x, y;
    if (sides.includes(method)) {
      source = camera;
      const slot = frame - rec.even[0];
      const [dy, dx] = field ? [0, 0] : rec.boxes[region];
      x = (slot % 4) * 512 + dx;
      y = Math.floor(slot / 4) * 512 + dy;
    } else {
      source = estimates;
      x = rec.methods.indexOf(method) * 96;
      y = (i * 2 + (region === "b" ? 0 : 1)) * 96;
    }
    const ctx = canvas.getContext("2d", {alpha: false});
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, x, y, size, size, 0, 0, size, size);
    canvas.dataset.frame = frame;
    const panel = canvas.parentElement;
    panel.dataset.role = method;
    panel.classList.toggle("landmark", field && current === rec.start);
    const desc = (field ? t("Camera field", "相机视野") : region + " · " + roiName(region)) +
      " · " + parts(method).join(" · ") + (sides.includes(method) ? "" : " · " + frameName(frame));
    name(canvas, desc);
    const button = canvas.closest("button");
    if (button) name(button, desc + " · " + t("Enlarge", "放大"));
  }

  function tile(area, method, caption) {
    const button = element("button", caption ? "tile" : "control");
    button.type = "button";
    button.dataset.open = area;
    button.dataset.key = method;
    button.setAttribute("aria-haspopup", "dialog");
    button.append(image(area, method, caption && method === "before"));
    if (caption) {
      const label = element("span", "caption");
      label.append(element("strong"), element("span"));
      button.append(label);
    }
    return button;
  }

  function matrix(host, keys) {
    const grid = element("div", "matrix");
    grid.style.setProperty("--n", keys.length);
    grid.append(element("span"));
    for (const key of keys) {
      const label = element("span", "method");
      label.dataset.label = key;
      grid.append(label);
    }
    for (const region of ["b", "c"]) {
      grid.append(element("b", "letter", region));
      for (const key of keys) grid.append(tile(region, key, false));
    }
    host.append(grid);
  }

  // Retain the visual reading order for keyboard users when the field moves
  // under the two comparisons on narrow displays.
  function orderWindows() {
    const field = $("#field"), group = $(".main-view");
    if (phone.matches) group.append(field);
    else group.prepend(field);
  }

  function setup() {
    orderWindows();
    phone.addEventListener("change", orderWindows);
    $("#overview").append(image("field", fieldRole, true));
    for (const strip of $$(".strip")) {
      for (const key of [...sides, "cubic", ...midspot]) strip.append(tile(strip.dataset.region, key, true));
    }
    matrix($("#raw"), rec.methods.slice(0, 4));
    matrix($("#six"), rec.methods.slice(4, 7));
    matrix($("#six"), rec.methods.slice(7, 10));
    for (const n of frames) {
      const tick = element("span", "", n);
      tick.dataset.frame = n;
      $(".ticks").append(tick);
    }
    compact.addEventListener("change", render);
    for (const button of $$("[data-camera]")) {
      button.append(image("field", button.dataset.camera), element("span", "field-label"));
      button.onclick = () => {
        if (compact.matches) return openDetail("field");
        fieldRole = button.dataset.camera;
        $("#overview canvas").dataset.method = fieldRole;
        render();
      };
    }
  }

  function updateTime() {
    const i = frames.indexOf(current);
    const delta = (current - rec.start) * 5;
    const text = (delta < 0 ? "−" : delta > 0 ? "+" : "") + Math.abs(delta) + " ms";
    $("#frame").textContent = frameName(current);
    $("#elapsed").textContent = t(text + " from frame 105", "相对第 105 帧 " + text);
    slider.value = String(current);
    slider.setAttribute("aria-valuetext", frameName(current) + ", " + $("#elapsed").textContent);
    $("#prev").disabled = i === 0;
    $("#next").disabled = i === frames.length - 1;
    for (const tick of $$(".ticks span")) tick.classList.toggle("now", +tick.dataset.frame === current);
    $("#control-heading").textContent = t("Controls · Frame " + current, "对照方法 · 第 " + current + " 帧");
  }

  function render() {
    if (!ready) return;
    updateTime();
    for (const button of $$("[data-camera]")) {
      const key = button.dataset.camera;
      if (compact.matches) {
        button.removeAttribute("aria-pressed");
        button.setAttribute("aria-haspopup", "dialog");
      } else {
        button.removeAttribute("aria-haspopup");
        button.removeAttribute("aria-label");
        button.setAttribute("aria-pressed", String(fieldRole === key));
      }
      const label = key === "measured" ? t("Withheld", "留出") : t("Input", "输入");
      $(".field-label", button).textContent = label + " " + frameOf(key);
    }
    for (const button of $$(".tile")) {
      const [label, role] = parts(button.dataset.key);
      $(".caption strong", button).textContent = label;
      $(".caption span", button).textContent = role;
    }
    if (detail) updateDetail();
    // Every displayed crop and full field is painted from the same two decoded
    // sheets in one task. No per-frame I/O, interpolation or asynchronous swaps.
    for (const canvas of $$("canvas[data-region]")) {
      if (canvas.dataset.region === "field" && canvas.closest("#field") &&
          Boolean(canvas.closest("[data-camera]")) !== compact.matches) continue;
      draw(canvas);
    }
    main.dataset.frame = current;
  }

  function updatePlay() {
    const playing = timer !== null;
    $("#play").setAttribute("aria-pressed", String(playing));
    $("#frame").setAttribute("aria-live", playing ? "off" : "polite");
    name($("#play"), playing ? t("Pause", "暂停") : t("Play in slow motion", "慢放"));
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    updatePlay();
  }
  function change(n) {
    if (!ready || !frames.includes(n)) return;
    current = n;
    render();
  }
  function manual(n) { stop(); change(n); }
  $("#prev").onclick = () => manual(current - 2);
  $("#next").onclick = () => manual(current + 2);
  $("#reset").onclick = () => manual(rec.start);
  slider.addEventListener("input", () => manual(slider.valueAsNumber));
  slider.addEventListener("pointerdown", stop);
  $("#play").onclick = () => {
    if (timer !== null) return stop();
    const last = frames[frames.length - 1];
    if (current === last) change(frames[0]);
    timer = setInterval(() => {
      change(current + 2);
      if (current === last) stop();
    }, 360);
    updatePlay();
  };
  document.addEventListener("keydown", event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.target === slider ||
        event.target.closest("select,summary") || !ready) return;
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    manual(current + (event.key === "ArrowLeft" ? -2 : 2));
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  addEventListener("pagehide", stop);

  // A single range input moves into the dialog. Its value, shortcuts and frame
  // selection remain shared with the background overview and all controls.
  function openDetail(area, key) {
    if (!ready) return;
    stop();
    detail = area;
    const full = area === "field";
    const selected = key && key !== "measured" ? key : "default_s1";
    view.replaceChildren();
    view.classList.toggle("full", full);
    for (const method of (full ? sides : ["measured", selected])) {
      const figure = element("figure");
      const header = element("figcaption");
      if (!full && method !== "measured") {
        const select = element("select");
        name(select, t("Compare with", "选择对照方法"));
        for (const option of ["before", "after", ...rec.methods]) select.add(new Option("", option));
        select.value = method;
        select.onchange = () => {
          $("canvas", figure).dataset.method = select.value;
          render();
        };
        header.append(select);
      } else {
        header.dataset.cameraLabel = method;
      }
      figure.append(header, image(area, method, full ? method === "before" : true));
      view.append(figure);
    }
    main.style.paddingTop = timeline.offsetHeight + "px";
    $(".modal").insertBefore(timeline, view);
    render();
    modal.showModal();
    $("#close").focus({preventScroll: true});
    view.scrollTop = 0;
  }
  function updateDetail() {
    $("#detail-name").textContent = detail === "field" ? t("Camera exposures", "相机实测曝光") :
      detail + " · " + roiName(detail);
    for (const caption of $$("[data-camera-label]", view)) {
      const method = caption.dataset.cameraLabel;
      caption.replaceChildren(...parts(method).map(value => element("span", "", value)));
      caption.dataset.role = method;
    }
    for (const option of $$("option", view)) option.textContent = parts(option.value).join(" · ");
    const select = $("select", view);
    if (select) select.dataset.role = select.value;
  }
  main.addEventListener("click", event => {
    const tile = event.target.closest("[data-open]");
    if (tile) openDetail(tile.dataset.open, tile.dataset.key);
  });
  $("#close").onclick = () => modal.close();
  modal.addEventListener("click", event => { if (event.target === modal) modal.close(); });
  modal.addEventListener("close", () => {
    stop();
    main.prepend(timeline);
    main.style.removeProperty("padding-top");
    detail = null;
    view.replaceChildren();
  });

  function error() {
    ready = false;
    root.dataset.failed = "true";
    $("#notice").hidden = false;
    $("#notice").setAttribute("role", "alert");
    $("#notice").textContent = t("Image sheets unavailable. Keep assets/heart/ beside heart.html and reopen the page.",
      "无法载入图像。请将 assets/heart/ 与 heart.html 放在同一目录后重新打开页面。");
  }
  async function init() {
    setup();
    updateLinks();
    $("#notice").hidden = false;
    try {
      await Promise.all([camera.decode(), estimates.decode()]);
      if (camera.naturalWidth !== 2048 || camera.naturalHeight !== 3072 ||
          estimates.naturalWidth !== 1152 || estimates.naturalHeight !== 2112) throw new Error("Incorrect sheet");
      ready = true;
      render();
      $("#notice").hidden = true;
      root.dataset.ready = "true";
    } catch (err) {
      error();
      console.error(err);
    }
  }
  init();
})();
