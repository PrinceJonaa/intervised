import { useState } from "react";
const base = "https://jnfnqtohljybohlcslnm.supabase.co/auth/v1";
const key = "sb_publishable_b_1TgVIi1GxWG4Oy1X9Trw_UoM8Y5EW";
type Factor = { id: string; factor_type: string; status: string };
type AuthResult = { access_token?: string; user?: { factors?: Factor[] }; id?: string; totp?: { secret: string }; };
async function auth(path: string, body: object, token?: string): Promise<AuthResult> {
  const res = await fetch(base + path, { method: "POST", headers: { apikey: key, "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify(body), cache: "no-store", redirect: "error" });
  if (!res.ok) throw Error("Authentication request failed.");
  return res.json();
}
export function StudioIdentity({ complete, cancel }: { complete: (token: string) => Promise<void>; cancel: () => void }) {
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [code, setCode] = useState("");
  const [token, setToken] = useState(""), [factor, setFactor] = useState(""), [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function submit() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      if (!token) {
        const result = await auth("/token?grant_type=password", { email, password });
        setPassword("");
        if (!result.access_token) throw Error();
        const existing = result.user?.factors?.find(f => f.factor_type === "totp" && f.status === "verified");
        if (existing) setFactor(existing.id);
        else {
          const enrolled = await auth("/factors", { factor_type: "totp", issuer: "Intervised" }, result.access_token);
          if (!enrolled.id || !enrolled.totp?.secret) throw Error();
          setFactor(enrolled.id); setSecret(enrolled.totp.secret);
        }
        setToken(result.access_token);
      } else {
        const challenge = await auth("/factors/" + encodeURIComponent(factor) + "/challenge", {}, token);
        if (!challenge.id) throw Error();
        const verified = await auth("/factors/" + encodeURIComponent(factor) + "/verify", { challenge_id: challenge.id, code }, token);
        if (!verified.access_token) throw Error();
        setCode(""); setSecret("");
        await complete(verified.access_token);
        setToken(""); setFactor("");
      }
    } catch { setError(token ? "Could not verify studio access. Check your code or restart sign-in." : "Could not sign in or set up authentication. Try again or contact studio support."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={event => { event.preventDefault(); void submit(); }} className="studio-identity">
    {!token ? <><label>Email<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label></> : <>
      {secret && <><p>Add a time-based account named Intervised in your authenticator app using this setup key. Keep it private.</p><p><code>{secret}</code></p></>}
      <label>Authenticator code<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event => setCode(event.target.value)} /></label>
    </>}
    <p role="status">{error || (busy ? "Verifying access…" : "")}</p>
    <button className="button" disabled={busy} type="submit">{token ? "Verify authenticator" : "Sign in"}</button>
    <button className="button secondary" disabled={busy} type="button" onClick={cancel}>Cancel / restart</button>
  </form>;
}
