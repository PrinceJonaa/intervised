import { useState } from "react";

const base = "https://jnfnqtohljybohlcslnm.supabase.co/auth/v1";
const key = "sb_publishable_b_1TgVIi1GxWG4Oy1X9Trw_UoM8Y5EW";

type Factor = { id: string; factor_type: string; status: string };
type AuthResult = {
  access_token?: string;
  user?: { factors?: Factor[] };
  id?: string;
  totp?: { secret: string; qr_code?: string };
};

async function auth(
  path: string,
  body?: object,
  token?: string,
  method: "POST" | "DELETE" = "POST",
): Promise<AuthResult> {
  const res = await fetch(base + path, {
    method,
    headers: {
      apikey: key,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
  });
  if (!res.ok) throw Error("Authentication request failed.");
  return method === "DELETE" ? {} : res.json();
}

function safeQrDataUrl(raw?: string): string {
  if (!raw || typeof raw !== "string") return "";
  const candidate = raw.trim();
  if (!candidate.startsWith("data:image/svg+xml")) return "";
  if (candidate.includes(";base64,")) return candidate;
  try {
    const decoded = decodeURIComponent(candidate.split(",").slice(1).join(","));
    if (/<script|foreignObject|\bon[a-z]+\s*=|javascript:/i.test(decoded))
      return "";
    return candidate;
  } catch {
    return "";
  }
}

export function StudioIdentity({
  complete,
  cancel,
}: {
  complete: (token: string) => Promise<void>;
  cancel: () => void;
}) {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [code, setCode] = useState("");
  const [token, setToken] = useState(""),
    [factor, setFactor] = useState(""),
    [enrolledThisRun, setEnrolledThisRun] = useState(false),
    [secret, setSecret] = useState(""),
    [qr, setQr] = useState(""),
    [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");

  async function resetAndCancel() {
    if (enrolledThisRun && token && factor) {
      try {
        await auth("/factors/" + encodeURIComponent(factor), undefined, token, "DELETE");
      } catch {
        // Best-effort cleanup of unverified enrollment.
      }
    }
    setPassword("");
    setCode("");
    setSecret("");
    setQr("");
    setToken("");
    setFactor("");
    setEnrolledThisRun(false);
    setCopied(false);
    setError("");
    cancel();
  }

  async function copySecret() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!token) {
        const result = await auth("/token?grant_type=password", {
          email: email.trim(),
          password,
        });
        setPassword("");
        if (!result.access_token) throw Error();
        const factors = result.user?.factors ?? [];
        const existing = factors.find(
          (f) => f.factor_type === "totp" && f.status === "verified",
        );
        if (existing) {
          setFactor(existing.id);
          setEnrolledThisRun(false);
        } else {
          const stale = factors.filter(
            (f) => f.factor_type === "totp" && f.status === "unverified",
          );
          for (const item of stale) {
            try {
              await auth(
                "/factors/" + encodeURIComponent(item.id),
                undefined,
                result.access_token,
                "DELETE",
              );
            } catch {
              // Proceed with fresh enrollment attempt.
            }
          }
          const enrolled = await auth(
            "/factors",
            {
              factor_type: "totp",
              issuer: "Intervised",
              friendly_name: "Intervised Authenticator",
            },
            result.access_token,
          );
          if (!enrolled.id || !enrolled.totp?.secret) throw Error();
          setFactor(enrolled.id);
          setSecret(enrolled.totp.secret);
          setQr(safeQrDataUrl(enrolled.totp.qr_code));
          setEnrolledThisRun(true);
        }
        setToken(result.access_token);
      } else {
        const normalizedCode = code.replace(/\s+/g, "");
        if (!/^[0-9]{6}$/.test(normalizedCode)) {
          setError("Enter the 6-digit code from your authenticator app.");
          return;
        }
        const challenge = await auth(
          "/factors/" + encodeURIComponent(factor) + "/challenge",
          {},
          token,
        );
        if (!challenge.id) throw Error();
        const verified = await auth(
          "/factors/" + encodeURIComponent(factor) + "/verify",
          { challenge_id: challenge.id, code: normalizedCode },
          token,
        );
        if (!verified.access_token) throw Error();
        setCode("");
        setSecret("");
        setQr("");
        setEnrolledThisRun(false);
        try {
          await complete(verified.access_token);
        } catch {
          setToken("");
          setFactor("");
          setError(
            "Your authenticator verified, but the studio session could not start. Retry sign-in or contact studio support.",
          );
          return;
        }
        setToken("");
        setFactor("");
      }
    } catch {
      setError(
        token
          ? "Could not verify the code. Check your authenticator app and try again, or restart sign-in."
          : "Could not sign in or start authenticator setup. Check your details and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="studio-identity"
      aria-busy={busy}
    >
      {!token ? (
        <>
          <label>
            Email
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
        </>
      ) : (
        <>
          {secret && (
            <div className="studio-identity-enroll">
              <p>
                Set up your authenticator app for Intervised. Scan the QR code
                or enter the setup key manually, then enter the 6-digit code
                below. Keep this key private.
              </p>
              {qr && (
                <div className="studio-identity-qr">
                  <img
                    src={qr}
                    alt="QR code for Intervised authenticator setup"
                    width={196}
                    height={196}
                  />
                </div>
              )}
              <div className="studio-identity-secret">
                <code>{secret}</code>
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => void copySecret()}
                >
                  {copied ? "Key copied" : "Copy key"}
                </button>
              </div>
            </div>
          )}
          <label>
            Authenticator code
            <input
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9\s]{6,8}"
              maxLength={8}
              placeholder="000000"
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </label>
        </>
      )}
      <p className="studio-identity-status" role="status">
        {error || (busy ? "Verifying access…" : "")}
      </p>
      <div className="studio-identity-actions">
        <button className="button" disabled={busy} type="submit">
          {token ? "Verify authenticator" : "Sign in"}
        </button>
        <button
          className="button secondary"
          disabled={busy}
          type="button"
          onClick={() => void resetAndCancel()}
        >
          Cancel / restart
        </button>
      </div>
    </form>
  );
}
