# Nexious PassChain Desktop (Electron)

Ye app sirf **local web vault** ko window mein kholta hai — default `http://localhost:3000`.

## Chalane ka tareeka

1. Root se: `npm install` (ek baar).
2. Backend + React chalao: `npm run local` **ya** alag terminals: `npm run start:backend` + `npm --prefix frontend start`.
3. Doosra terminal: `npm --prefix apps/desktop start` (Electron).

Ya ek command: repo root par `npm run local:desktop` (API + web + Electron).

## Custom URL

```bash
PASSCHAIN_VAULT_URL=http://127.0.0.1:3000 npm --prefix apps/desktop start
```
