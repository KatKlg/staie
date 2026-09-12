# staie

A private, modern communication canvas for the people that matter — couples, friends, family, co-workers, or anyone who wants to understand each other better.

staie is not a therapy app and not a standard messenger. It is a social-communication workspace: themed spaces for music, life updates, photos, thoughts, rants, and deeper conversations, with a quiet AI assistant that helps the interaction without taking it over.

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   Fill in your Gemini API key. The Firebase web config lives in `src/lib/firebase.js` (it is a public identifier, not a secret).

3. **Run the dev server**
   ```bash
   npm run dev
   ```

4. **Build for production**
   ```bash
   npm run build
   ```

5. **Set up Firebase**
   In the Firebase console (project `getstaie`), enable Authentication (Email/Password), Firestore Database, and Storage. All are available on the free Spark plan.

## Project Structure

```
src/
  components/     — React UI components
  hooks/          — Custom React hooks
  stores/         — Zustand state management
  agents/         — AI agent prompts (treat as code)
  lib/            — API clients and utilities
  types/          — TypeScript definitions
capacitor.config.json   — Mobile wrapper config (iOS/Android)
database-schema.sql     — legacy Postgres schema (reference only, pre-Firebase)
```

## Architecture

- **Frontend:** React + Vite + Tailwind CSS
- **State:** Zustand
- **Backend:** Firebase (Auth, Firestore, Storage)
- **AI:** Gemini API (no model training needed)

## Multi-Agent System

| Agent | Role |
|-------|------|
| The Listener | Identifies emotion, need, fear, request |
| The staie | Neutral translation between perspectives |
| The Curiosity Coach | Generates deepening questions |
| The Pattern Detector | Identifies recurring interaction loops |

## North Star Principle

> The AI should never replace the conversation. It should only increase the probability that the next human message creates more understanding than the last one.

## Why voice recording may not work in the browser

staie uses the browser's built-in `MediaRecorder` and `getUserMedia` APIs to record voice notes. These work only when:

- The page is served over **HTTPS** or **localhost**.
- The user explicitly grants **microphone permission**.
- The browser and device support the API.

Apps like WhatsApp and Viber do not rely on browser APIs for voice. They are native apps that use the platform's own audio recording APIs, which is why they work reliably on every device.

To get the same reliability for staie, wrap the web build in a native app.

## Native wrappers (recommended for production)

### Mobile: Capacitor

Capacitor wraps the Vite build into iOS and Android apps and gives you native audio, camera, and file-system plugins.

```bash
# Install Capacitor (only needed once)
npm install @capacitor/core @capacitor/cli
npx cap init staie app.staie --web-dir dist

# Add platforms
npm install @capacitor/ios @capacitor/android
npx cap add ios
npx cap add android

# Build and sync
npm run build
npx cap sync

# For native audio recording, also install:
npm install @capacitor-community/mic-recorder-to-mp3
# or use the native microphone + filesystem plugins.
```

Open the native projects in Xcode / Android Studio to test on device:

```bash
npx cap open ios
npx cap open android
```

### Desktop: Tauri (or Electron)

Tauri wraps the same web build into a small Windows, macOS, and Linux app.

```bash
# Install Tauri (only needed once)
npm install --save-dev @tauri-apps/cli

# Initialize Tauri
npx tauri init

# Build and run
npx tauri dev
npx tauri build
```

For voice recording on desktop, Tauri can call the OS microphone APIs through a Rust sidecar or use the WebRTC API, which is more reliable in a Tauri WebView than in a mobile browser.

### Recommended path

1. Finish the web prototype in the browser.
2. Wrap it with Capacitor for iOS/Android so voice, camera, and media work natively.
3. Add Tauri for desktop.
4. Keep the web build available for quick sharing and onboarding.

## Voice recording: what to test

If you are testing in a browser and voice recording is silent:

- Check that the URL starts with `https://` or `http://localhost`.
- Check the browser's site permissions and allow microphone access.
- Try the fallback audio file upload button if the browser blocks recording.

For a real-world app, plan to move recording to native code inside Capacitor/Tauri.

## Deploying the web app

```bash
npm run build
```

Upload the `dist/` folder to Vercel, Netlify, or any static host. The web build is also the input for Capacitor and Tauri.
