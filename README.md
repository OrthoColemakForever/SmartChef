# SmartChef

**A voice-first cookbook for iPad.** Keep your recipes in one place, then cook hands-free: ask questions,
move through steps, set timers and even change the recipe, all by talking to your kitchen.

## What it can do

### A cookbook that's yours

- **Recipe library:** a searchable, filterable grid of your recipes, with photos, dish-type badges and the key
  ingredients called out on each card.
- **Steps that know their ingredients:** while writing a step, type `ing(` and pick from that recipe's own
  ingredients, so names are always exact. Saved steps show the ingredient, amount and unit in bold, with the syntax
  hidden.
- **Scale any recipe:** a scaling control resizes every amount, shown as cooking fractions ("1 1/2 cups", not
  "1.5").
- **Works offline:** recipes live in SQLite on the iPad. Browsing, scaling and editing never need a connection.

### Cook hands-free

Tap **Start Cooking** and talk. SmartChef holds a live, two-way voice conversation with Gemini, and you can
interrupt it mid-sentence: it stops and listens.

- **Walks you through the recipe:** "What's next?", "Go back a step", "What was that amount again?"
- **Named timers:** "Set a 10-minute timer for the pasta." Timers run in the cooking session and alert you even
  while you're talking to the assistant.
- **Answers like a chef:** substitutions, technique, what to do when something goes wrong.

### Change the recipe by voice

Say "use honey instead of sugar" or "add a step to toast the buns" and SmartChef edits the saved recipe for you,
safely:

```mermaid
flowchart LR
  A[You speak] --> B[Gemini 3.8 Live<br/>conversation + transcript]
  B --> C{Gemini Decision 1<br/>is this an edit?}
  C -- no --> B
  C -- yes --> D[Gemini 4 Carbon<br/>proposes edit operations]
  D --> E[Validated against<br/>the real recipe]
  E -- valid --> F[Saved]
  E -- invalid --> G[Nothing changes]
```

## How the AI fits together

Three models, each doing the one job it's best at:

| Model | Job | Why this one |
|---|---|---|
| **Gemini 3.8 Live** | The voice conversation: hears you, speaks back, transcribes what you said, and calls the app's tools (current step, next/previous step, set and cancel timers). | Real-time, two-way audio with barge-in. |
| **Gemini Decision 1** | Decides whether what you said is a request to *change* the recipe or just conversation. | A purpose-built classifier: fast and cheap, so it can check every sentence. |
| **Gemini 4 Carbon** | Turns an edit request into structured operations: add or remove an ingredient or step, reorder steps, add a substitution. | Structured output constrained to a JSON schema of exactly those operations. |

The model never edits your data directly. Carbon can only *propose* operations from a fixed vocabulary, and each
one is checked against the actual recipe (real ingredient and step IDs, no empty names) before anything is saved.
If any check fails, the recipe stays as it was.

**Your key, your device:** you bring your own Gemini API key. It's stored in the iPad's Keychain
(`expo-secure-store`) and only ever sent directly to Google. There is no SmartChef server.

## Built with

- **App:** Expo SDK 57 (React Native 0.86, TypeScript, Expo Router), `expo-sqlite`, `expo-secure-store`,
  `expo-notifications`
- **Voice:** Gemini Live API over a WebSocket, with real-time mic capture and playback
  (`@equationalapplications/expo-two-way-audio`); Gemini's 24 kHz speech is resampled to 16 kHz in TypeScript
- **Tests:** 133 Jest tests across 12 suites, covering the pure logic: the ingredient syntax, scaling and fractions,
  the database (against real SQLite via `expo-sqlite-mock`), the Live protocol, audio resampling, the edit schema
  and validation, and the Decision/Carbon request handling

## Run it yourself

You'll need Node.js, Xcode and an iPad (or the iPad simulator). SmartChef is iPad-only and uses a native dev
build (not Expo Go) for its audio module.

```sh
npm install --legacy-peer-deps   # required: a known peer-dependency conflict in @react-native/jest-preset
npx expo run:ios                 # add --device <udid> for a specific simulator or iPad
npm test                         # Jest
npx tsc --noEmit                 # typecheck
```

The first build takes 10+ minutes; later ones are much faster. After changing `app.json`, run
`npm run prebuild` (not plain `expo prebuild --clean` — see the physical-iPad note below for why). Open
**Let's Cook** and paste a key from [Google AI Studio](https://aistudio.google.com/) when asked.

<details>
<summary>Running on a physical iPad</summary>

- **First launch:** trust the developer app in Settings → General → VPN & Device Management.
- **Connecting to Metro:** run `npx expo start --dev-client` on the same Wi-Fi. If you see "No script URL provided",
  allow **Local Network** for the app in Settings → Privacy & Security. On campus or enterprise Wi-Fi, use a hotspot
  or add `--tunnel`.
- **"Personal development teams ... do not support the Push Notifications capability":** `expo-notifications`
  (used for timer alerts) auto-adds Apple's Push Notifications entitlement on every prebuild, even though this app
  only ever uses *local* notifications. Free/Personal Apple ID signing can't provision that capability at all — it
  needs a paid Apple Developer account. Fix: always run `npm run prebuild` instead of `npx expo prebuild --clean`
  directly — it runs `scripts/strip-push-entitlement.js` afterward, which removes the entitlement so a free account
  can sign normally. If you ever do run plain `expo prebuild` by hand, just run `npm run fix-entitlements`
  afterward.

</details>

## Project structure

```
src/
  app/          Screens (Expo Router): library, recipe, new recipe, cooking
  components/   UI, including the scaling control and a hand-drawn icon set
  constants/    Theme: colors, spacing, dish-type palette
  lib/          Pure logic, mostly with tests alongside: recipe model, database, ingredient syntax,
                scaling, Gemini Live protocol and session, Decision/Carbon edit routing, timers
```
