// MERIDIAN page behaviour: wording, header, motion switch, choose-your-height picker + dive, residence legend, private viewing form.
(function () {
  const I = window.I18N, t = I.t, html = document.documentElement, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  I.apply(); I.selects();
  document.title = t("title");
  document.querySelector('meta[name="description"]').content = t("desc");

  // ---------- header: transparent over the film, solid after it; phone menu ----------
  const hdr = $("hdr"), film = $("film"), burger = $("burger"), nav = $("nav");
  function hdrState() { hdr.classList.toggle("solid", html.dataset.motion === "off" ? window.scrollY > 40 : film.getBoundingClientRect().bottom <= 72); }
  window.addEventListener("scroll", hdrState, { passive: true }); hdrState();
  function menu(open) { burger.setAttribute("aria-expanded", String(open)); nav.classList.toggle("open", open); burger.setAttribute("aria-label", t(open ? "close" : "menu")); }
  burger.onclick = () => menu(burger.getAttribute("aria-expanded") !== "true");
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) menu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { menu(false); burger.focus(); } });

  // ---------- motion switch (persisted; defaults to off under prefers-reduced-motion) ----------
  const mb = $("motionBtn");
  const hp = $("heroPlay");
  if (hp) hp.addEventListener("click", () => { if (html.dataset.motion === "off") mb.click(); window.scrollTo({ top: 0, behavior: "instant" }); });
  const mLabel = () => (mb.textContent = t(html.dataset.motion === "off" ? "motionOn" : "motionOff"));
  mb.onclick = () => {
    html.dataset.motion = html.dataset.motion === "off" ? "on" : "off";
    try { localStorage.setItem("siteMotion", html.dataset.motion); } catch (e) {}
    mLabel(); hdrState(); document.dispatchEvent(new Event("motionchange"));
  };
  mLabel();

  // ---------- choose your height: pointer height / drag / arrow keys -> floor; the floor lights up; Enter dives into the plan ----------
  const T = window.TOWER, fmt = new Intl.NumberFormat(I.locale, { style: "currency", currency: "ILS", maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat(I.locale);
  let units = window.UNITS.slice();
  const name = (u) => (u.name && (u.name[I.lang] || u.name.en)) || u.group_key;
  const FMIN = 3, FMAX = T.floors, FH = (T.base - T.roof) / T.floors;
  const VIEW = { garden: "vGarden", sea: "vSea", sky: "vSky", horizon: "vHorizon", penthouse: "vPenthouse" };
  const tower = $("tower"), tTag = $("tTag"), tNum = $("tNum"), dusk = tower.querySelector(".t-dusk"), bandIm = tower.querySelector(".t-band"), floorIm = tower.querySelector(".t-floor");
  let floor = 24, shownKey = "", unit = 0, resN = FMAX; // resN: the floor the plan section is showing (the penthouse until a floor is entered)
  const fy = (n) => T.base - n * FH; // top edge of floor n, image px
  const fx = (y, side) => side[0] + (side[1] - side[0]) * ((T.base - y) / (T.base - T.roof));
  const pc = (v, of) => ((v / of) * 100).toFixed(3) + "%";
  // a band of the facade between two image heights, as a clip-path in % of the tower box
  function clip(yTop, yBot) {
    return `polygon(${pc(fx(yBot, T.left), T.w)} ${pc(yBot, T.h)}, ${pc(fx(yTop, T.left), T.w)} ${pc(yTop, T.h)}, ${pc(fx(yTop, T.right), T.w)} ${pc(yTop, T.h)}, ${pc(fx(yBot, T.right), T.w)} ${pc(yBot, T.h)})`;
  }
  const floorTop = (n) => (n >= T.floors ? T.crown : fy(n));
  const groupOf = (n) => units.find((u) => T.bands[u.group_key] && n >= T.bands[u.group_key][0] && n <= T.bands[u.group_key][1]) || units[0];
  // "from" price on this floor: the group's entry price, +1.5% a floor above the group's lowest floor
  const priceAt = (u, n) => Math.round((+u.price_from * (1 + 0.015 * (n - (T.bands[u.group_key] || [n])[0]))) / 10000) * 10000;
  dusk.style.clipPath = clip(T.crown - 6, T.base + 4);
  function lightBand(key) {
    const [a, b] = T.bands[key], top = floorTop(b), bot = fy(a - 1);
    // the band's lights come on from the bottom up: collapse to its foot, then rise
    bandIm.style.transition = "none"; bandIm.style.clipPath = clip(bot, bot); void bandIm.offsetWidth;
    bandIm.style.transition = ""; bandIm.style.clipPath = clip(top, bot);
  }
  function renderGroups() {
    $("groups").innerHTML = units.filter((u) => T.bands[u.group_key]).map((u) => `<li><button type="button" data-key="${esc(u.group_key)}" aria-pressed="false"><span class="g-n">${esc(name(u))}</span><span class="g-f">${esc(t("floors"))} <bdi>${esc(u.floors)}</bdi></span></button></li>`).join("");
    shownKey = ""; setFloor(floor, true);
  }
  function setFloor(n, force) {
    n = Math.max(FMIN, Math.min(FMAX, Math.round(n)));
    if (n === floor && !force) return;
    const up = n > floor; floor = n;
    const u = groupOf(n), top = floorTop(n), bot = fy(n - 1);
    floorIm.style.clipPath = clip(top, bot);
    tTag.style.top = pc((top + bot) / 2, T.h);
    tNum.textContent = n;
    tower.classList.toggle("up", up);
    if (u.group_key !== shownKey) {
      shownKey = u.group_key; lightBand(u.group_key);
      document.querySelectorAll("#groups button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === u.group_key)));
    }
    const price = fmt.format(priceAt(u, n));
    tower.setAttribute("aria-valuenow", n);
    tower.setAttribute("aria-valuetext", t("valText", { n, g: name(u), p: price }));
    $("dive").textContent = t("enterFloor", { n });
    const size = u.size_min === u.size_max ? t("sizeOne", { a: num.format(u.size_min) }) : t("sizeRange", { a: num.format(u.size_min), b: num.format(u.size_max) });
    const av = +u.available || 0, avail = av <= 0 ? t("availNone") : av === 1 ? t("availOne") : t("availN", { n: av });
    $("panel").innerHTML = `<p class="p-floor">${esc(t("floorOf", { n }))}</p><h3>${esc(name(u))}</h3>
      <dl>
        <div><dt>${esc(t("view"))}</dt><dd>${esc(t(VIEW[u.group_key] || "vSky"))}</dd></div>
        <div><dt>${esc(t("size"))}</dt><dd><bdi>${esc(size)}</bdi></dd></div>
        <div><dt>${esc(t("beds"))}</dt><dd><bdi>${esc(u.bedrooms)}</bdi></dd></div>
        <div><dt>${esc(t("from"))}</dt><dd class="price"><bdi>${esc(price)}</bdi></dd></div>
        <div><dt>${esc(t("avail"))}</dt><dd>${esc(avail)}</dd></div>
      </dl>`;
    $("pickView").textContent = t("bookFloor", { n });
  }
  // the photo copies (dusk / lit band / lit floor) load with the base image
  const base = tower.querySelector(".t-base");
  function copies() { const src = base.currentSrc || base.src; [dusk, bandIm, floorIm].forEach((im) => { if (im.src !== src) im.src = src; }); }
  if (base.complete && base.naturalWidth) copies(); else base.addEventListener("load", copies, { once: true });
  const yToFloor = (clientY) => { const r = tower.getBoundingClientRect(), y = ((clientY - r.top) / r.height) * T.h; return Math.floor((T.base - y) / FH) + 1; };
  // mouse / pen: the pointer's height is the floor; a click dives in. Touch: drag along the tower, tap picks.
  let drag = null, lastPT = "mouse", tap = null;
  tower.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" || e.pointerType === "pen" || drag === e.pointerId) setFloor(yToFloor(e.clientY));
  });
  // touch: dragging on the building itself scrubs the floors; elsewhere on the photo the page scrolls and a tap picks the floor
  tower.addEventListener("pointerdown", (e) => {
    lastPT = e.pointerType;
    if (e.pointerType !== "touch") return;
    if (e.target.closest(".t-grab")) { drag = e.pointerId; tower.setPointerCapture(e.pointerId); setFloor(yToFloor(e.clientY)); }
    else tap = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  tower.addEventListener("pointerup", (e) => {
    if (drag === e.pointerId) drag = null;
    if (tap && tap.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10) setFloor(yToFloor(e.clientY));
    tap = null;
  });
  tower.addEventListener("pointercancel", () => { drag = null; tap = null; });
  tower.addEventListener("click", () => { if (lastPT !== "touch") dive(); });
  tower.addEventListener("keydown", (e) => {
    const k = e.key, d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[k];
    if (d) { e.preventDefault(); setFloor(floor + d); }
    else if (k === "Home") { e.preventDefault(); setFloor(FMIN); }
    else if (k === "End") { e.preventDefault(); setFloor(FMAX); }
    else if (k === "Enter" || k === " ") { e.preventDefault(); dive(); }
  });
  $("groups").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && T.bands[b.dataset.key]) setFloor(T.bands[b.dataset.key][0]); });
  $("dive").addEventListener("click", () => dive());
  // the exact floor travels with the request: shown in the form, saved with the message, removable
  function setUnit(n) {
    unit = n; $("unit").hidden = !n;
    if (!n) return;
    const u = groupOf(n);
    $("unitV").textContent = t("valText", { n, g: name(u), p: fmt.format(priceAt(u, n)) });
    $("fType").value = u.group_key;
  }
  const resBook = () => ($("resBook").textContent = t("bookFloor", { n: resN }));
  resBook();
  $("pickView").addEventListener("click", () => setUnit(floor));
  $("resBook").addEventListener("click", () => setUnit(resN));
  $("unitX").addEventListener("click", () => { setUnit(0); $("fType").focus(); });
  $("fType").addEventListener("change", (e) => { if (unit && e.target.value !== groupOf(unit).group_key) setUnit(0); });

  // ---------- the dive: zoom into the lit floor, crossfade into the floor plan, land on the plan in "The residence" ----------
  const plan3 = "img/s3-1920.webp 1920w, img/s3-3840.webp 3840w";
  let preloaded = false;
  new IntersectionObserver((es) => { if (!preloaded && es[0].isIntersecting) { preloaded = true; const im = new Image(); im.sizes = "100vw"; im.srcset = plan3; } }, { rootMargin: "400px 0px" }).observe(tower);
  let diving = false;
  function dive() {
    if (diving) return;
    const u = groupOf(floor), res = $("residence"), model = res.querySelector(".model img");
    $("resFloor").textContent = t("resFloor", { n: floor, g: name(u) });
    resN = floor; resBook();
    model.loading = "eager";
    // land with the section's heading just under the header (the plan below it); on short screens, the plan itself
    const land = () => { const h = $("resFloor").getBoundingClientRect(), m = model.getBoundingClientRect(), fits = m.bottom - h.top + 96 <= innerHeight; window.scrollTo({ top: window.scrollY + (fits ? h.top - 96 : m.top - 84), behavior: "instant" }); };
    const done = () => { $("hRes").focus({ preventScroll: true }); diving = false; };
    if (html.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches) { land(); done(); return; }
    diving = true;
    const r = tower.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    const fyPx = (((floorTop(floor) + fy(floor - 1)) / 2) / T.h) * r.height, fxPx = (((fx(fy(floor), T.left) + fx(fy(floor), T.right)) / 2) / T.w) * r.width;
    const ov = document.createElement("div"); ov.className = "dive"; ov.setAttribute("aria-hidden", "true");
    const tw = tower.cloneNode(true); tw.removeAttribute("id"); tw.removeAttribute("role"); tw.removeAttribute("tabindex");
    tw.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id")); tw.className = "tower dive-tw";
    Object.assign(tw.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", transformOrigin: `${fxPx}px ${fyPx}px` });
    const pl = document.createElement("img"); pl.className = "dive-plan"; pl.alt = ""; pl.sizes = "100vw"; pl.srcset = plan3; pl.src = "img/s3-1920.webp";
    ov.append(tw, pl); document.body.appendChild(ov);
    const S = Math.max(9, (vw / r.width) * 7), dx = vw / 2 - (r.left + fxPx), dy = vh / 2 - (r.top + fyPx);
    const ez = "cubic-bezier(.65,0,.35,1)";
    tw.animate([{ transform: "translate(0,0) scale(1)" }, { transform: `translate(${dx}px,${dy}px) scale(${S})` }], { duration: 1300, easing: ez, fill: "forwards" });
    tw.animate([{ opacity: 1 }, { opacity: 1, offset: 0.62 }, { opacity: 0 }], { duration: 1300, fill: "forwards" });
    const a = pl.animate([{ opacity: 0, transform: "scale(1.35)" }, { opacity: 0, transform: "scale(1.35)", offset: 0.45 }, { opacity: 1, transform: "scale(1)" }], { duration: 1650, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" });
    a.finished.then(() => {
      land();
      requestAnimationFrame(() => {
        const m = model.getBoundingClientRect();
        // the full-screen plan settles into the model picture on the page, then hands over to it
        const b = pl.animate([{ left: "0px", top: "0px", width: vw + "px", height: vh + "px" }, { left: m.left + "px", top: m.top + "px", width: m.width + "px", height: m.height + "px" }], { duration: 900, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" });
        b.finished.then(() => ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: "forwards" }).finished).then(() => { ov.remove(); done(); });
      });
    });
  }
  // from the plan into the room-by-room walk (the film's room holds), through a short ink fade
  $("walk").addEventListener("click", () => {
    const go = () => { if (window.MeridianFilm && window.MeridianFilm.go) window.MeridianFilm.go(4); };
    if (html.dataset.motion === "off") { go(); return; }
    const ov = document.createElement("div"); ov.className = "fade"; ov.setAttribute("aria-hidden", "true"); document.body.appendChild(ov);
    ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, fill: "forwards" }).finished.then(() => {
      go(); setTimeout(() => ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, fill: "forwards" }).finished.then(() => ov.remove()), 260);
    });
  });
  renderGroups();

  // live units from meridian.units (public read); the data.js copy stays if the table is not there yet
  const DB = window.DB;
  fetch(`${DB.url}/rest/v1/units?select=*&order=sort`, { headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Accept-Profile": DB.schema } })
    .then((r) => (r.ok ? r.json() : null))
    .then((rows) => { if (Array.isArray(rows) && rows.length) { units = rows; renderGroups(); fillTypes(); if (unit) setUnit(unit); } })
    .catch(() => {});

  // ---------- residence legend: hover / focus lights the matching number on the model ----------
  const hs = [...document.querySelectorAll(".model .hs")];
  document.querySelectorAll("#legend li").forEach((li) => {
    const on = (v) => { li.classList.toggle("on", v); hs.forEach((h) => h.classList.toggle("on", v && h.dataset.n === li.dataset.n)); };
    li.addEventListener("mouseenter", () => on(true)); li.addEventListener("mouseleave", () => on(false));
  });

  // ---------- private viewing form → meridian.leads (anon insert only) ----------
  function fillTypes() {
    const v = $("fType").value;
    $("fType").innerHTML = `<option value="">${esc(t("fTypeAny"))}</option>` + units.map((u) => `<option value="${esc(u.group_key)}">${esc(name(u))}</option>`).join("");
    if (v) $("fType").value = v;
  }
  fillTypes();
  $("consentLabel").innerHTML = esc(t("fConsent")).replace("{privacy}", `<a href="privacy.html">${esc(t("privacyLink"))}</a>`);
  const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  $("fDate").min = today.toISOString().slice(0, 10);
  const form = $("form"), st = $("fStatus");
  function fieldErr(input, errId, msg) { input.setAttribute("aria-invalid", msg ? "true" : "false"); $(errId).textContent = msg || ""; return !msg; }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    st.textContent = ""; st.className = "status";
    const nameV = $("fName").value.trim(), email = $("fEmail").value.trim();
    const ok = [
      fieldErr($("fName"), "eName", nameV ? "" : t("fReq")),
      fieldErr($("fEmail"), "eEmail", !email ? t("fReq") : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "" : t("fBadEmail")),
      fieldErr($("fConsent"), "eConsent", $("fConsent").checked ? "" : t("fNeedConsent")),
    ];
    if (ok.includes(false)) { form.querySelector('[aria-invalid="true"]').focus(); return; }
    const btn = $("fSend"); btn.disabled = true; btn.textContent = t("fSending");
    try {
      const r = await fetch(`${DB.url}/rest/v1/leads`, {
        method: "POST",
        headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Content-Profile": DB.schema, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ name: nameV, email, preferred_date: $("fDate").value || null, residence: $("fType").value || null, message: [unit ? $("unitV").textContent : "", $("fMsg").value.trim()].filter(Boolean).join("\n") || null, consent: true, lang: I.lang }),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); setUnit(0); st.textContent = t("fOk"); st.classList.add("ok");
    } catch (err) {
      st.textContent = t("fErr"); st.classList.add("bad");
    } finally { btn.disabled = false; btn.textContent = t("fSend"); }
  });
})();
