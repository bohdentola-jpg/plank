# Sip 💧 — hydration, with attitude

Sip is a water-tracking app with a mascot, **Dewey**, who takes your hydration a little too personally.
It runs on phones and computers, installs as a full-screen app with its own icon, and works offline.
It's plain HTML/CSS/JavaScript with no build step, so the `sip/` folder *is* the app.

- **Launch "floosh":** a wave of water sweeps across the screen, the logo pops, then the water drains away to reveal the app.
- **Apple-style sign-in:** one field at a time. Dewey's eyes follow your email as you type, and he closes them while you type your password.
- **Onboarding:**
  - Height: Dewey grows as you drag a ruler.
  - Weight: Dewey stands on a bathroom scale with a glowing display.
  - A short routine quiz: job, workouts, climate, diet, caffeine, alcohol and more.
  - Your result: a **min–max daily range** and a recommended goal, with a breakdown of where it comes from.
- **Today:** a real-time **3D bottle** that fills as you drink. You can spin it and the water sloshes.
  - Logging: one-tap cups, a custom drink sheet with drink types (coffee counts as 80%, and so on), undo, and edit.
  - Progress: a pace marker and a healthy-range meter.
- **Dewey's moods:** happy, worried, angry, furious, asleep. You choose how strict he is: *Chill*, *Persistent*, or *Unhinged*. If you fall far behind, he stages an intervention.
- **Trends:** weekly bars, a monthly droplet calendar, your drinking rhythm, all-time totals, and 12 achievements.
- **Friends & League:**
  - Invite codes and share links.
  - "Splash" a friend who's slacking.
  - Weekly Duolingo-style leagues: Puddle → Stream → River → Lake → Ocean, with promotion and demotion zones.
- **You:**
  - Customize your Dewey avatar.
  - Customize the bottle cap and liquid; some options unlock with streaks.
  - Theme (auto, light, dark), 6 accent colors, ml or oz, sounds, haptics, data export.

---

## 1. Put it online with Netlify (about 2 minutes)

**Easiest:** use the ready-made **`Sip-for-Netlify.zip`** in the root of this repo.

1. Download `Sip-for-Netlify.zip` from GitHub: open the file and click **Download raw file**.
2. Unzip it.
3. Go to **https://app.netlify.com/drop**.
4. Drag the **unzipped folder** onto the page. Dropping the .zip itself also works, but the folder is the safer route.
5. Netlify gives you a live `https://something.netlify.app` link. Rename it in **Site configuration → Change site name**.

**To update later without changing the link:**

1. Rebuild the zip (see below).
2. In Netlify, open your site → **Deploys**.
3. Drag the new folder onto the drop area there.

**Or connect the GitHub repo** so Netlify redeploys on every push:

1. Netlify → **Add new project → Import from Git** → pick this repo.
2. Set **Publish directory** to `sip`.
3. Leave the **build command** empty.

**Rebuilding the zip after changes:**

```bash
bash tools/sip/build-zip.sh
```

This also stamps a new version into the service worker, so people who already installed Sip get the update.

## 2. Make it a real full-screen app (not a web page)

Sip is a *Progressive Web App*. Once installed it opens full-screen with no browser bars, has its own icon and launch screen, and works offline.

| Device | How to install |
| --- | --- |
| **iPhone / iPad** | Open the link in **Safari** → tap **Share** → **Add to Home Screen** → **Add**. |
| **Android** | Open in **Chrome** → tap **Install app** (or menu ⋮ → *Add to Home screen*). |
| **Mac / Windows / Chromebook** | Open in **Chrome or Edge** → click the **Install** icon at the right of the address bar. Sip gets its own window and Dock/taskbar icon. On a Mac with Safari: **File → Add to Dock**. |

The app shows these steps itself: a "Get the full-screen app" card on Today, and **You → Install Sip**.
On an Android phone, long-pressing the installed icon gives quick shortcuts: **+ Glass** and **+ Bottle**.

## 3. Reminders and Dewey's threats

- **Notifications:** turn them on in onboarding or **You → Reminders**. Dewey nudges you when you fall behind, based on your strictness level.
  - On iPhone this only works once Sip is added to the Home Screen (iOS 16.4 or later).
  - The app icon shows a badge with the number of glasses left today.
