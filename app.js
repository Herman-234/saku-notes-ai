// SakuNotes — pocket notes supercharged by Firebase AI Logic hybrid inference.
//
// HOW THE AI WORKS (exact API, from https://firebase.google.com/docs/ai-logic):
//   import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode }
//     from "firebase/ai";
//   const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
//   const model = getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE, ... });
//   const result = await model.generateContent(prompt);
//   result.response.text()              -> the answer
//   result.response.inferenceSource     -> "ON_DEVICE" or "IN_CLOUD" (JS SDK v12.5.0+)
//
// PREFER_ON_DEVICE means: run on the on-device model (Gemini Nano 4, via
// Chrome's Prompt API) when it is available, and fall back seamlessly to the
// cloud-hosted model (Gemini Flash) when it is not. getGenerativeModel must be
// called after / on a user interaction — so we create the model lazily inside
// the button click handler, exactly as the docs require.
//
// All AI calls go through Firebase AI Logic. No other model API is called.
//
// Firebase is loaded with dynamic import() so the page UI (history, offline
// indicator, setup banner) still works even if the CDN is unreachable.

import {
  firebaseConfig,
  appCheckDebug,
  recaptchaEnterpriseSiteKey,
  FIREBASE_CONFIGURED,
} from "./firebase-config.js";

const FIREBASE_CDN = "https://www.gstatic.com/firebasejs/12.5.0";

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const els = {
  note: $("note"),
  charCount: $("char-count"),
  sampleBtn: $("sample-btn"),
  clearBtn: $("clear-btn"),
  summarizeBtn: $("btn-summarize"),
  simplifyBtn: $("btn-simplify"),
  translateBtn: $("btn-translate"),
  aiPill: $("ai-pill"),
  netPill: $("net-pill"),
  setupBanner: $("setup-banner"),
  status: $("status"),
  resultCard: $("result-card"),
  resultBadge: $("result-badge"),
  resultText: $("result-text"),
  copyBtn: $("copy-btn"),
  historyList: $("history-list"),
  historyEmpty: $("history-empty"),
  historyClear: $("history-clear"),
};

const HISTORY_KEY = "sakunotes-history-v1";
const HISTORY_MAX = 20;

// ---------------------------------------------------------------------------
// Firebase / AI state
// ---------------------------------------------------------------------------
let firebaseModules = null; // { initializeApp, initializeAppCheck, ReCaptchaEnterpriseProvider, getAI, getGenerativeModel, GoogleAIBackend, InferenceMode }
let firebaseApp = null;
let ai = null;
let aiReady = false;

function setAiPill(text, kind) {
  els.aiPill.textContent = text;
  els.aiPill.dataset.kind = kind; // "off" | "ready" | "busy" | "error"
}

function setStatus(text) {
  els.status.textContent = text;
}

async function loadFirebase() {
  if (firebaseModules) return firebaseModules;
  const [appMod, checkMod, aiMod] = await Promise.all([
    import(`${FIREBASE_CDN}/firebase-app.js`),
    import(`${FIREBASE_CDN}/firebase-app-check.js`),
    import(`${FIREBASE_CDN}/firebase-ai.js`),
  ]);
  firebaseModules = { ...appMod, ...checkMod, ...aiMod };
  return firebaseModules;
}

async function initFirebase() {
  if (!FIREBASE_CONFIGURED) {
    setAiPill("AI: not configured", "off");
    els.setupBanner.hidden = false;
    setStatus(
      "Paste your Firebase config into firebase-config.js to turn the AI on — see Setup in the README."
    );
    return;
  }
  try {
    const fb = await loadFirebase();
    firebaseApp = fb.initializeApp(firebaseConfig);

    // App Check is enforced for AI Logic by the console guided setup.
    // Debug provider (localhost testing) or reCAPTCHA Enterprise
    // (Fraud Defense, public demo).
    if (appCheckDebug) {
      self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }
    if (recaptchaEnterpriseSiteKey) {
      fb.initializeAppCheck(firebaseApp, {
        provider: new fb.ReCaptchaEnterpriseProvider(
          recaptchaEnterpriseSiteKey
        ),
        isTokenAutoRefreshEnabled: true,
      });
    } else if (appCheckDebug) {
      fb.initializeAppCheck(firebaseApp);
    }

    // Gemini Developer API backend (free tier, no billing needed).
    ai = fb.getAI(firebaseApp, { backend: new fb.GoogleAIBackend() });
    aiReady = true;
    setAiPill("AI: ready — hybrid", "ready");
    setStatus(
      "Ready. Type or paste a note, then pick an action. On-device first, cloud fallback."
    );
  } catch (err) {
    console.error("[SakuNotes] Firebase init failed:", err);
    setAiPill("AI: setup error", "error");
    setStatus(
      "Firebase could not start (" +
        (err && err.message ? err.message : err) +
        "). Check firebase-config.js and your connection."
    );
  }
}

