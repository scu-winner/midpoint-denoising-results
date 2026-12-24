/* Matched sequence adapter. Controls, decoding, paint, playback, keyboard and
   language changes all belong to the site's existing enhanceMotion player. */
import {enhanceMotion} from "../motion.js?v=5c37f46eb7322ccc";

const series = "naomi-30hz-3x2000-mean";
const methods = ["raw", "support", "deepsemi", "deepinterp", "fast", "srdtrans", "deepcad", "ours", "gt"];
const lock = "914005880f5307b1d573ce78e41140d8961e5d1f74842b5e322d2f79e6a9d70f";

function requireMatch(test) {
  if (!test) throw new Error("Matched sequence verification failed");
}

async function checked(file, hash) {
  const path = new URL(file, import.meta.url);
  requireMatch(path.origin === location.origin && /^[a-f0-9]{64}$/.test(hash));
  path.searchParams.set("v", hash.slice(0, 16));
  const bytes = hash.match(/../g).map(value => parseInt(value, 16));
  const integrity = "sha256-" + btoa(String.fromCharCode(...bytes));
  const response = await fetch(path, {integrity, mode:"same-origin"});
  requireMatch(response.ok);
  return response;
}

function verify(data) {
  requireMatch(data.profile === series && data.lock === lock && data.source === "3751b0b848bdf10083268095a84b33c86655f5ed4b5a7d8df5b139559a6a493a" &&
    data.first === 30 && data.last === 129 && data.frames === 100 && data.selected === 91 &&
    data.fits === 3 && data.updates === 2000 && data.rate_hz === 30 &&
    data.order.join() === methods.join());
}

async function read(asset, poster, decode) {
  const response = await checked(asset.file, asset.sha256);
  const bytes = await response.blob();
  requireMatch(bytes.size === asset.bytes);
  const url = URL.createObjectURL(bytes);
  try {
    return await decode(url, poster);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function matchedMotion(host) {
  // Two independent sources: native-array reconstruction and the locked direct report.
  const [index, scores] = await Promise.all([
    checked("index.json", "7beb761946e42ab7a562051b7ff9e53c34ce49cbd03df249b56347bf546f031f").then(r => r.json()),
    checked("scores.json", "352df8f023e4d9816a89f7d910d779e21720660480ddaa58e52a58241427bc0d").then(r => r.json())
  ]);
  verify(index);
  verify(scores);
  requireMatch(index.width === 256 && index.height === 256 && index.lut.length === 256 &&
    Object.keys(index.methods).length === methods.length && index.methods.gt.score === null);
  for (const key of methods) {
    const entry = index.methods[key];
    requireMatch(entry.sheets.length === 10 && entry.poster === "sheets/" + key + "-91.webp");
    for (const [i, part] of entry.sheets.entries()) {
      const first = 30 + 10*i;
      requireMatch(part.first === first &&
        part.file === "sheets/" + key + "-" + String(first).padStart(3, "0") + ".webp");
    }
  }
  const scoreFor = key => scores.whole_movie[key]?.psnr;
  await enhanceMotion(host, scoreFor, {index, read});
  requireMatch(host.classList.contains("motion-ready"));
}
