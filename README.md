# Nexious PassChain

Hosted personal password vault with a zero-knowledge web client, unlimited personal devices, unified service entries, a local Electron shell, a dev browser extension, and optional Capacitor-based mobile packaging.

## What Works Now

- Hosted personal account bootstrap and login
- Master-password local unlock
- Recovery-key-only password reset flow
- Trusted device listing and revocation
- Encrypted vault CRUD for passwords, passkeys, TOTP/OTP seeds, API secrets, and secure notes
- Local-only decrypted search in the web app
- Alias-family metadata for duplicate suppression logic
- File-backed backend persistence for local development
- Optional local desktop shell (Electron) and Chrome extension shortcuts
- Browser WebAuthn passkey creation for the current site (e.g. localhost)
- Capacitor config under `frontend/` for packaging the same web app as mobile (after `npx cap add android/ios`)

## Architecture

```
PassChain/
├── apps/
│   ├── desktop/         # Electron window → local web vault
│   ├── extension/       # Chrome MV3: open vault + API ping
│   └── mobile/          # Notes → Capacitor lives under frontend/
├── backend/             # Express API for auth, devices, recovery, vault, aliases
├── frontend/            # React web vault
├── packages/
│   └── core/            # Shared contracts and alias metadata
└── docs/
```

## Local Run

**Backend env setup (required once):**

```bash
cp backend/.env.example backend/.env
```

**Secure JWT secret generate (Linux/macOS):**

```bash
openssl rand -hex 32
```

Then paste generated value in `backend/.env` under `JWT_SECRET=...`.

**Sab ek saath (API + web):** repo root se:

```bash
npm install
npm run local
```

**Desktop (Electron) bhi:** pehle `npm install` root par, phir:

```bash
npm run local:desktop
```

Ye backend + React + Electron window (`http://localhost:3000`) ek saath start karega.

**Sirf backend / frontend (alag terminals):**

```bash
cd backend && npm start
```

```bash
cd frontend && npm start
```

**Browser extension (Chrome):** `chrome://extensions` → Developer mode → Load unpacked → `apps/extension` folder select karo. Pehle API + web chalna chahiye.

**Mobile (Android, optional):** Android Studio + SDK ke baad, `frontend` folder mein:

```bash
npm run build
npx cap add android
npm run cap:sync
npm run cap:open:android
```

Emulator se host machine par API ke liye `10.0.2.2` use karo (ya same Wi‑Fi LAN IP + `REACT_APP_API_URL`).

Default local URLs:

- Web app: `http://localhost:3000`
- API: `http://localhost:5000`

## Security Notes

- Secrets are encrypted client-side before they are sent to the backend.
- Backend stores ciphertext plus minimal metadata.
- Local unlock requires the master password every session in this phase.
- Full search runs on locally decrypted data only.

## Current Limitations

- Desktop/extension/mobile helpers are for **local development**; production signing, store listing, and hardening are out of scope here.
- Passkey **registration** in the browser (WebAuthn) is supported for the **current origin** (e.g. `localhost`). Logging into arbitrary third-party RP IDs from this UI is not in scope.
- Backend persistence is **local JSON** for development, not managed production infrastructure.
