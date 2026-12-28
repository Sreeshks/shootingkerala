/* Accounts on the home screen: sign up or log in with a name and password. While logged in,
   your coins and everything you own are saved on the server and come back on any device. */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const KEYS = ["wallet", "owned-w", "owned-o", "owned-x", "eq-o", "eq-w", "eq-x", "oc", "hud-ph", "hud-pc", "story"];

export function initAccount(socket, store) {
  let acct = store.get("acct", null);     // { token, name }
  let lastSent = "";
  const profile = () => { const p = {}; for (const k of KEYS) { const v = store.get(k, undefined); if (v !== undefined) p[k] = v; } return p; };
  const apply = (prof) => {
    if (!prof) return;
    for (const k of KEYS) if (prof[k] !== undefined) store.set(k, prof[k]);
    lastSent = JSON.stringify(profile());
    window.dispatchEvent(new Event("profile-loaded"));
  };
  const render = () => {
    const btn = $("#acctBtn"); if (!btn) return;
    btn.innerHTML = acct ? `👤 <b>${esc(acct.name)}</b>` : "👤 Login";
    btn.title = acct ? "Your account (saved on the server)" : "Log in to keep your coins, guns and house";
    if (acct) { const n = $("#nameIn"); if (n) n.value = acct.name; }
  };
  const done = (r) => {
    if (!r || !r.ok) { $("#acMsg").textContent = (r && r.why) || "Something went wrong"; return; }
    acct = { token: r.token, name: r.name }; store.set("acct", acct);
    apply(r.profile); render(); close();
    window.dispatchEvent(new CustomEvent("acct-change", { detail: acct }));
  };
  const open = () => {
    $("#acctUi").classList.remove("hidden");
    $("#acMsg").textContent = "";
    $("#acIn").classList.toggle("hidden", !!acct); $("#acOut").classList.toggle("hidden", !acct);
    if (acct) $("#acWho").innerHTML = `Logged in as <b>${esc(acct.name)}</b>. Your coins, guns, clothes and houses are saved.`;
  };
  const close = () => $("#acctUi").classList.add("hidden");
  $("#acctBtn") && ($("#acctBtn").onclick = open);
  $("#acClose") && ($("#acClose").onclick = close);
  $("#acctUi") && $("#acctUi").addEventListener("click", (e) => { if (e.target.id === "acctUi") close(); });
  $("#acLogin") && ($("#acLogin").onclick = () => socket.emit("acct_login", { name: $("#acName").value, pass: $("#acPass").value }, done));
  $("#acSignup") && ($("#acSignup").onclick = () => socket.emit("acct_register", { name: $("#acName").value, pass: $("#acPass").value }, (r) => { if (r && r.ok) r.profile = { ...profile(), ...r.profile, wallet: Math.max(r.profile.wallet || 0, store.get("wallet", 0)) }; done(r); if (r && r.ok) push(true); }));
  $("#acLogout") && ($("#acLogout").onclick = () => { socket.emit("acct_logout", () => {}); acct = null; store.set("acct", null); render(); close(); window.dispatchEvent(new CustomEvent("acct-change", { detail: null })); });
  // log back in after every (re)connect
  const resume = () => { if (acct) socket.emit("acct_resume", acct.token, (r) => { if (r && r.ok) { apply(r.profile); acct.name = r.name; render(); } else { acct = null; store.set("acct", null); render(); } }); };
  socket.on("connect", resume);
  if (socket.connected) resume();
  // keep the server copy up to date
  const push = (force) => { if (!acct) return; const p = profile(), s = JSON.stringify(p); if (force || s !== lastSent) { lastSent = s; socket.emit("acct_save", p); } };
  setInterval(push, 5000);
  window.addEventListener("beforeunload", () => push(true));
  render();
  return { get: () => acct, push, open };
}
