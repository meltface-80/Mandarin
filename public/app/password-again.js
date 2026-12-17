/* ------------------------------------------------------------------ */
/*  The password proved again (item 642): before the sign-in is       */
/*  switched off (Settings → Account) and a backup downloaded          */
/*  (Settings → Backup & restore), the server asks this device for it  */
/*  (Auth.Again.cs), as Change password does. With no account there's */
/*  no password, and nothing is asked.                                 */
/* ------------------------------------------------------------------ */
(function passwordAgain() {
  async function post(path, body) {
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 401 ? "That isn't the password" : j.error || "HTTP " + r.status);
    return j;
  }

  /** Whether the server has an account, and so a password to ask for. */
  window.__passwordAsked = async function passwordAsked() {
    try { return !(await (await fetch("/api/auth/status", { cache: "no-store" })).json()).setup_required; }
    catch (e) { return true; }
  };

  /** [password] proved to the server for this device; throws, saying why, where it isn't. */
  window.__passwordAgain = async function proveAgain(password) {
    if (!password) throw new Error("Enter your password");
    const st = await (await fetch("/api/auth/status", { cache: "no-store" })).json();
    const username = st.username || "";
    const ch = await post("/api/auth/challenge", { username });
    await new Promise(r => setTimeout(r, 30));
    const start = MusicdSrp.clientStart();
    const proof = MusicdSrp.clientProof(username, password, ch.salt, ch.iterations, start, ch.B);
    const r = await post("/api/auth/verify", { id: ch.id, A: start.A, M1: proof.M1, purpose: "reauth" });
    if (r.M2 !== proof.expectM2) throw new Error("The server couldn't prove it's yours.");
  };
})();
