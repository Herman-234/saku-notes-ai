# SakuNotes ✎

**Pocket notes, supercharged by hybrid AI.**

Paste a note → **Summarize** it, **Simplify** it, or **Translate** it (Indonesian ↔ English).
Every answer carries a badge that shows exactly which engine answered:
**On-device · Gemini Nano** or **Cloud · Gemini Flash**.

Built for **#BuildHybridAI 2026** — a Google / Firebase hackathon on Devpost
($30,000 in cash prizes).
Live demo: **https://herman-234.github.io/saku-notes-ai/**
Devpost: **https://firebasehybridaihackathon.devpost.com/**

## Why this is a hybrid-AI app

On-device models are fast, private and free — but they are not on every
device. SakuNotes uses the **Firebase AI Logic Hybrid Inference SDK** so the
same code path runs on-device when a local model is available and falls back
to the cloud when it is not:

```js
import { initializeApp } from "firebase/app";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai";

const firebaseApp = initializeApp(firebaseConfig);
const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });

// PREFER_ON_DEVICE: on-device model if available, else fall back to cloud.
const model = getGenerativeModel(ai, {
  mode: InferenceMode.PREFER_ON_DEVICE,
  inCloudParams: { model: "gemini-2.5-flash", generationConfig: { maxOutputTokens: 600 } },
  onDeviceParams: {
    createOptions: {
      expectedInputs: [{ type: "text", languages: ["en", "id"] }],
      expectedOutputs: [{ type: "text", languages: ["en", "id"] }],
      initialPrompts: [{ role: "system", content: [{ type: "text", value: "You are SakuNotes…" }] }],
    },
  },
});

const result = await model.generateContent(prompt);
result.response.text();           // the answer
result.response.inferenceSource;  // "ON_DEVICE" or "IN_CLOUD" (JS SDK v12.5.0+)
```

Notes from the official docs
([get started](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started),
[configuration](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options)):

- `getGenerativeModel` must be called **after / on a user interaction** (a
  button click) — SakuNotes creates the model lazily inside the click handler.
- On-device inference uses **Chrome's Prompt API (Gemini Nano 4)** and works
  on **Chrome on desktop, v139+**. On-device supports single-turn text
  generation only (no chat) — which is exactly what SakuNotes does.
- The default cloud fallback model is `gemini-3.5-flash-lite` (JS SDK
  v13.0.0+); SakuNotes pins `gemini-2.5-flash` explicitly so behaviour is
  identical on the v12.5.0 SDK it loads from the CDN.
- **Firebase AI Logic requires App Check; debug tokens are accepted in
  submissions** (per the hackathon rules).

## Features

- 3 actions: **Summarize** (3 bullet points), **Simplify** (plain language),
  **Translate** (ID ↔ EN, direction toggle).
- Engine badge on every answer — honest about where the inference ran.
- Offline indicator — on-device mode keeps working in Chrome desktop
  without internet; cloud mode needs a connection.
- History saved in `localStorage` (on-device only, nothing leaves the browser).
- Mobile-first, single page, no build step — plain HTML/CSS/JS, hosted on
  GitHub Pages.

## Setup

The app ships with placeholder values in `firebase-config.js`. It detects
the empty config and shows a friendly setup banner instead of crashing.
To turn the AI on:

1. **Create a Firebase project** — https://console.firebase.google.com
   (no Google Analytics needed for AI Logic).
2. **Enable AI Logic** — in the console go to **AI Services > AI Logic**,
   click **Get started**. The guided workflow enables the required APIs.
   When asked for a "Gemini API provider", pick **Gemini Developer API**
   (free tier, no billing). The workflow automatically **enforces Firebase
   App Check for AI Logic**.
3. **Register a Web app** in the same workflow (or Project settings > Your
   apps > Web) and copy the `firebaseConfig` object into
   `firebase-config.js`.
4. **App Check — pick one:**
   - **Public demo:** create a **reCAPTCHA Enterprise (Fraud Defense)**
     site key (Google Cloud console > Security > Fraud Defense > Keys),
     register it for your web app in Firebase console > Security > App
     Check > Apps, and paste the site key as
     `recaptchaEnterpriseSiteKey` in `firebase-config.js`.
   - **Local testing:** set `appCheckDebug = true` in `firebase-config.js`.
     On first run the browser console prints an App Check debug token —
     register it in Firebase console > **Security > App Check > Apps >
     Manage debug tokens**. (Debug tokens are accepted for the hackathon
     submission.)
5. **On-device mode (optional, Chrome desktop only):**
   - Update Chrome to v139+, then enable
     `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` and
     restart.
   - Optionally pre-download the model: open DevTools console and run
     `await LanguageModel.availability()` — it should read `available`,
     `downloading` or `downloadable`.
   - For end users on the public demo, enroll in the **Chrome Prompt API
     Origin Trial** and add the token as
     `<meta http-equiv="origin-trial" content="TOKEN">` in `index.html`.
     Without it, the app still works — it falls back to the cloud.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

(Plain `file://` will not work — ES modules need HTTP.)

## Submission checklist (Devpost)

- [x] Working web app built with Firebase AI Logic (hybrid inference)
- [x] Public repo with open-source license (MIT) and Firebase AI Logic
      imported **and actually called at runtime** (`app.js`)
- [x] Hosted demo URL (GitHub Pages)
- [ ] Demo video (≤ 3 min, public on YouTube) — to be recorded
- [ ] Text description on the Devpost submission form
- [ ] Platform selected: **Web (Chrome)**

## License

MIT — see [LICENSE](LICENSE).
