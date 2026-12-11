# OmniBridge — Hardened fork

Security-hardened fork of [exelite-dev/Free-Gemini-pro-API](https://github.com/exelite-dev/Free-Gemini-pro-API)
(MIT License, see `LICENSE`). The upstream code was audited before use; the
server itself contained no malware, but several defaults were dangerous.
This fork removes them:

| Upstream risk | Fix in this fork |
|---|---|
| Chrome extension defaulted to the author's Render server with a hardcoded API key and auto-sync ON — installing it as-is sent your Gemini/ChatGPT session cookies to the author's server | Default server is `http://127.0.0.1:8000`, no hardcoded key, auto-sync OFF by default, `*.onrender.com` host permission removed |
| Default API keys `sk-test` / `sk-omni-default` seeded on first run | No default keys. Create keys in the admin dashboard |
| Default admin password `changeme`, weak default secret key | Server refuses to start unless `ADMIN_PASSWORD` (12+ chars) and `ADMIN_SECRET_KEY` (32+ chars) are set in `.env` |
| Session cookies stored in plaintext SQLite | Credentials are Fernet-encrypted at rest with a key derived from `ADMIN_SECRET_KEY` |
| `/google/*` was an unauthenticated open proxy | Requires a valid OmniBridge API key |
| Server bound to `0.0.0.0`, CORS `*` with credentials | Binds `127.0.0.1` by default; CORS limited to localhost; docker-compose publishes on `127.0.0.1` only |
| Author's server URLs in deploy examples / admin UI promo | Removed / replaced with placeholders |

## Setup

```bash
cp .env.example .env
# edit .env: set ADMIN_PASSWORD (12+ chars) and ADMIN_SECRET_KEY (32+ chars)
# generate a secret: python3 -c "import secrets; print(secrets.token_hex(32))"

python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python -m app.main
```

Then open http://127.0.0.1:8000/admin , log in, create an API key, and add
your provider account(s).

Chrome extension: load `chrome-extension/` as an unpacked extension, set the
server URL to `http://127.0.0.1:8000`, paste an API key you created, and only
then enable auto-sync if you want it.

## Warnings (unchanged from upstream reality)

- This uses web session cookies, not official APIs. That is outside
  Google/OpenAI/DeepSeek terms; **the account you use can be banned**.
  Use a throwaway account, never your main one.
- A session cookie is effectively full account access. Keep `.env`, the
  database, and the server itself private; do not expose it to the internet
  without TLS and strong credentials.
- Cookies expire; expect to re-sync them periodically.
- If you change `ADMIN_SECRET_KEY`, previously stored credentials can no
  longer be decrypted and must be re-added.
