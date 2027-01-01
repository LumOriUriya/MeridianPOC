// MERIDIAN admin: Google sign-in (LumGateUriya or LumOriUriya only), edit floor groups (meridian.units), read viewing requests (meridian.leads).
(function () {
  const ADMIN_EMAIL = "lumgateuriya@gmail.com";
  const ADMINS = [ADMIN_EMAIL, "lumoriuriya@gmail.com"];
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  if (!window.supabase) { $("loginView").hidden = false; $("loginMsg").textContent = "לא ניתן לטעון את רכיב ההתחברות. נסו לרענן."; return; }
  const sb = window.supabase.createClient(window.DB.url, window.DB.key);
  const units = () => sb.schema(window.DB.schema).from("units");
  const leads = () => sb.schema(window.DB.schema).from("leads");
  const nf = new Intl.NumberFormat("he-IL");
  let rows = [], editing = null;
  function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2400); }

  // ---------- auth (same flow as the sibling sites) ----------
  async function route() {
    const { data } = await sb.auth.getSession();
    const email = data.session?.user?.email?.toLowerCase();
    if (email && !ADMINS.includes(email)) { await sb.auth.signOut(); $("loginMsg").textContent = `${email} לא מורשה לניהול האתר.`; return route(); }
    $("loginView").hidden = !!email; $("appView").hidden = !email;
    if (email) loadUnits();
  }
  $("googleBtn").onclick = async () => {
    $("loginMsg").textContent = "";
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname, queryParams: { login_hint: ADMIN_EMAIL, prompt: "select_account" } } });
    if (error) $("loginMsg").textContent = error.message;
  };
  $("logoutBtn").onclick = async () => { await sb.auth.signOut(); route(); };

  // ---------- tabs ----------
  document.querySelector(".tabs").onclick = (e) => {
    const b = e.target.closest(".tab"); if (!b) return;
    document.querySelectorAll(".tab").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
    $("unitsPane").hidden = b.dataset.tab !== "units"; $("leadsPane").hidden = b.dataset.tab !== "leads";
    b.dataset.tab === "leads" ? loadLeads() : loadUnits();
  };

  // ---------- units ----------
  async function loadUnits() {
    $("unitsBody").innerHTML = `<tr><td colspan="7">טוען…</td></tr>`;
    const { data, error } = await units().select("*").order("sort");
    if (error) { $("unitsNote").textContent = "הטבלה עוד לא קיימת: צריך להריץ את supabase/setup.sql ולהוסיף את meridian ל-Exposed schemas."; $("unitsBody").innerHTML = ""; return; }
    rows = data; $("unitsNote").textContent = `${rows.length} קבוצות. השינויים מופיעים באתר מיד.`;
    $("unitsBody").innerHTML = rows.map((r) => `<tr>
      <td>${esc(r.name?.he || r.group_key)}</td><td><bdi>${esc(r.floors)}</bdi></td><td><bdi>${r.size_min}–${r.size_max}</bdi></td>
      <td><bdi>${esc(r.bedrooms)}</bdi></td><td><bdi>${nf.format(r.price_from)}</bdi></td><td>${r.available}</td>
      <td><button class="btn btn-line sm" type="button" data-key="${esc(r.group_key)}">עריכה<span class="sr"> ${esc(r.name?.he || r.group_key)}</span></button></td></tr>`).join("");
  }
  $("unitsBody").onclick = (e) => { const b = e.target.closest("button[data-key]"); if (b) openEdit(rows.find((r) => r.group_key === b.dataset.key)); };
  const NUM = ["size_min", "size_max", "price_from", "available"], TXT = ["floors", "bedrooms"];
  function openEdit(r) {
    editing = r;
    ["he", "en", "ru", "ar"].forEach((l) => ($("n_" + l).value = r.name?.[l] || ""));
    [...NUM, ...TXT].forEach((k) => ($("f_" + k).value = r[k] ?? ""));
    $("editMsg").textContent = ""; $("editDlg").showModal();
  }
  $("cancelBtn").onclick = () => $("editDlg").close();
  $("editForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("saveBtn"); btn.disabled = true; $("editMsg").textContent = "";
    try {
      const rec = { name: {}, updated_at: new Date().toISOString() };
      ["he", "en", "ru", "ar"].forEach((l) => { const v = $("n_" + l).value.trim(); if (v) rec.name[l] = v; });
      NUM.forEach((k) => (rec[k] = Math.round(+$("f_" + k).value || 0)));
      TXT.forEach((k) => (rec[k] = $("f_" + k).value.trim()));
      if (rec.size_max < rec.size_min) throw new Error("השטח המקסימלי קטן מהמינימלי.");
      const { error } = await units().update(rec).eq("group_key", editing.group_key);
      if (error) throw error;
      $("editDlg").close(); toast("נשמר. מופיע באתר."); loadUnits();
    } catch (err) { $("editMsg").textContent = err.message || String(err); } finally { btn.disabled = false; }
  };

  // ---------- leads (read + delete) ----------
  async function loadLeads() {
    $("leadsBody").innerHTML = `<tr><td colspan="8">טוען…</td></tr>`;
    const { data, error } = await leads().select("*").order("created_at", { ascending: false }).limit(500);
    if (error) { $("leadsNote").textContent = "לא ניתן לקרוא בקשות: " + error.message; $("leadsBody").innerHTML = ""; return; }
    $("leadsNote").textContent = data.length ? `${data.length} בקשות, החדשות למעלה.` : "אין עדיין בקשות.";
    $("leadsBody").innerHTML = data.map((r) => `<tr>
      <td><bdi>${new Date(r.created_at).toLocaleString("he-IL")}</bdi></td><td>${esc(r.name)}</td>
      <td><a href="mailto:${esc(r.email)}" dir="ltr">${esc(r.email)}</a></td><td><bdi>${esc(r.preferred_date || "")}</bdi></td>
      <td>${esc(r.residence || "")}</td><td class="msgcell">${esc(r.message || "")}</td><td>${esc(r.lang || "")}</td>
      <td><button class="btn btn-danger sm" type="button" data-id="${r.id}">מחיקה<span class="sr"> של הבקשה מ${esc(r.name)}</span></button></td></tr>`).join("");
  }
  $("leadsBody").onclick = async (e) => {
    const b = e.target.closest("button[data-id]"); if (!b || !confirm("למחוק את הבקשה?")) return;
    const { error } = await leads().delete().eq("id", +b.dataset.id);
    if (error) toast(error.message); else { toast("נמחק"); loadLeads(); }
  };

  sb.auth.onAuthStateChange(() => {});
  route();
})();
