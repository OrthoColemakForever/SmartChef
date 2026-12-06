# Little Chef

A voice-first cooking assistant and recipe database, built for iPad.

## About

The core idea: add recipes to your digital cookbook and an AI assistant answers
questions and offers guidance like a professional chef. Forgot what step comes next?
Missing an ingredient and not sure what you can substitute? Just ask — why hunt for
answers when you could converse with your kitchen and get a quick response?

## Features

- **Recipe library** — a searchable, filterable home-screen grid of recipes with
  category badges and user-curated highlight-ingredient chips.
- **Manual recipe entry** with a step-authoring mini-syntax: typing `ing(` in a step
  triggers an autocomplete dropdown of that recipe's own ingredients, splicing in an
  exact match (no typos, no fuzzy-matching risk). `amt()`/`unit()` stay freely typed,
  independent of the ingredient's own recorded amount. Saved steps render with the
  referenced values bolded and the syntax itself hidden.
- **Local-first persistence** — recipes live in on-device SQLite (`expo-sqlite`), so
  the app works fully offline; nothing about browsing, scaling, or editing a saved
  recipe ever needs a network connection.
- **Voice assistant ("Let's Cook")** — a real-time, bidirectional voice connection to
  Google's Gemini Live API: talk to the app, hear it respond, with barge-in support so
  you can interrupt mid-response. Bring your own Gemini API key (entered in-app, stored
  in the device Keychain via `expo-secure-store` — never touches a file or the network
  except the direct connection to Google).

## Tech stack

- [Expo](https://expo.dev) SDK 57 (React Native 0.86, TypeScript, Expo Router)
- `expo-sqlite` for local persistence
- `@equationalapplications/expo-two-way-audio` for real-time mic capture/playback
- Gemini Live API for the voice assistant (direct device-to-Google connection, no
  backend)
- Jest + `jest-expo`, with `expo-sqlite-mock` (a real SQLite backend, not a stub) for
  testing database code

## Getting started

### Prerequisites

- Node.js and npm
- Xcode (for iOS builds — this is an iPad-only app, `ios.isTabletOnly` in `app.json`)
- A physical iPad or an iPad simulator

### Install

```sh
npm install --legacy-peer-deps
```

The `--legacy-peer-deps` flag is required — there's a known peer-dependency conflict
in `@react-native/jest-preset` that `npm install` alone won't resolve.

### Run

```sh
npx expo run:ios                              # simulator (uses the default booted sim)
npx expo run:ios --device <simulator-or-device-udid>   # a specific simulator or a
                                                        # connected physical device
```

This is a native dev-client build (not Expo Go) — required by the native audio module.
First builds are slow (expect 10+ minutes, more once-off libraries like
`react-native-reanimated` have to compile from scratch); rebuilds after that are much
faster.

If you change anything in `app.json` (permissions, icons, splash config, plugins), run
a clean prebuild first so the native project picks it up:

```sh
npx expo prebuild --clean
```

**Physical device, first launch:** iOS won't run a freshly-installed dev-signed app
until you explicitly trust it — on the device, go to Settings → General → VPN & Device
Management → find the Developer App entry → Trust.

**Physical device, Metro connection:** the already-installed app finds the Metro
bundler automatically over the same Wi-Fi network (via Bonjour/mDNS) once you run
`npx expo start --dev-client`. If you see "No script URL provided," the most common
cause is a denied **Local Network** permission — check Settings → Privacy & Security →
Local Network on the device and make sure this app is toggled on. Campus/enterprise
Wi-Fi with client isolation will also break this; use a personal hotspot or
`npx expo start --dev-client --tunnel` instead.

### Using the voice assistant

The "Let's Cook" screen asks for a Gemini API key the first time — get one from
[Google AI Studio](https://aistudio.google.com/) and paste it in. It's stored only in
this device's Keychain.

### Test

```sh
npm test
```

### Typecheck

```sh
npx tsc --noEmit
```

## Project structure

```
src/
  app/            Expo Router screens (file-based routing)
  components/     Shared UI components, including the hand-drawn icon set
  constants/      Theme (colors, spacing, category palette)
  lib/            Pure logic and data layer — recipe types, database CRUD,
                  the ing()/amt()/unit() parser, Gemini Live protocol/session,
                  scaling math, seed data
```

Most of `src/lib/` has Jest tests alongside it; the project leans toward testing pure
logic directly rather than mocking through the UI.

## Branching and merging to `main`

- `dev` is the working branch — all day-to-day commits go here.
- `main` is protected: pushes are blocked, merges require a pull request (squash-merge
  only, no force-push, no branch deletion). This is a solo project, so PRs need 0
  approvals — opening one and immediately merging it yourself is the normal flow.

To merge `dev` into `main`:

```sh
git push origin dev   # make sure dev is up to date with origin first
```

Then open a PR from `dev` into `main` on GitHub (or via `gh pr create` if you have the
GitHub CLI installed) and squash-merge it. GitHub's contribution graph only counts
commits once they're merged into the default branch, so this step is what makes
`dev`-branch work show up there.
