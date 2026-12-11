<div align="center">

# OmniBridge

**Turn your Gemini, ChatGPT, and DeepSeek web accounts into a local API
your tools can actually use.**

OpenAI-compatible and Anthropic-compatible endpoints, running entirely on
your own computer — with a desktop app, one-click browser pairing, and
credentials encrypted at rest.

[![Release](https://img.shields.io/github/v/release/sxrnumber16-crypto/omnibridge-hardened?style=flat-square&color=3b5cf6)](https://github.com/sxrnumber16-crypto/omnibridge-hardened/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)
[![Platform: Windows](https://img.shields.io/badge/Platform-Windows-0078D6?style=flat-square&logo=windows&logoColor=white)](https://github.com/sxrnumber16-crypto/omnibridge-hardened/releases)
[![Built with Tauri](https://img.shields.io/badge/Built%20with-Tauri%202-FFC131?style=flat-square&logo=tauri&logoColor=white)](desktop/)
[![SolidJS + TypeScript + Tailwind](https://img.shields.io/badge/UI-SolidJS%20%2B%20TypeScript%20%2B%20Tailwind-2C4F7C?style=flat-square&logo=solid&logoColor=white)](desktop/)

![OmniBridge dashboard](docs/screenshots/main.png)

</div>

> **বাংলায় সংক্ষেপে:** OmniBridge দিয়ে আপনার Gemini, ChatGPT আর DeepSeek
> ওয়েব অ্যাকাউন্টকে নিজের কম্পিউটারেই একটা API বানিয়ে ফেলা যায়, যেটা
> ForgeAgent, Cursor-এর মতো টুলে সরাসরি ব্যবহার করা যায়। Cookie বের করতে
> DevTools ঘাঁটতে হবে না — Chrome extension-এ ৬ সংখ্যার pairing code বসালেই
> এক ক্লিকে সব চলে আসে। সবকিছু আপনার নিজের মেশিনেই থাকে, বাইরে কিছু যায় না।
> তবে সতর্কতা: এটা ওয়েব session cookie ব্যবহার করে, তাই মূল অ্যাকাউন্ট নয়,
> আলাদা throwaway অ্যাকাউন্ট ব্যবহার করুন।

---

## Why OmniBridge?

Plenty of tools — coding agents, chat clients, automation scripts — speak
the OpenAI or Anthropic API format. OmniBridge sits between those tools and
the AI accounts you already have in your browser:

```
Your tool (ForgeAgent / Cursor / script)
        │  OpenAI or Anthropic API format
        ▼
OmniBridge  ──  http://127.0.0.1:8000  (your computer only)
        │  web session cookies, encrypted at rest
        ▼
Gemini  ·  ChatGPT  ·  DeepSeek
```

No cloud middleman. No telemetry. The server binds to `127.0.0.1` and
nothing leaves your machine except the requests to the AI providers
themselves.

## Features

- **Desktop app for Windows** — a real native app (Tauri 2 shell,
  SolidJS + TypeScript + Tailwind CSS UI) with a guided first-run wizard,
  system-tray controls, and a Bangla/English interface.
- **One-click account pairing** — the companion Chrome extension
  (**OmniBridge Connect**) connects with a 6-digit pairing code shown in
  the app. One button sends your Gemini and ChatGPT session cookies to the
  app. No DevTools, no copying cookie values by hand.
- **Encrypted credential storage** — account cookies/tokens are
  Fernet-encrypted in the local SQLite database with a key derived from
  your secret. Open the database file and you see ciphertext, not sessions.
- **No default keys, no default passwords** — the server refuses to start
  with a weak or missing admin password/secret. Nothing is pre-seeded for
  someone else to walk in with.
- **Localhost-only by default** — binds `127.0.0.1`, CORS restricted to
  local origins. Your API is not exposed to your network unless you
  deliberately change that.
- **Account pooling & failover** — add multiple accounts per provider; if
  one hits a limit or fails, requests roll over to the next.
- **Streaming + tool calling** — token streaming, reasoning/thinking
  streams where the provider exposes them, and OpenAI-style function/tool
  calls for agentic tools.
- **Admin dashboard** — a web UI for accounts, API keys, and request logs,
  opened straight from the desktop app.
- **Auto-sync (opt-in)** — after pairing, you can let the extension refresh
  cookies automatically when they rotate. Off by default; you decide.

## Supported AIs

| AI | How to connect | Notes |
|---|---|---|
| **Google Gemini** | Chrome extension pairing, or paste cookies manually in the app | Model availability depends on your account |
| **ChatGPT** | Chrome extension pairing | Session token is synced by the extension |
| **DeepSeek** | Paste your token in the admin dashboard | `deepseek-chat` (V3) and `deepseek-reasoner` (R1) |

More web-cookie AI engines are planned — the provider layer is built to
grow. Requests and suggestions are welcome in
[Issues](https://github.com/sxrnumber16-crypto/omnibridge-hardened/issues).

## Quick start

### Option A — Desktop app (recommended, Windows)

1. Download the installer (`.exe`) **and** `omnibridge-chrome-extension.zip`
   from the [latest release](https://github.com/sxrnumber16-crypto/omnibridge-hardened/releases).
2. Run the installer and open **OmniBridge**. The wizard walks you through:
   choosing an admin password → connecting an account → creating your
   first API key.
3. To connect Gemini/ChatGPT the easy way:
   - Unzip the extension, open `chrome://extensions` in Chrome, enable
     **Developer mode**, click **Load unpacked**, and select the unzipped
     folder. (Chrome requires this path for extensions outside the Web
     Store.)
   - Make sure you're logged in to Gemini (and/or ChatGPT) in that Chrome.
   - In the app wizard, note the **6-digit pairing code**, open the
     extension, enter the code, press **Connect**, then the big
     **"Send to OmniBridge"** button.
   - The app detects the account automatically and moves on.
4. Copy the **Base URL** and **API key** the wizard shows you into your
   tool of choice. Done.

![Pairing step in the setup wizard](docs/screenshots/wizard-pairing.png)

> The installer is currently unsigned, so Windows SmartScreen may show a
> warning on first run ("More info" → "Run anyway"). Code signing is on the
> roadmap.

### Option B — Run the server yourself

For Linux/macOS, Docker, or if you just prefer a terminal:

```bash
git clone https://github.com/sxrnumber16-crypto/omnibridge-hardened.git
cd omnibridge-hardened
pip install -r requirements.txt

export ADMIN_PASSWORD='a-long-strong-password'          # 12+ characters
export ADMIN_SECRET_KEY='a-long-random-secret-32chars+'  # 32+ characters
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Or with Docker:

```bash
docker compose up -d   # publishes on 127.0.0.1 only
```

The server **refuses to start** if `ADMIN_PASSWORD` is missing/weak or
`ADMIN_SECRET_KEY` is shorter than 32 characters — that's deliberate.
See [`.env.example`](.env.example) for all options and
[`HARDENED.md`](HARDENED.md) for the full security rundown.

## Usage

Point any OpenAI-compatible tool at your local endpoint:

- **Base URL:** `http://127.0.0.1:8000/v1`
- **API key:** the one created in the app/dashboard (`sk-omni-…`)

```bash
curl http://127.0.0.1:8000/v1/chat/completions \
  -H "Authorization: Bearer sk-omni-YOUR-KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemini-2.5-flash",
    "messages": [{"role": "user", "content": "Hello from my own computer"}]
  }'
```

An Anthropic-compatible endpoint is available too (`/v1/messages` with an
`x-api-key` header), so tools built for either API style can connect.
Works with ForgeAgent, Cursor, OpenCode-style coding agents, and anything
else that lets you set a custom base URL.

**Context limits:** OmniBridge itself stores no conversation memory — your
tool sends the history with each request, and the real limit is whatever
the underlying web account accepts. Context-window numbers in
`config.yaml` come from upstream claims and are **not verified**; treat
long-context use as experimental.

## Security

This project started as an audit. The upstream code worked, but shipped
with defaults that were dangerous to install as-is. What was changed here:

| Upstream default | OmniBridge (this repo) |
|---|---|
| Extension sent your Gemini/ChatGPT cookies to the **author's server** by default (hardcoded server + key, auto-sync on) | Extension talks only to `127.0.0.1:8000`, no hardcoded key, auto-sync **off** by default |
| Seeded default API keys (`sk-test`, …) | No default keys; you create your own |
| Default admin password `changeme`, weak default secret | Server won't start without a strong password + 32-char secret |
| Session cookies stored **plaintext** in SQLite | Fernet-encrypted at rest (`enc:v1:` values) |
| Unauthenticated `/google/*` open proxy | Requires a valid OmniBridge API key |
| Bound to `0.0.0.0`, CORS `*` with credentials | `127.0.0.1` only, local-origin CORS |

Pairing codes are single-use, expire in 5 minutes, and burn after a few
wrong guesses. Details in [`HARDENED.md`](HARDENED.md) and
[`SECURITY.md`](SECURITY.md).

One thing to protect: the desktop app's `config.json` (in your app-data
folder) contains your admin password and secret key. **Never share it**
with anyone, including in bug reports or screenshots.

## Honest warnings

- **Terms-of-service risk.** Using web-session cookies this way is outside
  Google/OpenAI/DeepSeek's terms and can get accounts restricted or
  banned. **Use throwaway accounts, never your main one.** This is a
  personal-use tool; you carry the risk.
- **A session cookie is full account access.** Anyone who gets it can act
  as you on that account. That's why storage is encrypted and everything
  stays on localhost — keep it that way.
- **Cookies expire.** When a provider rotates or invalidates a session,
  re-pair or re-sync from the extension.
- **Not yet battle-tested.** The hardening, pairing flow, and desktop app
  are smoke-tested end-to-end locally, but the project has not yet been
  proven over weeks of real-account use. Expect rough edges; please report
  them.

## Architecture

```
desktop/            Tauri 2 app — SolidJS + TypeScript + Tailwind UI,
                    Rust shell, system tray, first-run wizard
  server_launcher.py  PyInstaller entry point for the bundled server
app/                FastAPI server (the actual bridge)
  providers/          Gemini / ChatGPT / DeepSeek web-session engines
  routes/             OpenAI + Anthropic API, admin API, pairing
  admin/              Admin dashboard web UI
chrome-extension/   OmniBridge Connect — pairing + cookie sync
docs/screenshots/   App screenshots used in this README
config.yaml         Model catalogue and provider settings
```

The desktop app bundles the Python server as a sidecar binary
(PyInstaller), starts/stops it for you, and keeps its data (SQLite DB,
logs, config) in your per-user app-data folder. The CI build smoke-tests
the bundled server before packaging, so a broken sidecar can't ship
silently.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## Credits

OmniBridge is based on
[exelite-dev/Free-Gemini-pro-API](https://github.com/exelite-dev/Free-Gemini-pro-API)
(MIT). The provider engines and API translation layer come from there;
this fork adds the security hardening, the desktop app, the pairing
extension redesign, and the Bangla/English experience. The original
[LICENSE](LICENSE) is retained.

## Contributing

Issues and pull requests are welcome — especially new provider engines,
real-world usage reports, and translations. If you find a security issue,
please read [SECURITY.md](SECURITY.md) first and don't include real
cookies, keys, or `config.json` contents in reports.

---

<div align="center">
<sub>Built by Salman · Personal-use tool · Use throwaway accounts</sub>
</div>
