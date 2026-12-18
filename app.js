// MERIDIAN page behaviour: wording, header, motion switch, floor picker, residence legend, private viewing form.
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
  const mLabel = () => (mb.textContent = t(html.dataset.motion === "off" ? "motionOn" : "motionOff"));
  mb.onclick = () => {
    html.dataset.motion = html.dataset.motion === "off" ? "on" : "off";
    try { localStorage.setItem("siteMotion", html.dataset.motion); } catch (e) {}
    mLabel(); hdrState(); document.dispatchEvent(new Event("motionchange"));
  };
  mLabel();

  // ---------- floor picker ----------
  const T = window.TOWER, fmt = new Intl.NumberFormat(I.locale, { style: "currency", currency: "ILS", maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat(I.locale);
  let units = window.UNITS.slice(), sel = units[0].group_key;
  const name = (u) => (u.name && (u.name[I.lang] || u.name.en)) || u.group_key;
  const fy = (n) => T.base - n * ((T.base - T.roof) / T.floors); // top edge of floor n
  const fx = (y, side) => { const k = (T.base - y) / (T.base - T.roof); return side[0] + (side[1] - side[0]) * k; };
  function poly(key) {
    const [a, b] = T.bands[key]; const yTop = (b === T.floors ? T.crown : fy(b)) + 3, yBot = fy(a - 1) - 3;
    return [[fx(yBot, T.left), yBot], [fx(yTop, T.left), yTop], [fx(yTop, T.right), yTop], [fx(yBot, T.right), yBot]].map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ");
  }
  function renderPicker() {
    // bands on the elevation + a floor-range tag beside each (the tags face the list)
    const side = I.rtl ? -1 : 1, x0 = I.rtl ? T.left[0] - 20 : T.right[0] + 20, x1 = x0 + side * 46;
    $("towerSvg").innerHTML = units.filter((u) => T.bands[u.group_key]).map((u) => {
      const [a, b] = T.bands[u.group_key], yc = ((b === T.floors ? T.crown : fy(b)) + fy(a - 1)) / 2, on = u.group_key === sel ? " on" : "";
      return `<polygon class="band${on}" data-key="${esc(u.group_key)}" points="${poly(u.group_key)}"></polygon>` +
        `<line class="band-tick" x1="${x0}" y1="${yc}" x2="${x1}" y2="${yc}"></line>` +
        `<text class="band-label${on}" data-key="${esc(u.group_key)}" x="${x1 + side * 12}" y="${yc + 14}" text-anchor="${I.rtl ? "end" : "start"}" direction="ltr">${esc(u.floors)}</text>`;
    }).join("");
    $("groups").innerHTML = units.map((u) => `<li><button type="button" data-key="${esc(u.group_key)}" aria-pressed="${u.group_key === sel}" tabindex="${u.group_key === sel ? 0 : -1}" aria-controls="panel"><span class="g-n">${esc(name(u))}</span><span class="g-f">${esc(t("floors"))} <bdi>${esc(u.floors)}</bdi></span></button></li>`).join("");
    renderPanel();
  }
  function renderPanel() {
    const u = units.find((x) => x.group_key === sel); if (!u) return;
    const size = u.size_min === u.size_max ? t("sizeOne", { a: num.format(u.size_min) }) : t("sizeRange", { a: num.format(u.size_min), b: num.format(u.size_max) });
    const av = +u.available || 0, avail = av <= 0 ? t("availNone") : av === 1 ? t("availOne") : t("availN", { n: av });
    $("panel").innerHTML = `<h3>${esc(name(u))}</h3>
      <dl>
        <div><dt>${esc(t("floors"))}</dt><dd><bdi>${esc(u.floors)}</bdi></dd></div>
        <div><dt>${esc(t("size"))}</dt><dd><bdi>${esc(size)}</bdi></dd></div>
        <div><dt>${esc(t("beds"))}</dt><dd><bdi>${esc(u.bedrooms)}</bdi></dd></div>
        <div><dt>${esc(t("from"))}</dt><dd class="price"><bdi>${esc(fmt.format(u.price_from))}</bdi></dd></div>
        <div><dt>${esc(t("avail"))}</dt><dd>${esc(avail)}</dd></div>
      </dl>
      <a class="btn btn-warm cta" href="#viewing" data-type="${esc(u.group_key)}">${esc(t("fSend"))}</a>`;
  }
  function select(key, focus) {
    if (!units.some((u) => u.group_key === key)) return;
    sel = key;
    document.querySelectorAll("#towerSvg [data-key]").forEach((p) => p.classList.toggle("on", p.dataset.key === key));
    document.querySelectorAll("#groups button").forEach((b) => { const on = b.dataset.key === key; b.setAttribute("aria-pressed", on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
    renderPanel();
  }
  const svg = $("towerSvg");
  svg.addEventListener("pointerover", (e) => { const p = e.target.closest(".band"); if (p) select(p.dataset.key); });
  svg.addEventListener("click", (e) => { const p = e.target.closest(".band"); if (p) select(p.dataset.key); });
  $("groups").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) select(b.dataset.key); });
  $("groups").addEventListener("mouseover", (e) => { const b = e.target.closest("button"); if (b) select(b.dataset.key); });
  $("groups").addEventListener("focusin", (e) => { const b = e.target.closest("button"); if (b && b.dataset.key !== sel) select(b.dataset.key); });
  $("groups").addEventListener("keydown", (e) => {
    const keys = units.map((u) => u.group_key), i = keys.indexOf(sel);
    let j = null;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") j = Math.min(keys.length - 1, i + 1);
    if (e.key === "ArrowUp" || e.key === "ArrowLeft") j = Math.max(0, i - 1);
    if (e.key === "Home") j = 0;
    if (e.key === "End") j = keys.length - 1;
    if (j !== null) { e.preventDefault(); select(keys[j], true); }
  });
  $("panel").addEventListener("click", (e) => { const a = e.target.closest("[data-type]"); if (a) $("fType").value = a.dataset.type; });
  renderPicker();

  // live units from meridian.units (public read); the data.js copy stays if the table is not there yet
  const DB = window.DB;
  fetch(`${DB.url}/rest/v1/units?select=*&order=sort`, { headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Accept-Profile": DB.schema } })
    .then((r) => (r.ok ? r.json() : null))
    .then((rows) => { if (Array.isArray(rows) && rows.length) { units = rows; if (!units.some((u) => u.group_key === sel)) sel = units[0].group_key; renderPicker(); fillTypes(); } })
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
        body: JSON.stringify({ name: nameV, email, preferred_date: $("fDate").value || null, residence: $("fType").value || null, message: $("fMsg").value.trim() || null, consent: true, lang: I.lang }),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); st.textContent = t("fOk"); st.classList.add("ok");
    } catch (err) {
      st.textContent = t("fErr"); st.classList.add("bad");
    } finally { btn.disabled = false; btn.textContent = t("fSend"); }
  });
})();
