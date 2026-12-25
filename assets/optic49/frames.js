(() => {
  "use strict";
  const article = document.getElementById("optic-tectum");
  if (!article || !HTMLImageElement.prototype.decode || article.hasAttribute("data-ot-ready")) return;
  const picker = article.querySelector(".ot49-frames");
  const choices = Array.from(picker.querySelectorAll('input[type="radio"]'));
  const tiles = Array.from(article.querySelectorAll("a.tile"));
  const changing = tiles.filter(tile => tile.dataset.method !== "gt");
  const compare = article.querySelector("[data-compare]");
  const warning = article.querySelector(".ot49-error");
  let revision = 0;
  let queuedClick = null;

  // The existing comparison dialog takes its title and method URLs from this article.
  function labelFrame(frame) {
    article.querySelectorAll("[data-ot-number]").forEach(el => { el.textContent = frame; });
    const name = article.querySelector(".plate-title").innerText.trim();
    article.setAttribute("aria-label", name);
    const action = article.matches(":lang(en)") ? "Compare and zoom" : "放大对比";
    compare.setAttribute("aria-label", action + " · " + name);
    tiles.forEach(tile => {
      const label = tile.querySelector(".label").innerText.trim();
      tile.setAttribute("aria-label", label + " · " + name);
      tile.querySelector("img").alt = name + " · " + label;
    });
  }

  async function choose(frame) {
    const token = ++revision;
    queuedClick = null;
    warning.hidden = true;
    if (frame === article.dataset.frame) {
      article.removeAttribute("aria-busy");
      return;
    }
    article.setAttribute("aria-busy", "true");
    try {
      // Keep the last complete set on screen until all eight new images are ready.
      const next = await Promise.all(changing.map(async tile => {
        const image = new Image(256, 256);
        image.decoding = "async";
        image.src = "assets/optic49/" + frame + "/" + tile.dataset.method + ".png";
        await image.decode();
        if (image.naturalWidth !== 256 || image.naturalHeight !== 256) throw new Error("Incomplete field");
        return image;
      }));
      if (token !== revision) return;
      changing.forEach((tile, index) => {
        tile.setAttribute("href", next[index].getAttribute("src"));
        tile.querySelector("img").replaceWith(next[index]);
      });
      compare.setAttribute("href", article.querySelector('[data-method="ours"]').getAttribute("href"));
      article.dataset.frame = frame;
      labelFrame(frame);
    } catch {
      if (token !== revision) return;
      choices.find(input => input.value === article.dataset.frame).checked = true;
      warning.hidden = false;
      queuedClick = null;
    }
    article.removeAttribute("aria-busy");
    const link = queuedClick;
    queuedClick = null;
    if (link) link.click();
  }

  picker.addEventListener("change", event => {
    if (choices.includes(event.target)) choose(event.target.value);
  });
  article.addEventListener("click", event => {
    if (!article.hasAttribute("aria-busy") || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a.tile, [data-compare]");
    if (!link) return;
    event.stopPropagation();
    event.preventDefault();
    queuedClick = link;
  }, true);
  choices.find(input => input.value === article.dataset.frame).checked = true;
  article.setAttribute("data-ot-ready", "");
  picker.hidden = false;
  labelFrame(article.dataset.frame);
})();
