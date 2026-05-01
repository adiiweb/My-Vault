# Nexious PassChain — Chrome extension (local dev)

## Load kaise karein

1. `npm run local` se API (`5000`) + web (`3000`) chalao.
2. Chrome → `chrome://extensions` → **Developer mode** ON.
3. **Load unpacked** → is folder ko select karo: `apps/extension`.

## Kya karta hai

- **Vault kholo** — nayi tab mein `http://localhost:3000` khulta hai.
- **API check** — `http://localhost:5000/` par health JSON check (CORS extension origin allow hai).

Production build / Chrome Web Store ke liye icons aur manifest polish alag se karni hogi.
