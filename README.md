# MatriNova

An offline-first, mobile maternal and infant screening **frontend prototype** for community health workers in Bangladesh. The original workspace was empty. This implementation uses React 19, TypeScript, Vite, React Router, plain CSS tokens, native IndexedDB, and the Web Speech API. Fonts are bundled locally.

## Run

```sh
npm install
npm run dev
```

For installable PWA / offline testing:

```sh
npm run build
npm run preview
```

Open the preview once with a connection so the service worker can cache the application. Subsequent navigation and reloads work offline. Camera access needs HTTPS or localhost; use HTTPS when opening the application on an Android phone. Production hosting must rewrite navigation routes to `index.html`.

## Application structure

```text
src/
  App.tsx                         routes and shared store provider
  components/
    layout/                       shell, dialogs, TTS controls, capture, canvas telemetry
    home/                         dashboard, patient pair selector and registration
    anemia/                       eyelid capture, image upload, quality gate, triage questions
    diabetes/                     clinical inputs and 30-second PPG flow
    breathing/                    infant age, dual ROI, phase demo, motion gate
    passport/                     saved timeline, results, shareable/printable referral
  hooks/
    useOfflineStore.tsx           reactive IndexedDB state, language and demo preferences
    useCameraTorch.ts             camera lifecycle, torch fallback, capture and recording
    useBanglaTTS.ts                Bengali speech with readable transcript fallback
  services/
    offlineStore.ts               patients, screenings, syncQueue; atomic report + queue writes
    screeningApi.ts               mock / FastAPI boundary with response validation
    clinical.ts                   reference display thresholds
scripts/build-sw.mjs              versioned app-shell / font precache
tests/app.spec.ts                 mobile browser and offline flow tests
```

Routes: `/`, `/patients`, `/screen/anemia`, `/screen/diabetes`, `/screen/breathing`, `/passport`. SOS is available through the persistent bottom navigation. It opens a referral dialog with `tel:999` and an optional user-entered clinic number.

## Demo and live analysis

The settings icon toggles demo mode. Defaults to demo, with Fatema + Ayesha and two explicitly marked sample reports. Anemia offers an illustrative sample fallback; no hospital patient photograph or WHO training video is bundled. Users can upload their own authorized images/videos.

In demo mode, waveform, Hb, HR, HRV, phase, and breathing outputs are **synthetic fixtures**. They are labeled throughout the UI, saved records, speech, and referrals. Diabetes's moderate tier is a fixed illustration, not a clinically validated risk formula. The demo indrawing toggle switches between normal and opposing traces; the movement toggle pauses the countdown.

Live mode records media and sends it to an external analysis service. Browser frame checks provide only heuristic brightness, edge contrast and motion gates. The raw graph is an intensity visualization, **not validated PPG extraction or chest-motion tracking**. No client-side ML, calibrated Hb estimation, sclera normalization, glucose measurement, HRV analysis, indrawing detector, or apnea alarm is claimed. Live clinical readings remain unavailable until the backend returns them. Failed requests never fall back silently to demo data.

Set `VITE_API_BASE_URL` in `.env.local` (see `.env.example`). Empty means same-origin. The API must allow the frontend origin if deployed separately.

| Module    | Endpoint                      |
| --------- | ----------------------------- |
| Anemia    | `POST /api/anemia/analyze`    |
| Diabetes  | `POST /api/ppg/analyze`       |
| Breathing | `POST /api/breathing/analyze` |

Multipart request fields:

- `media`: captured image or video Blob, preserving its MIME type.
- `context`: JSON containing `patient` and `answers` (anemia questions, diabetes inputs, or breathing context).

Expected JSON response:

```json
{
  "severity": "yellow",
  "value": "9.8 g/dL",
  "summary": "রক্তস্বল্পতার সম্ভাবনা",
  "action": "স্বাস্থ্যকেন্দ্রে CBC পরীক্ষা করুন।",
  "labs": ["CBC"],
  "metrics": { "hb": 9.8 }
}
```

`severity` must be `green`, `yellow`, or `red`. `metrics` contains string/number values; breathing uses `rr`, `threshold`, `indrawing`, `phase`, `apnea`, `ie`; diabetes uses `hr`, `hrv`, `sqi`, `risk`, `pulse`. The frontend supplies the immutable patient ID, record ID, timestamp, and demo provenance. Requests time out after 45 seconds. Clinical validation of returned metrics remains the backend's responsibility.

## Persistence, privacy, and speech

Saving a result writes the screening and its queue item in one IndexedDB transaction. Seeds are idempotent, including simultaneous initializations. Only summary metrics and a waveform snapshot are stored; raw camera media stays in memory. Family selection and display preferences persist in localStorage. Camera tracks and object URLs are released when leaving a capture view.

Queue entries remain visibly pending: no synchronization endpoint, account authentication, or encryption is configured. Connectivity never pretends to mean successful sync. This prototype should use sample data on shared devices. A production deployment needs access control, consent, a retention policy, and an authenticated idempotent sync contract before collecting real patient records.

Bangla speech selects an installed `bn-BD` / `bn-IN` (or other Bengali) voice. If no Bengali voice or speech engine is available, the exact summary is shown for a health worker to read aloud. The app does not download cloud audio. Actual sound/voice availability is device dependent.

## Clinical references and limits

- [WHO 2024 haemoglobin guideline](https://www.who.int/publications/i/item/9789240088542): display cutoffs include 10.5 g/dL in the second trimester and 11 g/dL in the first/third trimester; pregnancy severe anemia is below 7 g/dL. Nonpregnant adult thresholds differ.
- [WHO IMCI handbook](https://iris.who.int/bitstream/handle/10665/42939/9241546441.pdf): age-adjusted fast-breathing thresholds are shown. The prototype's requested 30-second capture does **not** replace a full one-minute clinical respiratory count.

No FDA approval, diagnostic accuracy, or clinical validation is asserted. Severe symptoms require immediate clinical assessment regardless of the screen result. The >15-second pause field is a requested demo presentation, not a functioning safety alarm.

## Checks

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

To use an existing Chromium executable, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its path. Tests cover clinical boundary values, seed concurrency, storage/queue atomic writes, API error handling, patient separation, 375–430px layouts, offline reload, speech fallback, full demo captures, paused breathing capture, and emergency dialer links. Screenshots are written into `test-results/`.

Browser checks also exercise a synthetic camera stream through the real capture path, verify multipart uploads and camera cleanup, and confirm Bengali voice selection using a speech-engine stub. These checks validate the integration, not physical hardware or audible speech.

On-device validation is still needed for Android camera quality, torch support, actual Bengali audio, PWA installation, and analysis service integration. The referenced Superdesign draft was not available in the empty workspace; the UI follows the supplied design tokens and layout brief.
