# ONE | Aayirathil Oruvan — Live Quiz Show Suite

Real-time, broadcast-grade quiz show platform built for **ONE | Aayirathil Oruvan** (Jesus Youth Kerala — 1,000 leaders, 6 finalist teams, up to 2 contestant phones per team).

Runs identically **offline on a local stage Wi-Fi router** or **permanently deployed in the cloud** (Render, Railway, or Docker) with public-URL-aware QR onboarding.

---

## Views & Routes

| Route | Purpose | Audience |
| --- | --- | --- |
| `/` | Broadcast Launcher + Live QR Code | Stage setup / Tech crew |
| `/display` | 16:9 Stage LED & Auditorium Display (zero spoilers) | 1,000-person auditorium |
| `/admin` | Password-protected Quizmaster Control Console | Host / Producer |
| `/play` | Mobile Buzzer & Hot Seat Lifeline Console (max 2 devices/team) | 6 Finalist Teams |

### Default Credentials (First Boot)

- **Admin Password:** `one2026` (override via `ADMIN_PASSWORD` env var or in Admin → Settings)
- **Room PIN (4 digits):** `1000` (override via `ROOM_PIN` env var or in Admin → Settings)

> Once `show-state.json` is saved, settings persist across restarts; `ADMIN_PASSWORD` and `ROOM_PIN` seed the initial state on first boot when no `show-state.json` exists yet.

---

## Quick Start — Local Stage Wi-Fi Runbook

1. **Install dependencies (root + client):**
   ```bash
   npm run install:all
   ```
2. **Build & run production server:**
   ```bash
   npm run build
   npm start
   ```
   *(For local hot-reload development, use `npm run dev`.)*
3. **Connect the stage laptop and contestant phones to the same local Wi-Fi router.**
4. Open `http://localhost:3000`:
   - Open `/display` on the stage projector / LED wall (press `F11` for fullscreen and click **Stage SFX** once to unlock browser audio).
   - Open `/admin` on the Quizmaster laptop and log in with `one2026`.
   - Have each of the 6 teams scan the LAN QR code (from `/` or Admin → **LAN Join & QR**) to open `/play`, pick their team, and enter PIN `1000`.

---

## Permanent Cloud Deployment

> **Single-Instance Requirement:** Because buzzer timestamps (`process.hrtime.bigint()`), timers, and connected device slots live in one authoritative Node.js `GameEngine`, always run **1 instance / replica** (`numInstances: 1` / `numReplicas: 1`) with a mounted persistent volume for `DATA_DIR`.

### Option 1: Deploy to Render (Free Tier Blueprint — No Credit Card Required)

This repository includes a ready-to-use [`render.yaml`](./render.yaml) configured for Render's **100% Free tier**:

1. Push this repository to GitHub / GitLab.
2. In Render, click **New → Blueprint** and select the repository, then click **Apply**.
3. Render automatically configures:
   - Docker build from `./Dockerfile`
   - Free Web Service (`plan: free`, `numInstances: 1`) for Socket.IO consistency
   - Health check at `/api/health`
   - Default `ROOM_PIN=1000` and `ADMIN_PASSWORD=one2026` (change anytime in `/admin` → Settings or Render Environment Variables)
4. Once live, open `https://<your-app>.onrender.com` — `/api/network-info` automatically detects the public HTTPS hostname via proxy headers so QR codes immediately point to `https://<your-app>.onrender.com/play`.

> **Render Free Tier Notes:**
> - **Stay Awake:** Active WebSocket connections (having `/admin`, `/display`, or `/play` open) keep the service awake throughout the entire show.
> - **Backups:** Free tier container storage (`/data`) resets on redeploy or sleep. Always click **Admin → Settings & Backup → Export JSON** after editing questions so you can re-import in 1 click if needed.
> - **Optional Persistent Disk:** If you want automatic persistence across redeploys without exporting, upgrade to Render `starter` and attach a disk mounted at `/var/data` with `DATA_DIR=/var/data`.

### Option 2: Deploy to Railway

This repository includes [`railway.json`](./railway.json):

1. In Railway, click **New Project → Deploy from GitHub Repo**.
2. Add a **Volume** mounted at `/data` (matches the Dockerfile default `DATA_DIR=/data`).
3. Set environment variables in Railway:
   - `ADMIN_PASSWORD` = your strong show password
   - `ROOM_PIN` = 4-digit team join PIN (e.g. `1000`)
   - *(Optional)* `PUBLIC_URL` = `https://<your-domain>.up.railway.app`
4. Generate a public domain in Railway Networking; health checks verify `/api/health` automatically.

### Option 3: Self-Hosted Docker

```bash
docker build -t one-aayirathil-oruvan .

docker run -d \
  --name one-quiz \
  -p 3000:3000 \
  -v one-quiz-data:/data \
  -e ADMIN_PASSWORD=your-secret-password \
  -e ROOM_PIN=1000 \
  -e PUBLIC_URL=https://quiz.yourdomain.org \
  --restart unless-stopped \
  one-aayirathil-oruvan
```

---

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP & WebSocket listen port |
| `DATA_DIR` | `./data` (`/data` in Docker, `/var/data` on Render) | Directory for atomic `show-state.json` and `media/` uploads |
| `PUBLIC_URL` | *(auto-detected)* | Explicit public base URL (e.g. `https://quiz.example.com`) used for QR codes and `/api/network-info`. When unset, public `X-Forwarded-Proto`/`X-Forwarded-Host` headers are used automatically, falling back to local LAN IPv4 on local Wi-Fi. |
| `ADMIN_PASSWORD` | `one2026` | Initial Quizmaster password seeded when no `show-state.json` exists yet |
| `ROOM_PIN` | `1000` | Initial 4-digit player PIN seeded when no `show-state.json` exists yet |

---

## Quizmaster Keyboard Shortcuts (`/admin`)

*(Disabled automatically while typing in inputs, textareas, or selects.)*

- **`Space`** — Arm / Lock Buzzer (in Buzzer mode) or Start / Pause Timer
- **`Enter`** — Reveal Answer for active question
- **`P`** — Pass to 2nd Fastest Buzzer (locks out current team, promotes next in queue)
- **`C`** — Mark Active Team Correct (`+10` / question points + chime)
- **`W`** — Mark Active Team Wrong (`-5` / question penalty + buzz)

---

## Pre-Show Checklist & Backup

1. **Test Malayalam & Media:** Push a Malayalam Unicode sample question and any uploaded image/audio/video cues to `/display` before doors open.
2. **Unlock Stage Audio:** Click the **Stage SFX** button on `/display` (and optionally enable local audio on `/admin`) to test `buzzer`, `correct`, `wrong`, `lifeline`, and `fanfare`.
3. **Export Full Show Backup:** Before the live finale, go to **Admin → Settings & Backup → Export JSON** (`GET /api/state/export`) and save a copy to a USB drive / laptop. You can restore the entire show — teams, scores, lifelines, settings, and all 3 question banks — at any time via **Import JSON** (`POST /api/state/import`).

---

## Development & Tests

```bash
npm test         # Run Vitest unit test suite
npm run build    # Build client/dist + TypeScript check server
npm run dev      # Run Express server + Vite dev server concurrently
```