// Cloud models tried in order when the primary is busy. gemini-3.8-flash is
// the current main Flash model, but it returns 503 "Deadline expired" when
// overloaded (seen live 29 Nov 2026 on all three actions); gemini-3.6-flash
// and gemini-3.5-flash-lite are the older Flash models the Firebase docs
// still list, and other apps fall back to them the same way.
const CLOUD_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
];
const modelByCloud = {};

// Lazily create the GenerativeModel on the user's click (required by the
// hybrid inference docs for inferenceMode to apply). One instance per cloud
// model name, cached so a retry reuses the same instance.
async function getModel(cloudModel) {
  if (modelByCloud[cloudModel]) return modelByCloud[cloudModel];
  const fb = await loadFirebase();
  const created = fb.getGenerativeModel(ai, {
    mode: fb.InferenceMode.PREFER_ON_DEVICE,
    // Explicit cloud fallback model. gemini-2.5-flash was pinned originally,
    // but the live API returns 404 for new projects as of 29 Nov 2026
    // ("no longer available to new users") and recommends gemini-3.8-flash.
    inCloudParams: {
      model: cloudModel,
      generationConfig: { maxOutputTokens: 600 },
    },
    // On-device (Gemini Nano 4 via Chrome Prompt API) configuration.
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: "text", languages: ["en", "id"] }],
        expectedOutputs: [{ type: "text", languages: ["en", "id"] }],
        initialPrompts: [
          {
            role: "system",
            content: [
              {
                type: "text",
                value:
                  "You are SakuNotes, a concise pocket-notes assistant. Keep answers short and plain. Answer in the same language as the request unless asked to translate.",
              },
            ],
          },
        ],
      },
    },
  });
  modelByCloud[cloudModel] = created;
  return created;
}

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------
function buildPrompt(kind, text) {
  if (kind === "summarize") {
    return (
      "Summarize the following note in 3 short bullet points. " +
      "Keep the key facts and numbers.\n\nNote:\n" +
      text
    );
  }
  if (kind === "simplify") {
    return (
      "Rewrite the following text in simple, plain language that a 12-year-old " +
      "can understand. Keep all the facts, drop the jargon.\n\nText:\n" +
      text
    );
  }
  // translate
  const dir = document.querySelector(
    'input[name="translate-dir"]:checked'
  ).value;
  if (dir === "id-en") {
    return (
      "Translate the following Indonesian text to natural English. " +
      "Reply with only the translation, no explanation.\n\n" +
      text
    );
  }
  return (
    "Translate the following English text to natural Indonesian. " +
    "Reply with only the translation, no explanation.\n\n" +
    text
  );
}

const KIND_LABEL = {
  summarize: "Summarize",
  simplify: "Simplify",
  translate: "Translate",
};

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
function setBusy(busy) {
  for (const b of [els.summarizeBtn, els.simplifyBtn, els.translateBtn]) {
    b.disabled = busy;
  }
  if (busy) setAiPill("AI: thinking…", "busy");
  else if (aiReady) setAiPill("AI: ready — hybrid", "ready");
}

