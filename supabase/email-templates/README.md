# Intervised Supabase Auth Email Templates

Brand-matched HTML templates using the exact `src/direction.css` palette (`#001428` ink, `#031526` surface, `#faf6ed` paper, `#f4c95d` brass, `#c7a574` signal) and email-safe PNG renders of the official Intervised logo (`public/email/intervised-logo-night.png`, served at `https://www.intervised.com/email/intervised-logo-night.png`).

Paste each file into Supabase Dashboard → **Authentication → Email Templates** for project `jnfnqtohljybohlcslnm`:

- https://supabase.com/dashboard/project/jnfnqtohljybohlcslnm/auth/templates

| Template | File | Suggested Subject |
| --- | --- | --- |
| Reset Password | `reset-password.html` | `Set your Intervised studio password` |
| Confirm Signup | `confirm-signup.html` | `Confirm your Intervised studio account` |
| Magic Link | `magic-link.html` | `Sign in to Intervised` |
| Invite User | `invite-user.html` | `You are invited to Intervised` |
| Change Email Address | `change-email.html` | `Confirm your new Intervised email` |

Also verify `https://www.intervised.com/account` is listed under **Redirect URLs**:

- https://supabase.com/dashboard/project/jnfnqtohljybohlcslnm/auth/url-configuration

Note: changing the sender `From:` address requires custom SMTP under **Authentication → SMTP Settings**.
