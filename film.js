// MERIDIAN scroll film: a pinned canvas scrubbed by scroll, one rAF loop, a 4K still at each of the six holds.
// Timeline (per section): hold 1, clip 1, hold 2, clip 2 ... clip 5, hold 6, then the CTA sheet over the last still.
// Each hold is F.hold vh (short: most scroll is moving footage), the CTA end F.end vh; the clips share the rest.
// At every hold a living loop (film/loop/h<k>-<d|m>.mp4) plays inside the hold's still, so the scene never freezes:
// every hold is a AI video image-to-video loop of its 4K still (start = end frame, last 10 frames blended into the first), cut by tools/kloop.py;
// hold 1 (the hero) plays the whole film instead (film/loop/hero-<d|m>.mp4, tools/hero_film.py).
// hold 6 (bath, 2026-12-20) is its still with real steam (free Pexels footage, CREDITS.md), tools/steam_loop.py.
(function () {
  const F = window.FILM, I = window.I18N, html = document.documentElement;
  const root = document.getElementById("film"), stage = document.getElementById("stage");
  const cv = document.getElementById("frames"), ctx = cv.getContext("2d", { alpha: false });
  const stills = [...root.querySelectorAll(".still")], texts = [...root.querySelectorAll(".stxt")], cards = [...root.querySelectorAll(".gcard")];
  const N = F.frames, C = F.clips, H = C + 1, dir = I.rtl ? -1 : 1; // H holds: add a still + a clip in data.js and index.html to lengthen the film
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  let kind = portrait.matches ? "m" : "d";
  const store = { d: [], m: [] }; // store[kind][clip][frame] = HTMLImageElement once decoded
  for (const k of ["d", "m"]) for (let c = 1; c <= C; c++) store[k][c] = new Array(N + 1);
  const pad = (n) => String(n).padStart(3, "0");
  const packUrl = (k, c, t) => `film/${k}/c${c}${t}.bin`;
  const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

  // ---------- loading: 10 packs per kind (c<n>a = odd frames, c<n>b = even). Clip 1's odd frames drive the 0-100 loader ----------
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  let queue = [], active = 0, gen = 0, p2kind = "";
  const busy = new Set();
  const FIRST = Math.ceil(N / 2); // frames in c1a
  // frames are decoded a few at a time, in arrival order (clip 1's loader frames first); a failed decode is retried
  const dq = []; let dActive = 0;
  function decode(k, c, f, bytes) { dq.push({ k, c, f, bytes, tries: 0 }); dpump(); }
  function dpump() {
    while (dActive < 6 && dq.length) {
      // the visitor's clip first; within it the frames a hold shows and every 6th frame, so a fast scroll never lands on a gap
      const at = cur.clip + 1; let best = 0, bd = 1e9;
      for (let j = 0; j < dq.length; j++) {
        const q = dq[j], d = (q.k === kind ? 0 : 1e6) + ((q.c === 1 && q.f % 2 && !p2kind) || q.f === 1 || q.f === N ? 0 : 1000 + Math.abs(q.c - at) * 1000 + (q.f % 6 === 1 ? 0 : 300)) + q.f;
        if (d < bd) { bd = d; best = j; }
      }
      const q = dq.splice(best, 1)[0];
      if (store[q.k][q.c][q.f]) continue;
      dActive++;
      const u = URL.createObjectURL(new Blob([q.bytes], { type: "image/webp" })), im = new Image();
      im.decoding = "async"; im.src = u;
      const end = (good) => {
        dActive--; URL.revokeObjectURL(u);
        if (good) { store[q.k][q.c][q.f] = im; dirty = true; if (q.c === 1 && q.f % 2 && q.k === kind) progress(); }
        else if (q.tries++ < 3) setTimeout(() => { dq.push(q); dpump(); }, 300 * q.tries);
        dpump();
      };
      (im.decode ? im.decode() : new Promise((r, j) => { im.onload = r; im.onerror = j; })).then(() => end(true), () => end(im.complete && im.naturalWidth > 0));
    }
  }
  // stream one pack and decode each webp as soon as its bytes are in (RIFF size at bytes 4-7, little endian)
  async function fetchPack(k, c, t) {
    const res = await fetch(packUrl(k, c, t));
    if (!res.ok) throw new Error(res.status);
    const rd = res.body.getReader();
    let buf = new Uint8Array(1 << 22), len = 0, pos = 0, i = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (value) {
        if (len + value.length > buf.length) { const nb = new Uint8Array(Math.max(buf.length * 2, len + value.length)); nb.set(buf.subarray(0, len)); buf = nb; }
        buf.set(value, len); len += value.length;
        while (len - pos >= 8) {
          const size = (buf[pos + 4] | (buf[pos + 5] << 8) | (buf[pos + 6] << 16) | (buf[pos + 7] << 24)) + 8;
          if (len - pos < size) break;
          const f = t === "a" ? 2 * i + 1 : 2 * i + 2;
          if (!store[k][c][f]) decode(k, c, f, buf.slice(pos, pos + size));
          pos += size; i++;
        }
      }
      if (done) break;
    }
    if (pos !== len || i !== (t === "a" ? FIRST : N - FIRST)) throw new Error("short pack");
  }
  function pump() {
    const g = gen;
    while (active < (p2kind === kind ? 2 : 1) && queue.length) { // the loader's pack alone first
      // the clip nearest the visitor first, odd frames before even
      let best = 0, bd = 1e9;
      for (let j = 0; j < queue.length; j++) { const q = queue[j], d = q.first ? -1 : Math.abs(q.c - (cur.clip + 1)) * 2 + (q.t === "b"); if (d < bd) { bd = d; best = j; } }
      const q = queue.splice(best, 1)[0], id = q.k + q.c + q.t;
      if (busy.has(id)) continue;
      busy.add(id); active++;
      const run = (tries) => fetchPack(q.k, q.c, q.t).then(() => true, () => (tries < 3 ? new Promise((r) => setTimeout(r, 500 * (tries + 1))).then(() => run(tries + 1)) : false)); // a CDN hiccup is retried
      run(0).then((ok) => {
        active--; if (!ok) busy.delete(id);
        if (g !== gen) return;
        pump();
      });
    }
  }
  function c1Done() { let n = 0; for (let f = 1; f <= N; f += 2) if (store[kind][1][f]) n++; return n; }
  function progress() {
    const p = Math.min(100, Math.round((c1Done() / FIRST) * 100));
    ldN.textContent = pad(p); ldBar.style.width = p + "%";
    if (p >= 100 && p2kind !== kind) {
      p2kind = kind; loader.classList.add("done");
      (window.requestIdleCallback || ((fn) => setTimeout(fn, 200)))(() => loadStills(), { timeout: 1200 });
      pump();
    }
  }
  function phase1() {
    gen++; queue = [];
    for (let c = 1; c <= C; c++) for (const t of ["a", "b"]) if (!busy.has(kind + c + t) && !(kind === "m" && F.mCross.includes(c))) queue.push({ k: kind, c, t, first: c === 1 && t === "a" });
    progress(); pump();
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
    vids.forEach((v) => { if (v.preload !== "auto") { v.preload = "auto"; v.load(); } });
  }

  // ---------- living hold loops ----------
  const vids = [];
  let liveK = 0;
  function makeVids() {
    stills.forEach((p, i) => {
      let v = vids[i];
      if (!v) {
        v = document.createElement("video");
        v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
        v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
        v.className = "loopv"; v.preload = i === 0 || stillsSet ? "auto" : "none";
        v.addEventListener("playing", () => { if (i + 1 === liveK) v.classList.add("live"); });
        p.appendChild(v); vids[i] = v;
      }
      // hold 1 = the hero (2026-12-20): the whole film as one continuous video (all five AI video chapters + the hold loops,
      // crossfaded, looping back to frame 0 = still 1), so the opening screen is full moving footage with no scroll
      const src = i === 0 ? `film/loop/hero-${kind}.mp4?v=7` : `film/loop/h${i + 1}-${kind}.mp4?v=6`;
      if (i === 0) v.poster = `film/loop/hero-${kind}.jpg?v=7`;
      if (v.dataset.src !== src) { v.dataset.src = src; v.src = src; v.classList.remove("live"); }
    });
  }
  function playLoop(k) {
    vids.forEach((v, i) => { if (i + 1 !== k && !v.paused) { v.pause(); } if (i + 1 !== k) v.classList.remove("live"); });
    liveK = k;
    const v = vids[k - 1];
    if (!v || html.dataset.motion === "off") return;
    // the loop starts on the hold's own frame, so it takes over from the still without a jump
    try { v.currentTime = 0; } catch (e) {}
    const pr = v.play(); if (pr && pr.catch) pr.catch(() => {});
  }
  // autoplay blocked (low-power mode, data saver): the first touch, click or key starts the live loop
  const kick = () => { const v = vids[liveK - 1]; if (v && v.paused && html.dataset.motion !== "off") { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } };
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => window.addEventListener(ev, kick, { passive: true }));
  function stopLoops() { liveK = 0; vids.forEach((v) => { v.pause(); v.classList.remove("live"); }); }

  // ---------- camera (desktop): zoom + shift away from the stage text ----------
  // a keyframe as [zoom, shiftX in px, shiftY share]
  function kf(a) {
    const base = Math.max(vw, vh * 16 / 9), z = a[4] === 2 ? Math.max(1, (a[1] * vw) / base) : a[1], slack = (base * z - vw) / 2;
    return [z, a[4] ? a[2] * slack * (a[4] === 2 ? dir : 1) : a[2] * vw * dir, a[3]];
  }
  function cam(c, f) {
    if (kind === "m") return [1, 0, 0];
    const k = F.cam[c];
    for (let i = 0; i < k.length - 1; i++) {
      const a = k[i], b = k[i + 1];
      if (f >= a[0] && f <= b[0]) { const t = ss((f - a[0]) / Math.max(1, b[0] - a[0])), A = kf(a), B = kf(b); return A.map((v, j) => v + (B[j] - v) * t); }
    }
    return kf(k[k.length - 1]);
  }
  function rect(c, f) {
    const W = vw, H = vh, ar = kind === "m" ? 9 / 16 : 16 / 9;
    const [z, ox, oy] = cam(c, f);
    let w = Math.max(W, H * ar), h = w / ar; w *= z; h *= z;
    return { x: (W - w) / 2 + ox, y: (H - h) / 2 + oy * H, w, h };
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
  // phone: some clips are replaced by a slow crossfade between their two 4K stills (the abstract moves read as empty at 390 px)
  function crossfade(c, f) {
    const A = stills[c - 1].querySelector("img"), B = stills[c].querySelector("img");
    if (!(A.complete && A.naturalWidth)) return false;
    const key = "x" + c + "_" + f + "_" + vw + "x" + vh;
    if (key === lastKey) return true;
    lastKey = key;
    const u = (f - 1) / (N - 1), t = ss((u - 0.38) / 0.24), r = rect(c, f), s = dpr; // a slow push on each still, a short dissolve between
    const put = (im, z, a) => {
      const w = r.w * z * s, h = r.h * z * s;
      ctx.globalAlpha = a; ctx.drawImage(im, (r.x + r.w / 2) * s - w / 2, (r.y + r.h / 2) * s - h / 2, w, h);
    };
    put(A, 1 + 0.06 * u, 1);
    if (t > 0 && B.complete && B.naturalWidth) put(B, 1.06 - 0.06 * u, t);
    ctx.globalAlpha = 1;
    return true;
  }
  function draw(c, f, k) {
    if (kind === "m" && !k && F.mCross.includes(c) && crossfade(c, f)) return;
    let hit = nearest(c, f);
    if (k && (!hit || hit[1] !== f)) { // a hold whose exact frame is not decoded yet: its own 4K still is the same picture
      const sim = stills[k - 1].querySelector("img");
      if (sim.complete && sim.naturalWidth) hit = [sim, "s" + k];
    }
    if (!hit) { // nothing of this clip yet: the neighbour clip's touching frame
      const alt = f < N / 2 && c > 1 ? nearest(c - 1, N) : c < C ? nearest(c + 1, 1) : null;
      if (!alt) return; hit = alt;
    }
    const [im, ff] = hit, key = kind + c + "_" + ff + "_" + vw + "x" + vh;
    if (key === lastKey) return;
    lastKey = key;
    const r = rect(c, typeof ff === "string" ? f : ff), s = dpr, X = r.x * s, Y = r.y * s, Wd = r.w * s, Hd = r.h * s, CW = cv.width, CH = cv.height;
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
  let total = 1, holdPx = 1, clipPx = 1, endPx = 0, top0 = 0;
  function layout() {
    top0 = root.getBoundingClientRect().top + window.scrollY;
    total = Math.max(1, root.offsetHeight - vh);
    holdPx = F.hold * vh; endPx = F.end * vh; clipPx = Math.max(1, (total - H * holdPx - endPx) / C);
    placeDots();
  }
  const holdStart = (k) => (k - 1) * (holdPx + clipPx); // k = 1..H
  function locate(y) {
    let t = Math.min(total, Math.max(0, y));
    for (let k = 1; k <= H; k++) {
      if (k === H) return { hold: k, clip: k - 2, p: 1, end: t > holdPx * 0.7 };
      if (t < holdPx) return { hold: k, clip: Math.max(0, k - 2), p: 1 };
      t -= holdPx;
      if (t < clipPx) return { hold: 0, clip: k - 1, p: t / clipPx };
      t -= clipPx;
    }
  }

  // ---------- stage indicator ----------
  const dotsOl = root.querySelector(".dots ol"), railFill = document.getElementById("railFill");
  const ks = Array.from({ length: H }, (_, i) => i + 1);
  dotsOl.innerHTML = ks.map((k) => `<li><button type="button" data-k="${k}" aria-label="${I.t("stageN", { n: k, t: I.t("s" + k) }).replace(/"/g, "&quot;")}"></button></li>`).join("");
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

  // ---------- chapter bar (named chapters, the current one lit) ----------
  const chapOl = document.querySelector("#chap ol");
  chapOl.innerHTML = ks.map((k) => `<li><button type="button" data-k="${k}"><span class="ch-n">${pad(k).slice(1)}</span><span class="ch-t">${I.t("ch" + k)}</span></button></li>`).join("");
  const chapBtns = [...chapOl.querySelectorAll("button")];
  chapOl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) window.scrollTo({ top: top0 + holdStart(+b.dataset.k) + holdPx / 2, behavior: "smooth" }); });
  let shownChap = 0;
  function setChap(k) {
    if (k === shownChap) return; shownChap = k;
    chapBtns.forEach((b, i) => { b.parentNode.classList.toggle("on", i + 1 === k); i + 1 === k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); });
  }

  // ---------- word-by-word headline reveal (stagger fitted so every headline lands in under 600 ms) ----------
  texts.forEach((t) => {
    const d = t.querySelector(".disp"), words = d.textContent.trim().split(/\s+/);
    const step = Math.min(60, 220 / Math.max(1, words.length - 1));
    d.innerHTML = words.map((w, i) => `<span class="w" style="--d:${Math.round(i * step)}ms">${w.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`).join(" ");
  });

  // ---------- CTA sheet on the last frame ----------
  const sheet = document.getElementById("ctaSheet");
  let ctaOn = false, ctaClosed = false;
  function setCta(on) {
    if (!on) ctaClosed = false;
    on = on && !ctaClosed;
    if (on === ctaOn) return; ctaOn = on;
    stage.classList.toggle("cta", on); sheet.classList.toggle("on", on);
  }
  document.getElementById("ctaX").addEventListener("click", () => { ctaClosed = true; setCta(true); chapBtns[H - 1].focus(); });
  sheet.querySelector(".cta-go").addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById("viewing").scrollIntoView({ behavior: html.dataset.motion === "off" ? "auto" : "smooth" });
    setTimeout(() => document.getElementById("fName").focus({ preventScroll: true }), 650);
  });

  // ---------- mini-plan during the room holds (4 living room, 5 master suite, 6 master bath): where you are on the floor ----------
  const mp = document.getElementById("miniplan"), mpRoom = document.getElementById("mpRoom"), mpDot = mp.querySelector(".mp-dot"), mpImg = mp.querySelector("img");
  const ROOMS = { 4: [46, 50, "r1"], 5: [25, 30, "r3"], 6: [34, 37, "rBath"] }; // marker on img/s3 (share of width / height)
  let mpK = 0;
  function setMini(k) {
    const on = k >= 4;
    mp.classList.toggle("on", on);
    if (!on || k === mpK) return;
    mpK = k;
    if (!mpImg.src) { mpImg.sizes = "220px"; mpImg.srcset = "img/s3-1920.webp 1920w"; mpImg.src = "img/s3-1920.webp"; }
    const [x, y, key] = ROOMS[k];
    mpDot.style.left = x + "%"; mpDot.style.top = y + "%"; mpRoom.textContent = I.t(key);
  }

  // ---------- one rAF loop ----------
  let cur = { hold: 1, clip: 0, p: 0 }, sy = -1, shownHold = 1, running = false;
  function setHold(k) {
    if (k === shownHold) return;
    shownHold = k; stage.classList.toggle("moving", k === 0);
    const sd = kind === "d" && F.side[k]; if (sd) stage.dataset.side = sd; else if (k) delete stage.dataset.side;
    stills.forEach((p, i) => p.classList.toggle("on", i + 1 === k));
    if (k) playLoop(k); else stopLoops();
    texts.forEach((t, i) => t.classList.toggle("on", i + 1 === k));
    cards.forEach((c) => c.classList.toggle("on", +c.dataset.k === k));
    dotBtns.forEach((b, i) => (i + 1 === k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  }
  // the playhead glides toward the scroll target (time-based easing), so a wheel notch never jumps frames
  let lastT = 0;
  function frame(now) {
    if (!running) return;
    const target = window.scrollY - top0;
    const dt = Math.min(100, Math.max(0, (now || 0) - lastT)); lastT = now || 0;
    if (sy < 0) sy = target;
    sy += (target - sy) * (1 - Math.exp(-dt / 140));
    if (Math.abs(target - sy) < 0.5) sy = target;
    cur = locate(sy);
    let c, f;
    if (cur.hold) { [c, f] = holdFrame(cur.hold); setHold(cur.hold); setChap(cur.hold); }
    else { c = cur.clip + 1; f = 1 + Math.round(ss(cur.p) * (N - 1)); setHold(0); setChap(cur.p < 0.5 ? c : c + 1); }
    setMini(cur.hold || (c >= 4 ? (cur.p < 0.5 ? c : c + 1) : 0));
    setCta(!!cur.end);
    draw(c, f, cur.hold);
    railFill.style.height = (Math.min(1, Math.max(0, sy / total)) * 100).toFixed(2) + "%";
    requestAnimationFrame(frame);
  }
  function start() { if (running || html.dataset.motion === "off") return; running = true; sy = -1; requestAnimationFrame(frame); }
  function stop() { running = false; }
  // jump to hold k (the residence section's "Walk through the rooms"); with motion off, to the same stage in the still sequence
  function go(k) {
    if (html.dataset.motion === "off" || !vw) { const li = document.querySelector(`#seq li[data-k="${k}"]`); if (li) li.scrollIntoView({ behavior: "auto", block: "start" }); return; }
    layout();
    const y = top0 + holdStart(k) + holdPx / 2;
    window.scrollTo({ top: y, behavior: "instant" }); sy = y - top0;
    setTimeout(() => chapBtns[k - 1].focus({ preventScroll: true }), 60);
  }
  window.MeridianFilm = { go, mini() { return { on: mp.classList.contains("on"), room: mpRoom.textContent, k: mpK }; }, loop() { const v = vids[liveK - 1]; return { hold: liveK, t: v ? v.currentTime : -1, playing: !!(v && !v.paused), live: !!(v && v.classList.contains("live")), src: v ? v.currentSrc : "" }; } };
  new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : stop())), { rootMargin: "200px 0px" }).observe(root);

  function init() {
    if (html.dataset.motion === "off") return;
    size(); makeVids(); phase1();
    shownHold = 0; setHold(1);
  }
  let rt;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      const k = portrait.matches ? "m" : "d";
      if (k !== kind) { kind = k; lastKey = ""; makeVids(); if (stillsSet) loadStills(); phase1(); const h = shownHold; shownHold = -1; setHold(h); }
      size();
    }, 120);
  });
  window.addEventListener("load", layout);
  document.addEventListener("motionchange", () => { if (html.dataset.motion === "off") { stop(); stopLoops(); } else { init(); start(); } });
  init();
})();
