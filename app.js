// MERIDIAN page behaviour: wording, header, motion switch, choose-your-height picker + dive, residence legend, private viewing form.
(function () {
  const I = window.I18N, t = I.t, html = document.documentElement, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  I.apply(); I.selects();
  document.title = t("title");
  document.querySelector('meta[name="description"]').content = t("desc");

  // ---------- header: transparent over the film, solid after it; phone menu ----------
  const hdr = $("hdr"), film = $("stage1"), burger = $("burger"), nav = $("nav");
  function hdrState() { hdr.classList.toggle("solid", film.getBoundingClientRect().bottom <= 88); }
  window.addEventListener("scroll", hdrState, { passive: true }); hdrState();
  function menu(open) { burger.setAttribute("aria-expanded", String(open)); nav.classList.toggle("open", open); hdr.classList.toggle("open", open); burger.setAttribute("aria-label", t(open ? "close" : "menu")); }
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
  let floor = 24, shownKey = "", unit = 0, viewLive = false, picked = false, resN = FMAX; // resN: the floor the plan section is showing (the penthouse until a floor is entered)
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
    if (!force) picked = true;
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
    if (viewLive) showView();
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
    const im = $("viewImg"), k = "img/v-" + u.group_key; im.srcset = `${k}-1920.webp 1920w, ${k}-3840.webp 3840w`; im.src = k + "-1920.webp";
  }
  const resBook = () => ($("resBook").textContent = t("bookFloor", { n: resN }));
  resBook();
  $("pickView").addEventListener("click", () => setUnit(floor));
  $("resBook").addEventListener("click", () => setUnit(resN));
  $("unitX").addEventListener("click", () => { setUnit(0); $("fType").focus(); });
  $("fType").addEventListener("change", (e) => { if (unit && e.target.value !== groupOf(unit).group_key) setUnit(0); });

  // ---------- the view from the chosen floor ----------
  const vw = $("floorview"), pics = [...vw.querySelectorAll("picture")];
  // the view pictures load when the tower comes near; the one for the chosen floor shows
  let viewsReady = false;
  function loadPic(p) { p.querySelectorAll("[data-srcset]").forEach((el) => { el.srcset = el.dataset.srcset; el.removeAttribute("data-srcset"); }); const im = p.querySelector("img"); if (im.dataset.src) { im.src = im.dataset.src; delete im.dataset.src; } return im; }
  function showView() {
    const u = groupOf(floor), key = u.group_key;
    $("vwN").textContent = t("viewFrom", { n: floor, g: name(u) }); $("hVw").textContent = t(VIEW[key] || "vSky");
    document.querySelectorAll("#vwF button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === key)));
    if (picked) resN = floor; resBook();
    if (!viewsReady) return;
    pics.forEach((p) => { if (p.dataset.key === key) loadPic(p); p.classList.toggle("on", p.dataset.key === key); });
  }
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); viewsReady = true; showView(); setTimeout(() => pics.forEach(loadPic), 1500); } }, { rootMargin: "900px 0px" }).observe(tower);
  $("vwF").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setFloor(+b.dataset.n); });
  let diving = false;
  // the dive: zoom into the lit floor and come out at its window
  async function dive() {
    if (diving) return;
    viewsReady = true; picked = true; showView();
    const land = () => window.scrollTo({ top: window.scrollY + vw.getBoundingClientRect().top, behavior: "instant" });
    const done = () => { $("hVw").focus({ preventScroll: true }); diving = false; };
    if (html.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches) { land(); done(); return; }
    diving = true;
    const r = tower.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    const fyPx = (((floorTop(floor) + fy(floor - 1)) / 2) / T.h) * r.height, fxPx = (((fx(fy(floor), T.left) + fx(fy(floor), T.right)) / 2) / T.w) * r.width;
    const ov = document.createElement("div"); ov.className = "dive"; ov.setAttribute("aria-hidden", "true");
    const tw = tower.cloneNode(true); ["id", "role", "tabindex"].forEach((k) => tw.removeAttribute(k));
    tw.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id")); tw.className = "tower dive-tw";
    Object.assign(tw.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", transformOrigin: `${fxPx}px ${fyPx}px` });
    // the sharp close-up of the lit floor takes over from the enlarged tower photo before it can look soft
    const fc = document.createElement("img"); fc.className = "dive-face"; fc.alt = ""; fc.src = innerWidth * devicePixelRatio > 1920 ? "img/s2-3840.webp" : "img/s2-1920.webp";
    ov.append(tw, fc); document.body.appendChild(ov);
    await Promise.race([fc.decode().catch(() => {}), new Promise((k) => setTimeout(k, 1500))]);
    const S = 4.5, dx = W / 2 - (r.left + fxPx), dy = H / 2 - (r.top + fyPx);
    const z = tw.animate([{ transform: "translate(0,0) scale(1)" }, { transform: `translate(${dx}px,${dy}px) scale(${S})` }], { duration: 1500, easing: "cubic-bezier(.6,0,.4,1)", fill: "forwards" });
    const z2 = fc.animate([{ opacity: 0, transform: "scale(1)" }, { opacity: 1, transform: "scale(1.2)", offset: 0.4 }, { opacity: 1, transform: "scale(1.9)" }], { duration: 1900, delay: 550, easing: "cubic-bezier(.4,0,.3,1)", fill: "both" });
    const im = pics.find((p) => p.classList.contains("on")).querySelector("img");
    await Promise.all([z.finished, z2.finished, Promise.race([im.decode().catch(() => {}), new Promise((k) => setTimeout(k, 4000))])]);
    land();
    vw.animate([{ transform: "scale(1.06)" }, { transform: "none" }], { duration: 1800, easing: "cubic-bezier(.22,.8,.24,1)" });
    await ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1100, easing: "ease-out", fill: "forwards" }).finished;
    ov.remove(); done();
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
  viewLive = true; renderGroups();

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
