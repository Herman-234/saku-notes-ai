// SakuNotes — Firebase configuration.
//
// HOW TO FILL THIS IN (full steps in README.md, section "Setup"):
//   1. Create a Firebase project at https://console.firebase.google.com
//   2. Go to AI Services > AI Logic > Get started (pick "Gemini Developer API")
//   3. Register a Web app and copy the firebaseConfig object here.
//   4. App Check: create a reCAPTCHA Enterprise (Fraud Defense) site key
//      and paste it below, or set appCheckDebug to true while testing
//      from localhost (debug tokens are accepted for the #BuildHybridAI
//      submission).
//
// The Firebase config below is NOT a secret key for paid access — it is the
// public client config Firebase gives every web app. The Gemini API key
// itself stays on Google's servers and is never pasted here.

export const firebaseConfig = {
  apiKey: "AIzaSyDoH_zNXlSOSVYKAEytDQv63mW_W8Rg4s4",
  authDomain: "sakunotes-8aea1.firebaseapp.com",
  projectId: "sakunotes-8aea1",
  storageBucket: "sakunotes-8aea1.firebasestorage.app",
  messagingSenderId: "895170366724",
  appId: "1:895170366724:web:9ddbf4c053662dcf3b9451",
  measurementId: "G-409QC53G2X",
};

// Set to true while testing from localhost to use the App Check debug
// provider. The debug token is printed to the browser console on first run —
// register it in Firebase console > Security > App Check > Apps >
// "Manage debug tokens". Keep this false on the public demo.
export const appCheckDebug = false;

// reCAPTCHA Enterprise (Fraud Defense) site key for App Check on the
// public demo. This is a SITE key (starts with 6L...) — it is meant to be
// embedded in a public web page, it is NOT a secret key. Leave "" to skip
// App Check setup here — but note that the AI Logic guided setup enforces
// App Check, so AI calls will fail until a provider is configured.
export const recaptchaEnterpriseSiteKey =
  "6LcX2TcuAAAAAKcGNY18OZDSLzPrE5014hfPfG8g";

// True once a real Firebase config has been pasted in above.
export const FIREBASE_CONFIGURED =
  firebaseConfig.apiKey !== "YOUR_API_KEY" && Boolean(firebaseConfig.apiKey);
