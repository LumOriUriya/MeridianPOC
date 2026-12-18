// MERIDIAN scroll film: a pinned canvas scrubbed by scroll, one rAF loop, a 4K still at each of the six holds.
// Timeline (per section): hold 1, clip 1, hold 2, clip 2 ... clip 5, hold 6. Each hold is 40vh; the clips share the rest.
(function () {
  const F = window.FILM, I = window.I18N, html = document.documentElement;
  const root = document.getElementById("film"), stage = document.getElementById("stage");
  const cv = document.getElementById("frames"), ctx = cv.getContext("2d", { alpha: false });
  const stills = [...root.querySelectorAll(".still")], texts = [...root.querySelectorAll(".stxt")], cards = [...root.querySelectorAll(".gcard")];
  const N = F.frames, C = F.clips, dir = I.rtl ? -1 : 1;
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  let kind = portrait.matches ? "m" : "d";
  const store = { d: [], m: [] }; // store[kind][clip][frame] = HTMLImageElement once decoded
  for (const k of ["d", "m"]) for (let c = 1; c <= C; c++) store[k][c] = new Array(N + 1);
  const pad = (n) => String(n).padStart(3, "0");
  const url = (k, c, f) => `film/${k}/c${c}_${pad(f)}.webp`;
  const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

  // ---------- loading: clip 1 first (with the 0-100 loader), then the rest in idle time ----------
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  let queue = [], active = 0, gen = 0, c1Done = 0, p2kind = "";
  function load(k, c, f, tries = 0) {
    return new Promise((res) => {
      const im = new Image(); im.decoding = "async"; im.src = url(k, c, f) + (tries ? "?r=" + tries : "");
      const ok = () => { store[k][c][f] = im; res(true); };
      const fail = () => (tries < 3 ? setTimeout(() => load(k, c, f, tries + 1).then(res), 400 * (tries + 1)) : res(false)); // a CDN hiccup (503) is retried
      im.decode ? im.decode().then(ok, () => (im.complete && im.naturalWidth ? ok() : fail())) : (im.onload = ok, im.onerror = fail);
    });
  }
  function pump() {
    const g = gen;
    while (active < 6 && queue.length) {
      // nearest clip to the visitor first
      let best = 0, bd = 1e9;
      for (let i = 0; i < queue.length; i++) { const q = queue[i], d = Math.abs(q.c - (cur.clip + 1)) * 1000 + q.p; if (d < bd) { bd = d; best = i; } }
      const q = queue.splice(best, 1)[0];
      if (store[q.k][q.c][q.f]) continue;
      active++;
      load(q.k, q.c, q.f).then(() => {
        active--; if (g !== gen) return;
        if (q.first && q.k === kind) { c1Done++; progress(); }
        dirty = true; pump();
      });
    }
  }
  // the loader counts every other frame of clip 1 (enough to scrub smoothly); the in-between frames follow at once
  const FIRST = Math.ceil(N / 2);
  function progress() {
    const p = Math.min(100, Math.round((c1Done / FIRST) * 100));
    ldN.textContent = pad(p); ldBar.style.width = p + "%";
    if (p >= 100 && p2kind !== kind) {
      p2kind = kind; loader.classList.add("done");
      (window.requestIdleCallback || ((fn) => setTimeout(fn, 200)))(() => phase2(), { timeout: 1200 });
    }
  }
  function phase1() {
    gen++; queue = []; c1Done = 0;
    for (let f = 1; f <= N; f++) {
      const first = f % 2 === 1;
      if (store[kind][1][f]) { if (first) c1Done++; } else queue.push({ k: kind, c: 1, f, p: first ? f : 200 + f, first });
    }
    progress(); pump();
  }
  function phase2() {
    loadStills();
    const k = kind;
    // every 6th frame of each clip first (so a fast scroll never lands on an empty clip), then the rest
    for (let c = 2; c <= C; c++) for (let f = 1; f <= N; f++) if (!store[k][c][f]) queue.push({ k, c, f, p: (f % 6 === 1 || f === N) ? f : 1000 + f });
    pump();
  }

  // ---------- 4K stills (s1 is in the HTML for LCP; s2-s6 are set after clip 1) ----------
  let stillsSet = false;
  function loadStills() {
    stillsSet = true;
    stills.forEach((p, i) => {
      if (i === 0) return;
      const n = i + 1, im = p.querySelector("img");
      im.srcset = kind === "m" ? `img/s${n}-m720.webp 720w, img/s${n}-m1215.webp 1215w` : `img/s${n}-1920.webp 1920w, img/s${n}-3840.webp 3840w`;
      im.src = kind === "m" ? `img/s${n}-m1215.webp` : `img/s${n}-1920.webp`;
    });
    placeStills();
  }

  // ---------- camera (desktop): zoom + shift away from the stage text ----------
  function cam(c, f) {
    if (kind === "m") return [1, 0, 0];
    const k = F.cam[c];
    for (let i = 0; i < k.length - 1; i++) {
      const a = k[i], b = k[i + 1];
      if (f >= a[0] && f <= b[0]) { const t = ss((f - a[0]) / Math.max(1, b[0] - a[0])); return [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * t); }
    }
    return k[k.length - 1].slice(1);
  }
  function rect(c, f) {
    const W = vw, H = vh, ar = kind === "m" ? 9 / 16 : 16 / 9;
    const [z, ox, oy] = cam(c, f);
    let w = Math.max(W, H * ar), h = w / ar; w *= z; h *= z;
    return { x: (W - w) / 2 + ox * W * dir, y: (H - h) / 2 + oy * H, w, h };
  }
  // hold k (1..6) shows the frame where clip k-1 ends (hold 1: where clip 1 starts)
  const holdFrame = (k) => (k === 1 ? [1, 1] : [k - 1, N]);
  function placeStills() {
    stills.forEach((p, i) => {
      const [c, f] = holdFrame(i + 1), r = rect(c, f);
      Object.assign(p.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px", right: "auto", bottom: "auto" });
      const im = p.querySelector("img");
      if (i > 0 || kind === "d") im.sizes = Math.round(r.w) + "px";
    });
  }

  // ---------- drawing ----------
  let vw = 0, vh = 0, dpr = 1, dirty = true, lastKey = "";
  function size() {
    vw = stage.clientWidth; vh = stage.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, kind === "m" ? 3 : 2);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    lastKey = ""; dirty = true; placeStills(); layout();
  }
  function nearest(c, f) {
    const a = store[kind][c];
    for (let d = 0; d < N; d++) { if (f - d >= 1 && a[f - d]) return [a[f - d], f - d]; if (f + d <= N && a[f + d]) return [a[f + d], f + d]; }
    return null;
  }
  function draw(c, f) {
    let hit = nearest(c, f);
    if (!hit) { // nothing of this clip yet: the neighbour clip's touching frame
      const alt = f < N / 2 && c > 1 ? nearest(c - 1, N) : c < C ? nearest(c + 1, 1) : null;
      if (!alt) return; hit = alt;
    }
    const [im, ff] = hit, key = kind + c + "_" + ff + "_" + vw + "x" + vh;
    if (key === lastKey) return;
    lastKey = key;
    const r = rect(c, ff), s = dpr, X = r.x * s, Y = r.y * s, Wd = r.w * s, Hd = r.h * s, CW = cv.width, CH = cv.height;
    const iw = im.naturalWidth, ih = im.naturalHeight;
    // where the shifted / zoomed frame leaves the stage uncovered, extend its own edge pixels (seamless on sky and cobalt)
    if (X > 0) ctx.drawImage(im, 0, 0, 1, ih, 0, Y, X + 1, Hd);
    if (X + Wd < CW) ctx.drawImage(im, iw - 1, 0, 1, ih, X + Wd - 1, Y, CW - X - Wd + 1, Hd);
    if (Y > 0) ctx.drawImage(im, 0, 0, iw, 1, X, 0, Wd, Y + 1);
    if (Y + Hd < CH) ctx.drawImage(im, 0, ih - 1, iw, 1, X, Y + Hd - 1, Wd, CH - Y - Hd + 1);
    if (X > 0 && Y > 0) ctx.drawImage(im, 0, 0, 1, 1, 0, 0, X + 1, Y + 1);
    if (X + Wd < CW && Y > 0) ctx.drawImage(im, iw - 1, 0, 1, 1, X + Wd - 1, 0, CW - X - Wd + 1, Y + 1);
    if (X > 0 && Y + Hd < CH) ctx.drawImage(im, 0, ih - 1, 1, 1, 0, Y + Hd - 1, X + 1, CH - Y - Hd + 1);
    if (X + Wd < CW && Y + Hd < CH) ctx.drawImage(im, iw - 1, ih - 1, 1, 1, X + Wd - 1, Y + Hd - 1, CW - X - Wd + 1, CH - Y - Hd + 1);
    ctx.drawImage(im, X, Y, Wd, Hd);
  }

  // ---------- timeline ----------
  let total = 1, holdPx = 1, clipPx = 1, top0 = 0;
  function layout() {
    top0 = root.getBoundingClientRect().top + window.scrollY;
    total = Math.max(1, root.offsetHeight - vh);
    holdPx = F.hold * vh; clipPx = Math.max(1, (total - 6 * holdPx) / C);
    placeDots();
  }
  const holdStart = (k) => (k - 1) * (holdPx + clipPx); // k = 1..6
  function locate(y) {
    let t = Math.min(total, Math.max(0, y));
    for (let k = 1; k <= 6; k++) {
      if (t < holdPx || k === 6) return { hold: k, clip: Math.max(0, k - 2), p: 1 };
      t -= holdPx;
      if (t < clipPx) return { hold: 0, clip: k - 1, p: t / clipPx };
      t -= clipPx;
    }
  }

  // ---------- stage indicator ----------
  const dotsOl = root.querySelector(".dots ol"), railFill = document.getElementById("railFill");
  dotsOl.innerHTML = [1, 2, 3, 4, 5, 6].map((k) => `<li><button type="button" data-k="${k}" aria-label="${I.t("stageN", { n: k, t: I.t("s" + k) }).replace(/"/g, "&quot;")}"></button></li>`).join("");
  const dotBtns = [...dotsOl.querySelectorAll("button")];
  function placeDots() {
    const h = dotsOl.clientHeight - 24;
    dotBtns.forEach((b, i) => { const y = 12 + ((holdStart(i + 1) + holdPx / 2) / total) * h; b.parentNode.style.top = y + "px"; });
  }
  dotsOl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const k = +b.dataset.k;
    window.scrollTo({ top: top0 + holdStart(k) + holdPx / 2, behavior: "smooth" });
  });

  // ---------- one rAF loop ----------
  let cur = { hold: 1, clip: 0, p: 0 }, sy = -1, shownHold = 1, running = false;
  function setHold(k) {
    if (k === shownHold) return;
    shownHold = k; stage.classList.toggle("moving", k === 0);
    stills.forEach((p, i) => p.classList.toggle("on", i + 1 === k));
    texts.forEach((t, i) => t.classList.toggle("on", i + 1 === k));
    cards.forEach((c) => c.classList.toggle("on", +c.dataset.k === k));
    dotBtns.forEach((b, i) => (i + 1 === k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  }
  function frame() {
    if (!running) return;
    const target = window.scrollY - top0;
    if (sy < 0) sy = target;
    sy += (target - sy) * 0.22;
    if (Math.abs(target - sy) < 0.5) sy = target;
    cur = locate(sy);
    let c, f;
    if (cur.hold) { [c, f] = holdFrame(cur.hold); setHold(cur.hold); }
    else { c = cur.clip + 1; f = 1 + Math.round(ss(cur.p) * (N - 1)); setHold(0); }
    draw(c, f);
    railFill.style.height = (Math.min(1, Math.max(0, sy / total)) * 100).toFixed(2) + "%";
    requestAnimationFrame(frame);
  }
  function start() { if (running || html.dataset.motion === "off") return; running = true; sy = -1; requestAnimationFrame(frame); }
  function stop() { running = false; }
  new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : stop())), { rootMargin: "200px 0px" }).observe(root);

  function init() {
    if (html.dataset.motion === "off") return;
    size(); phase1();
    shownHold = 0; setHold(1);
  }
  let rt;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      const k = portrait.matches ? "m" : "d";
      if (k !== kind) { kind = k; lastKey = ""; if (stillsSet) loadStills(); phase1(); }
      size();
    }, 120);
  });
  window.addEventListener("load", layout);
  document.addEventListener("motionchange", () => { if (html.dataset.motion === "off") stop(); else { init(); start(); } });
  init();
})();