// A complete answer ends with terminal punctuation. The cloud endpoint
// sometimes aborts a stream mid-sentence (seen live 29 Nov 2026: a summary
// ending in "karena", and a "signal is aborted without reason" error) and
// the SDK still resolves with the partial text — treat that as a failure
// so the next model is tried instead of showing a cut-off answer.
function looksComplete(text) {
  const t = (text || "").trim();
  return t.length > 0 && /[.!?…:”"')\]]$/.test(t);
}

async function runAction(kind) {
  const text = els.note.value.trim();
  if (!text) {
    setStatus("Type or paste a note first — then pick an action.");
    els.note.focus();
    return;
  }
  if (!aiReady) {
    setStatus(
      "AI is not configured yet. Paste your Firebase config into firebase-config.js (see Setup in the README)."
    );
    els.setupBanner.hidden = false;
    return;
  }
  setBusy(true);
  setStatus("Thinking… trying on-device first, cloud if needed.");
  els.resultCard.hidden = true;
  try {
    const prompt = buildPrompt(kind, text);
    // Try the cloud models in order: if one times out (503) or is busy,
    // fall through to the next instead of failing the whole action.
    // If every model answers but cut off mid-sentence, show the longest
    // partial answer rather than failing outright.
    let lastErr = null;
    let bestOutput = null; // { output, source }
    for (const cloudModel of CLOUD_MODELS) {
      try {
        const activeModel = await getModel(cloudModel);
        const result = await activeModel.generateContent(prompt);
        const response = result.response;
        const output = response.text();
        // inferenceSource is "ON_DEVICE" or "IN_CLOUD" per the SDK docs,
        // but the live value arrives lowercase ("in_cloud") — normalize
        // before comparing, otherwise the badge falls through to "Gemini AI".
        const source = String(
          response.inferenceSource || "UNKNOWN"
        ).toUpperCase();
        if (!looksComplete(output)) {
          if (!bestOutput || output.length > bestOutput.output.length) {
            bestOutput = { output, source };
          }
          throw new Error("Incomplete response from " + cloudModel);
        }
        showResult(kind, output, source);
        addToHistory({ kind, input: text, output, source });
        setStatus(
          source === "ON_DEVICE"
            ? "Done — answered on-device (Gemini Nano), private and free."
            : source === "IN_CLOUD"
              ? "Done — answered in the cloud (Gemini Flash)."
              : "Done."
        );
        lastErr = null;
        bestOutput = null;
        break;
      } catch (err) {
        lastErr = err;
        const msg = err && err.message ? err.message : String(err);
        const retryable =
          /503|429|404|500|502|504|Deadline expired|overloaded|UNAVAILABLE|high demand|incomplete/i.test(
            msg
          );
        const isLast = cloudModel === CLOUD_MODELS[CLOUD_MODELS.length - 1];
        if (!retryable || isLast) break;
        console.warn(
          "[SakuNotes] cloud model " + cloudModel + " failed, trying next:",
          msg
        );
        setStatus(
          "The " + cloudModel + " model timed out — trying another cloud model…"
        );
      }
    }
    if (lastErr) {
      if (bestOutput) {
        showResult(kind, bestOutput.output, bestOutput.source);
        addToHistory({
          kind,
          input: text,
          output: bestOutput.output,
          source: bestOutput.source,
        });
        setStatus(
          "Done — the answer looks cut off (the model stopped early). Try again for a fuller answer."
        );
      } else {
        throw lastErr;
      }
    }
  } catch (err) {
    console.error("[SakuNotes] generateContent failed:", err);
    setStatus(
      "That request failed: " +
        (err && err.message ? err.message : err) +
        " — check the Firebase setup (AI Logic enabled? App Check token registered?)."
    );
  } finally {
    setBusy(false);
  }
}

function showResult(kind, output, source) {
  els.resultCard.hidden = false;
  els.resultText.textContent = output;
  const badge = els.resultBadge;
  if (source === "ON_DEVICE") {
    badge.textContent = "On-device · Gemini Nano";
    badge.dataset.engine = "device";
  } else if (source === "IN_CLOUD") {
    badge.textContent = "Cloud · Gemini Flash";
    badge.dataset.engine = "cloud";
  } else {
    badge.textContent = "Gemini AI";
    badge.dataset.engine = "unknown";
  }
  badge.title = KIND_LABEL[kind] + " — inference source: " + source;
  els.resultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// ---------------------------------------------------------------------------
// History (localStorage — on this device only, nothing leaves the browser)
// ---------------------------------------------------------------------------
function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

function saveHistory(items) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    // Storage full or unavailable (private mode) — history just won't persist.
  }
}

