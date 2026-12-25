// MERIDIAN tour: six plain stage sections (video + text), then the viewing sheet over the last still. No scroll scrubbing.
// The chapter bar (desktop) and the stage dots (phones) mark the stage on screen and jump to a stage; headlines reveal
// word by word as a stage comes into view; the mini-plan marks the room in stages 4-6. Videos are run by vplay.js.
(function () {
  const I = window.I18N, html = document.documentElement;
  const root = document.getElementById("film");
  const lis = Array.prototype.slice.call(root.querySelectorAll(".seq > li.st"));
  const H = lis.length, ks = lis.map((li, i) => i + 1);
  const pad = (n) => String(n).padStart(2, "0");
  const still = () => html.dataset.motion === "off";
  const go2 = (k, smooth) => { const li = lis[k - 1]; if (li) window.scrollTo({ top: li.getBoundingClientRect().top + window.scrollY, behavior: smooth && !still() ? "smooth" : "auto" }); };

  // stage dots (phones) and the chapter bar
  const dotsOl = root.querySelector(".dots ol"), railFill = document.getElementById("railFill");
  dotsOl.innerHTML = ks.map((k) => `<li><button type="button" data-k="${k}" aria-label="${I.t("stageN", { n: k, t: I.t("s" + k) }).replace(/"/g, "&quot;")}"></button></li>`).join("");
  const dotBtns = Array.prototype.slice.call(dotsOl.querySelectorAll("button"));
  dotBtns.forEach((b, i) => { b.parentNode.style.top = `calc(12px + (100% - 24px) * ${((i + 0.5) / H).toFixed(4)})`; });
  dotsOl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) go2(+b.dataset.k, true); });
  const chapOl = document.querySelector("#chap ol");
  chapOl.innerHTML = ks.map((k) => `<li><button type="button" data-k="${k}"><span class="ch-n">${pad(k)}</span><span class="ch-t">${I.t("ch" + k)}</span></button></li>`).join("");
  const chapBtns = Array.prototype.slice.call(chapOl.querySelectorAll("button"));
  chapOl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) go2(+b.dataset.k, true); });

  // word-by-word headline reveal (stagger fitted so every headline lands in under 600 ms)
  lis.forEach((li) => {
    const d = li.querySelector(".disp"), words = d.textContent.trim().split(/\s+/);
    const step = Math.min(60, 220 / Math.max(1, words.length - 1));
    d.innerHTML = words.map((w, i) => `<span class="w" style="--d:${Math.round(i * step)}ms">${w.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`).join(" ");
  });

  // mini-plan in the room stages (4 living room, 5 master suite, 6 master bath): where you are on the floor
  const ROOMS = { 4: [46, 50, "r1"], 5: [25, 30, "r3"], 6: [34, 37, "rBath"] }; // marker on img/s3 (share of width / height)
  Object.keys(ROOMS).forEach((k) => {
    const mp = lis[k - 1] && lis[k - 1].querySelector(".miniplan"); if (!mp) return;
    const [x, y, key] = ROOMS[k], dot = mp.querySelector(".mp-dot");
    dot.style.left = x + "%"; dot.style.top = y + "%"; mp.querySelector(".mp-r").textContent = I.t(key);
  });

  // a stage's text and cards come in when it is on screen
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    e.target.querySelectorAll(".stxt, .gcard").forEach((el) => el.classList.toggle("on", e.isIntersecting));
  }), { threshold: 0.3 });
  lis.forEach((li) => io.observe(li));

  // the viewing sheet over the last still; closing it hides it until the visitor leaves and comes back
  const end = document.getElementById("stEnd"), sheet = document.getElementById("ctaSheet");
  let closed = false;
  new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) closed = false;
    sheet.classList.toggle("on", e.isIntersecting && !closed);
  }), { threshold: 0.35 }).observe(end);
  document.getElementById("ctaX").addEventListener("click", () => { closed = true; sheet.classList.remove("on"); chapBtns[H - 1].focus({ preventScroll: true }); });
  sheet.querySelector(".cta-go").addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById("viewing").scrollIntoView({ behavior: still() ? "auto" : "smooth" });
    setTimeout(() => document.getElementById("fName").focus({ preventScroll: true }), 650);
  });

  let cur = 0;
  function onScroll() {
    const r = root.getBoundingClientRect(), vh = window.innerHeight;
    railFill.style.height = (Math.max(0, Math.min(1, (vh * 0.5 - r.top) / Math.max(1, r.height))) * 100).toFixed(2) + "%";
    let k = 1;
    lis.forEach((li, i) => { if (li.getBoundingClientRect().top <= vh * 0.5) k = i + 1; });
    if (k === cur) return;
    cur = k;
    chapBtns.forEach((b, i) => { b.parentNode.classList.toggle("on", i + 1 === k); i + 1 === k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); });
    dotBtns.forEach((b, i) => (i + 1 === k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  document.addEventListener("motionchange", () => { if (window.VPlay) window.VPlay.sync(); });

  // jump to stage k (the residence section's "Walk through the rooms")
  function go(k) { go2(k, false); setTimeout(() => chapBtns[k - 1].focus({ preventScroll: true }), 60); }
  window.MeridianFilm = { go };
})();
