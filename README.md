# Middle-earth Lore (agentic development POC)

A small Expo app about Middle-earth lore: characters, books, movies and shows, and a "Which character are you?" quiz.

This repository is a proof of concept for the "Agentic development" flow.
The story of the flow, the steps to set up the next project, and the flow's exact rules are on the password-protected [docs site](https://kiss-my-code.github.io/lotr-lore-poc/), built from `gh-pages/`.

## Stack

- Expo SDK 58, Expo Router, React Native 0.88, TypeScript.
- Datadog RUM and Datadog Feature Flags (OpenFeature), environment `poc-mobile`.
- Jest and React Native Testing Library.

## Commands

```sh
npm ci
npm run typecheck
npm run lint
npm test -- --coverage
npx expo-doctor
```

Feature flags default to the old behavior when the app cannot read them.

In development builds only, you can turn flags on without Datadog by starting Metro with overrides:

```sh
EXPO_PUBLIC_FLAG_OVERRIDES='{"characters-list": true, "character-quiz": "five-questions"}' npx expo start
```

Overridden flags take that value, and every other flag still comes from Datadog.
Release builds ignore the variable.

To run the smoke run by hand on Expo Workflows (one Android build, about $1):

```sh
npx eas-cli@latest workflow:run .eas/workflows/smoke.yml -F ticket=setup-check
```

Use a `ticket` value that is not a ticket key, so the run does not count in a ticket's cost on the Flow dashboard.
