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

export async function auth(
  path: string,
  body?: object,
  token?: string,
  method: "POST" | "PUT" | "DELETE" = "POST",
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
  initialRecoveryToken = "",
  initialError = "",
  onRecoveryConsumed,
}: {
  complete: (token: string) => Promise<void>;
  cancel: () => void;
  initialRecoveryToken?: string;
  initialError?: string;
  onRecoveryConsumed?: () => void;
}) {
  const [mode, setMode] = useState<"signin" | "reset" | "recovery">(
    initialRecoveryToken ? "recovery" : "signin",
  );
  const [recoveryToken, setRecoveryToken] = useState(initialRecoveryToken);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirmPassword, setConfirmPassword] = useState(""),
    [code, setCode] = useState("");
  const [token, setToken] = useState(""),
    [factor, setFactor] = useState(""),
    [enrolledThisRun, setEnrolledThisRun] = useState(false),
    [secret, setSecret] = useState(""),
    [qr, setQr] = useState(""),
    [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(initialError);

  async function resetAndCancel() {
    if (enrolledThisRun && token && factor) {
      try {
        await auth("/factors/" + encodeURIComponent(factor), undefined, token, "DELETE");
      } catch {
        // Best-effort cleanup of unverified enrollment.
      }
    }
    setPassword("");
    setConfirmPassword("");
    setRecoveryToken("");
    onRecoveryConsumed?.();
    setCode("");
    setSecret("");
    setQr("");
    setToken("");
    setFactor("");
    setEnrolledThisRun(false);
    setCopied(false);
    setNotice("");
    setError("");
    setMode("signin");
    cancel();
  }

  async function requestPasswordLink() {
    if (busy) return;
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter your studio email address.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const redirectTo =
        typeof window !== "undefined"
          ? window.location.origin + "/account"
          : "https://www.intervised.com/account";
      await auth(
        "/recover?redirect_to=" + encodeURIComponent(redirectTo),
        { email: trimmed },
      );
      setNotice(
        "If an account exists for that email, a password link has been sent. Open it to set your password, then sign in here.",
      );
    } catch {
      setError(
        "Could not send a password link right now. Wait a moment and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveNewPassword() {
    if (busy) return;
    if (password.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await auth("/user", { password }, recoveryToken, "PUT");
      setPassword("");
      setConfirmPassword("");
      setRecoveryToken("");
      onRecoveryConsumed?.();
      setMode("signin");
      setNotice(
        "Password updated. Sign in below with your email and new password to set up or verify your authenticator app.",
      );
    } catch {
      setError(
        "Could not update your password. The link may have expired—request a new password link and try again.",
      );
    } finally {
      setBusy(false);
    }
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
    if (mode === "reset") {
      await requestPasswordLink();
      return;
    }
    if (mode === "recovery") {
      await saveNewPassword();
      return;
    }
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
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
        mode === "recovery" ? (
          <>
            <p className="studio-identity-enroll-copy">
              Set a new password for your studio account. After saving, sign in
              to set up or verify your authenticator app.
            </p>
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </label>
          </>
        ) : mode === "reset" ? (
          <>
            <p className="studio-identity-enroll-copy">
              Enter your studio account email to receive a one-time link to set
              or reset your password.
            </p>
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
          </>
        ) : (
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
        )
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
        {error ||
          (busy
            ? mode === "reset"
              ? "Sending link…"
              : mode === "recovery"
                ? "Saving password…"
                : "Verifying access…"
            : notice)}
      </p>
      <div className="studio-identity-actions">
        <button className="button" disabled={busy} type="submit">
          {token
            ? "Verify authenticator"
            : mode === "reset"
              ? "Send password link"
              : mode === "recovery"
                ? "Save password"
                : "Sign in"}
        </button>
        {!token && mode === "signin" && (
          <button
            className="button secondary"
            disabled={busy}
            type="button"
            onClick={() => {
              setPassword("");
              setError("");
              setNotice("");
              setMode("reset");
            }}
          >
            Set / reset password
          </button>
        )}
        {!token && mode === "reset" && (
          <button
            className="button secondary"
            disabled={busy}
            type="button"
            onClick={() => {
              setError("");
              setNotice("");
              setMode("signin");
            }}
          >
            Back to sign in
          </button>
        )}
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
