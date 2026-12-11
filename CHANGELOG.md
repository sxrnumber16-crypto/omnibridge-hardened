# Changelog

All notable changes to OmniBridge are documented here.
Desktop app releases are tagged `desktop-vX.Y.Z` on
[GitHub Releases](https://github.com/sxrnumber16-crypto/omnibridge-hardened/releases).

## v1.0.1 — 2026-12-12

The "make it actually usable" release: new UI on a proper stack, one-click
account pairing, and the server-startup crash fixed at the root.

### Added
- **One-click Chrome extension pairing.** The app shows a 6-digit code;
  enter it in the **OmniBridge Connect** extension (v1.2.0), press
  Connect, then one button sends your Gemini + ChatGPT cookies. No
  DevTools, no manual cookie copying. Codes are single-use, expire in
  5 minutes, and invalidate after repeated wrong guesses.
- Extension popup redesigned for non-technical users: Bangla/English,
  live status (server running? Gemini logged in? ChatGPT logged in?),
  last-sync time, opt-in auto-sync, disconnect.
- Extension now ships with every release as
  `omnibridge-chrome-extension.zip`.
- Server-side pairing endpoints (`/admin/api/pair/start`,
  `/admin/api/pair/claim`) issuing a dedicated extension API key.
- CI now **smoke-tests the bundled server** before packaging — a broken
  sidecar fails the build instead of reaching users.

### Changed
- **Desktop UI rebuilt** with SolidJS + TypeScript + Tailwind CSS (Vite)
  inside the Tauri 2 shell — neutral ink palette, hairline borders,
  sidebar navigation, grouped-card settings rows. Bangla by default,
  English toggle.
- Wizard's account step is now pairing-first; manual cookie paste is a
  collapsed fallback. The wizard auto-detects when an account arrives.
- Server-dependent actions offer "start server and retry" instead of
  dead-end errors; failures show the actual server log tail.

### Fixed
- **Bundled server failed to start** ("The server is not running"): the
  PyInstaller sidecar used uvicorn's string import (`"app.main:app"`),
  which cannot find the app package inside the bundle. The launcher now
  imports the ASGI app object directly.
- Sidecar stdout/stderr are captured to `omnibridge-server.log` in the
  app-data folder instead of being discarded.
- PyInstaller collection flags expanded (`curl_cffi`, `uvicorn`,
  `cryptography`, `pydantic_core`).

## v1.0.0 — 2026-12-12

First desktop release.

### Added
- **Windows desktop app** (Tauri 2): first-run wizard (admin password →
  Gemini cookie guide → API key), dashboard with server start/stop,
  account list, API key creation, Bangla/English UI, system tray
  (close-to-tray, auto-start server when configured).
- Bundled FastAPI server as a PyInstaller sidecar; data in the per-user
  app-data folder.
- GitHub Actions Windows build producing `.exe` (NSIS) and `.msi`
  installers on `desktop-v*` tags.

### Security hardening (vs upstream)
- Chrome extension defaults fixed: it previously sent Gemini/ChatGPT
  cookies to the upstream author's server by default. Now localhost-only,
  no hardcoded key, auto-sync off by default.
- Removed seeded default API keys; server refuses to start without a
  strong `ADMIN_PASSWORD` (12+ chars) and `ADMIN_SECRET_KEY` (32+ chars).
- Account credentials Fernet-encrypted at rest in SQLite.
- `/google/*` proxy now requires a valid API key.
- Server binds `127.0.0.1` by default; CORS restricted to local origins;
  Docker Compose publishes on localhost only.
- Author server URLs and promotion removed from UI and deploy examples.
  See `HARDENED.md` for the full list.

### Known issues in v1.0.0
- Bundled server could fail to start on some machines with no visible
  error (fixed in v1.0.1).
- Installer is unsigned — Windows SmartScreen warning on first run.
