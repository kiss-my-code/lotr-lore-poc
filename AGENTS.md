This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

This project requires Node 24.15 or newer and npm 12 (`engine-strict` in `.npmrc`).
npm 11 drops the optional `fsevents` entry from `package-lock.json` on macOS, and then `npm ci` fails on Linux.

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Tests

- Screen tests render the real app with `renderApp` or `renderAppWithoutFlags` from `test-utils/render-app.tsx`.
- Never write a route map by hand.
- A new flag is added to `test-utils/production-flags.ts` with its production value, in alphabetical order, so tickets built at the same time add their flag on different lines and do not conflict.
- The Maestro smoke flows in `.maestro/` find elements by their visible text and `testID`. Before you change a text or a `testID`, search `.maestro/` for it, and update the flows in the same PR.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Docs site

- The docs site in `gh-pages/` tells the flow as a story, and `gh-pages/reference/flow-reference.html` holds its exact rules.
- A PR that changes the flow updates the Flow reference. When a step is added, removed or renamed, it also updates the swimlane cards in `gh-pages/flow.mjs` and their step panels in `gh-pages/chapters/the-journey.html`.
- Each step panel ends with "Set it up" links to the Part 2 chapters that set up that step.
- Chapters never repeat numbers or exact rules from the Flow reference: they link to it.
- The site has a dark and a light color scheme. Its styles are in `gh-pages/style.css`.
- Check the site with `node --test gh-pages/*.test.mjs`.
