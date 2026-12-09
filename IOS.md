# Trade Pursuit on iPhone

There are two ways to run it. Both use the same account and data.

## A. Home Screen app (no Mac needed)
1. On the iPhone, open your Trade Pursuit site (the Vercel address) in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**. Open it from the new icon.
3. Go to **To-do** → **Enable reminders** → **Allow**. Reminders with a time now arrive on the lock screen, even with the app closed (iOS 16.4+).

For reminders the server needs VAPID keys (see the server README) and must be awake at reminder time. On Render's free plan, point a free uptime pinger (for example cron-job.org) at `https://<your-api>.onrender.com/api/health` every 10 minutes. A reminder missed while the server slept is still sent if it wakes within 15 minutes.

Apple Health needs option B.

## B. Native app built with Xcode (Apple Health + reminders scheduled on the phone)

The iPhone app is this same React app inside a native iOS shell ([Capacitor](https://capacitorjs.com)). Every page works on the web and on the phone; the phone adds **Apple Health** (steps, walking distance, active energy, weight) and **reminder notifications** that arrive even when the app is closed.

## What you need
- Your Mac with **Xcode 27** or newer (Capacitor 9 needs it) and **Node.js 24+** (`node -v`).
- An Apple ID. A free account can install the app on your own iPhone for 7 days at a time. The **Apple Developer Program** ($99/year) gives you year-long installs and TestFlight.
- Your iPhone, with **Developer Mode** on (Settings → Privacy & Security → Developer Mode).

## First build
```bash
git clone https://github.com/hari1538radha/trade-pursuit-client
cd trade-pursuit-client
npm install
echo "VITE_API_URL=https://<your-api>.onrender.com" > .env.production.local   # same URL as on Vercel
npm run ios          # builds the web app, copies it into ios/, opens Xcode
```
In Xcode:
1. Select the **App** target → **Signing & Capabilities** → pick your Team (your Apple ID).
2. Click **+ Capability** → **HealthKit** (the entitlement file is already there; this links it to your team). If Xcode says your Personal Team doesn't support HealthKit, either join the Developer Program or delete the HealthKit capability for now: everything else works, and you can type steps and active calories on the Body page.
3. If the bundle id `com.tradepursuit.app` is taken, change it to something like `com.ak.tradepursuit`.
4. Plug in the iPhone, choose it at the top, press **Run** (▶).
5. The first time, on the iPhone: Settings → General → VPN & Device Management → trust your developer certificate.

## After you change code
```bash
npm run ios:sync     # rebuild and copy into the iOS project, then press Run in Xcode
```

## Server
The API already accepts requests from the app (`capacitor://localhost`). For the AI food log and coach review, add on Render:
- `GEMINI_API_KEY` from https://aistudio.google.com/apikey
- `GEMINI_MODEL` only if you want a different model (default `gemini-3.8-flash`)

## Apple Health
Open **Body** → **Apple Health**. iOS asks once which data to share; allow Steps, Walking + Running Distance, Active Energy and Weight. Nothing is written to Apple Health. To change access later: iPhone Settings → Health → Data Access & Devices → Trade Pursuit.

## Reminders
Turn on **Remind me** on a to-do with a time. iOS asks for permission the first time. Repeating to-dos repeat on the phone too. iOS keeps at most 64 scheduled reminders per app; the app schedules the next 60.
