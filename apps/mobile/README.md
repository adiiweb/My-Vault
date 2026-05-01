# Nexious PassChain — Mobile

Native shell ab **`frontend/` + Capacitor** se banega (shared web app).

## Steps (Android example)

```bash
cd frontend
npm install
npm run build
npx cap add android
npm run cap:sync
npm run cap:open:android
```

Emulator se development machine par API hit karne ke liye `REACT_APP_API_URL` ko `http://10.0.2.2:5000` set karo (Android emulator), ya phone + PC same Wi‑Fi par LAN IP use karo.

iOS ke liye Xcode + `npx cap add ios` (macOS par).