- **Lock-screen reminders (work even when Sip is closed):** **You → Lock-screen reminders** downloads a calendar file of Dewey's messages, scheduled across your waking hours. Add it to your calendar and they pop up every day.
- **Why both?** A website can't wake your phone when it's closed unless there's a push server or a native app. The calendar trick covers that gap until the App Store version, which can schedule real local notifications.

## 4. What's real and what's a preview

- **Your data:** accounts, drinks, goals, streaks and settings are real. They're stored privately on the device (in the browser's local storage), and passwords are hashed.
  - Because nothing syncs yet, an account made on your phone won't appear on your computer.
  - **You → Export my data** downloads everything as JSON.
- **The community is simulated:**
  - The other people in *People on Sip*, your friends' progress, and League rivals are a cast of 40 simulated sippers. Their days progress realistically with the clock.
  - The app labels this as a **Preview**.
  - Your own League points are real. Invite links and codes are real, but friends on other devices can't show up until there's a backend.
  - Everything social goes through one file, `sip/js/cloud.js`. Adding real accounts and friends later (Supabase, Firebase or CloudKit) means re-implementing that file plus the sign-in calls in `sip/js/store.js`.
- **Apple Health** can only be used by native iPhone apps, so it's shown as *Coming soon* in **You → Connections**.

## 5. Later: the App Store

The app was built to be wrapped with **[Capacitor](https://capacitorjs.com)**, which puts this exact web app inside a native iOS/Android shell. Steps:

1. Join the Apple Developer Program ($99/year) and install Xcode on a Mac.
2. In a new folder next to this repo, set up Capacitor:
   ```bash
   npm init -y
   npm i @capacitor/core @capacitor/cli @capacitor/ios
   npx cap init Sip com.yourname.sip --web-dir ../plank/sip
   npx cap add ios
   npx cap open ios   # then press ▶ in Xcode
   ```
3. Add native superpowers, each replacing one small web module:
   - `@capacitor/local-notifications`: real scheduled reminders, even when the app is closed. Swap it into `sip/js/notify.js`.
   - A HealthKit plugin (for example `@perfood/capacitor-healthkit`): write water to Apple Health and read weight and workouts.
   - `@capacitor/haptics`: native haptics (Sip already fakes them on iOS).
   - **Live Activities:** an ActivityKit widget extension written in Swift in Xcode, showing today's bottle on the Lock Screen and Dynamic Island.
4. App Store icon: `tools/sip/app-store-icon-1024.png`.

## Project layout

```
sip/                      ← the whole app (this is what you deploy)
  index.html              icons, iOS launch screens, manifest link
  manifest.webmanifest    install metadata (name, icons, shortcuts)
  sw.js                   service worker: offline + notification taps
  _headers                Netlify caching headers
  css/app.css             design system (colors, type, springs, components)
  css/screens.css         per-screen styles
  js/main.js              boot: session, splash, service worker
  js/app.js               root + tab shell
  js/store.js             accounts, data, streaks, achievements
  js/hydration.js         the water formula, pace, and mood logic
  js/dewey.js             the mascot (SVG) and everything he says
  js/bottle3d.js          the 3D bottle (three.js)
  js/splash.js            the launch floosh
  js/cloud.js             social layer (simulated for now)
  js/notify.js            notifications, badge, calendar reminders
  js/screens/*.js         auth, onboarding, home, trends, social, profile
  vendor/                 Preact + htm, three.js (bundled, no CDN needed)
tools/sip/                icon generator, zip builder, end-to-end tests
```

**Run it locally:**

```bash
cd sip && python3 -m http.server 8080
```

Then open http://localhost:8080. It needs `http://`; opening the file directly won't work.

**Tests** (Playwright):

```bash
node tools/sip/smoke.mjs out
node tools/sip/smoke2.mjs out
```

These walk through sign-up, onboarding, logging and every tab, and screenshot each step.

*Water estimates blend body-size formulas (~33 ml/kg and ~1.5 L/m² of body surface) with activity, climate, diet and caffeine adjustments. They're guidance, not medical advice.*