function addToHistory(entry) {
  const items = loadHistory();
  items.unshift({
    id: Date.now(),
    kind: entry.kind,
    input: entry.input.slice(0, 120),
    output: entry.output,
    source: entry.source,
  });
  saveHistory(items.slice(0, HISTORY_MAX));
  renderHistory();
}

function renderHistory() {
  const items = loadHistory();
  els.historyList.innerHTML = "";
  els.historyEmpty.hidden = items.length > 0;
  els.historyClear.disabled = items.length === 0;
  for (const item of items) {
    const li = document.createElement("li");
    li.className = "history-item";
    const head = document.createElement("button");
    head.type = "button";
    head.className = "history-head";
    const label = document.createElement("span");
    label.className = "history-kind";
    label.textContent =
      KIND_LABEL[item.kind] +
      " · " +
      (item.source === "ON_DEVICE"
        ? "On-device"
        : item.source === "IN_CLOUD"
          ? "Cloud"
          : "AI");
    const preview = document.createElement("span");
    preview.className = "history-preview";
    preview.textContent = item.input;
    const when = document.createElement("span");
    when.className = "history-time";
    when.textContent = item.time
      ? new Date(item.time).toLocaleString()
      : "";
    head.append(label, preview, when);
    head.addEventListener("click", () => {
      els.note.value = item.input;
      updateCharCount();
      showResult(item.kind, item.output, item.source);
      setStatus("Restored from history.");
    });
    const del = document.createElement("button");
    del.type = "button";
    del.className = "history-del";
    del.textContent = "✕";
    del.setAttribute("aria-label", "Delete this history item");
    del.addEventListener("click", () => {
      saveHistory(loadHistory().filter((h) => h.id !== item.id));
      renderHistory();
    });
    li.append(head, del);
    els.historyList.appendChild(li);
  }
}

// ---------------------------------------------------------------------------
// Offline indicator
// ---------------------------------------------------------------------------
function updateNetPill() {
  if (navigator.onLine) {
    els.netPill.textContent = "Online";
    els.netPill.dataset.kind = "online";
  } else {
    els.netPill.textContent = "Offline — on-device still works in Chrome desktop";
    els.netPill.dataset.kind = "offline";
  }
}

// ---------------------------------------------------------------------------
// Misc UI
// ---------------------------------------------------------------------------
function updateCharCount() {
  els.charCount.textContent = els.note.value.length + " characters";
}

const SAMPLE_NOTE =
  "Pasar pagi di Bandung hari ini ramai sekali. Pedagang sayur dari Lembang " +
  "datang lebih awal karena harga cabai naik ke Rp45.000 per kilo. Ibu Sari " +
  "membeli 2 kg tomat, 1 kg bawang merah, dan sekantong plastik besar berisi " +
  "bayam untuk dijual lagi di warungnya. Ia berharap hujan tidak turun sore " +
  "nanti supaya dagangannya tidak basah.";

function wireUI() {
  els.note.addEventListener("input", updateCharCount);
  els.sampleBtn.addEventListener("click", () => {
    els.note.value = SAMPLE_NOTE;
    updateCharCount();
    setStatus("Sample note loaded — try Summarize, Simplify or Translate.");
    els.note.focus();
  });
  els.clearBtn.addEventListener("click", () => {
    els.note.value = "";
    updateCharCount();
    els.note.focus();
  });
  els.summarizeBtn.addEventListener("click", () => runAction("summarize"));
  els.simplifyBtn.addEventListener("click", () => runAction("simplify"));
  els.translateBtn.addEventListener("click", () => runAction("translate"));
  els.copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(els.resultText.textContent);
      setStatus("Copied to clipboard.");
    } catch {
      setStatus("Copy failed — select the text and copy it manually.");
    }
  });
  els.historyClear.addEventListener("click", () => {
    saveHistory([]);
    renderHistory();
    setStatus("History cleared.");
  });
  window.addEventListener("online", updateNetPill);
  window.addEventListener("offline", updateNetPill);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
updateCharCount();
updateNetPill();
renderHistory();
wireUI();
initFirebase();
