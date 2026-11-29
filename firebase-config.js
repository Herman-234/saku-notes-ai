// SakuNotes — Firebase configuration.
//
// HOW TO FILL THIS IN (full steps in README.md, section "Setup"):
//   1. Create a Firebase project at https://console.firebase.google.com
//   2. Go to AI Services > AI Logic > Get started (pick "Gemini Developer API")
//   3. Register a Web app and copy the firebaseConfig object here.
//   4. App Check: create a reCAPTCHA v3 site key and paste it below, or set
//      appCheckDebug to true while testing from localhost (debug tokens are
//      accepted for the #BuildHybridAI submission).
//
// The Firebase config below is NOT a secret key for paid access — it is the
// public client config Firebase gives every web app. The Gemini API key
// itself stays on Google's servers and is never pasted here.

export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID",
  // measurementId is optional — leave it as-is if your project has none.
  measurementId: "YOUR_MEASUREMENT_ID",
};

// Set to true while testing from localhost to use the App Check debug
// provider. The debug token is printed to the browser console on first run —
// register it in Firebase console > Security > App Check > Apps >
// "Manage debug tokens". Keep this false on the public demo.
export const appCheckDebug = false;

// reCAPTCHA v3 site key for App Check on the public demo. Leave "" to skip
// App Check setup here — but note that the AI Logic guided setup enforces
// App Check, so AI calls will fail until a provider is configured.
export const recaptchaV3SiteKey = "";

// True once a real Firebase config has been pasted in above.
export const FIREBASE_CONFIGURED =
  firebaseConfig.apiKey !== "YOUR_API_KEY" && Boolean(firebaseConfig.apiKey);
