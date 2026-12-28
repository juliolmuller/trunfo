# Architecture

This file describes the intended architecture. It names technologies and boundaries, not files, so it holds for any implementation of the app.

## Stack

| Concern | Choice | Notes |
|---|---|---|
| Language | TypeScript, `strict` | No `any` without a comment that says why. |
| UI | React | Function components and hooks only. |
| Components | [MUI](https://mui.com) | See [UI and design](./ui-and-design.md). |
| Build | [Vite](https://vite.dev) | SPA build, no SSR. |
| Routing | Client-side router | The host rewrites every path to `index.html`. |
| Backend | [Firebase](https://firebase.google.com) | Authentication, database with real-time listeners, analytics. |
| Package manager and runtime | [Bun](https://bun.sh) | Use `bun` for scripts and installs. Do not commit other lockfiles. |
| Hosting | Any static host | Currently Vercel. |

Prefer the latest stable major version of each dependency. Upgrade one major at a time, in its own commit.

## Why a client-only SPA

The app has no public content to index and no data that has to be rendered on a server. Every screen depends on live match data, which comes straight from Firebase to the browser, and some also on the signed-in user. Anyone with a match link can follow its scoreboard without signing in, which a client reading public data from Firebase covers just as well. Server rendering would add a server to run and pay for, with nothing to gain. Vite gives a fast dev server and a static build that any host can serve.

## Why Firebase

- **Free at our scale.** A family scoreboard fits comfortably in Firebase's free tier.
- **Authentication included.** Social sign-in (Google, and others if needed) without running an auth service.
- **Real time included.** Database listeners push every bid and result to everyone watching a match, which is the core of the app, without websockets of our own.
- **No backend to run.** With security rules enforcing permissions, the client can talk to the database directly.

If a need comes up that Firebase can't cover on the client (for example, scheduled jobs), prefer a Firebase-native option such as Cloud Functions over adding another platform, and record the decision.

## Layers

Keep the code in three layers. Dependencies point inward only: UI → data → domain.

1. **Domain.** Pure TypeScript: entities, settings, validation and scoring, exactly as described in the [rules](../../docs/rules.md) and named in the [glossary](../../docs/glossary.md). No React, no Firebase, no I/O. This is where most unit tests live.
2. **Data.** Everything that talks to Firebase: reading and subscribing to matches, writing bids and results, authentication. It converts between stored documents and domain entities. No UI here.
3. **UI.** Pages, layouts and components. They call the data layer through hooks and render domain entities. They never compute scores or validate rules themselves; they call the domain layer.

Rules for every layer:

- One thing per module. Name files after what they export.
- No business rule in a component. If you need an `if` about the game, it belongs in the domain layer.
- Domain functions are deterministic: pass time, ids and randomness in as arguments.

## Data and real time

- **Subscribe, don't poll.** Screens that show a match subscribe to it and update live. They share one subscription for the same data, never a listener of their own, and it ends a few minutes after the last screen that follows it closes.
- **Pages open with their data** ([D49](../../docs/decisions.md#d49-pages-open-with-their-data)). A page's data loads before the page opens, while the previous one stays on screen, but only for a short, limited time. A slow or failed load, or a change of page the browser animated itself, opens the page without it, so every page also handles data that is missing. Anything that stands for content still loading appears after a short delay, so a quick load never flashes it.
- **The database is the single source of truth.** Do not keep a second, writable copy of match state. A read-only cache of the last known match snapshot is allowed so the app can show it offline, clearly marked as possibly out of date, and replaced as soon as live data arrives. Other local state is only for UI concerns (an open dialog, an unsent form).
- **Writes are small and targeted.** Write only the fields that changed (a bid, a result, the status), not the whole match, so concurrent writes from different players don't overwrite each other. When a transition changes several fields together (for example, submitting a bid and passing `playerTurn` to the next player), write them in one atomic multi-path update, so a failure never leaves a half-applied transition. Use transactions where two people can change the same value.
- **Show connection state.** When the client is offline, say so and disable actions that need the network.
- **Store values in English and in canonical form**: ids, enum values in English, timestamps from the server.

## Security

- **Permissions live in Firebase security rules**, versioned in this repository. The UI hides actions a user can't take, but the rules are what stop them. The [access table in the requirements](../../docs/requirements.md#access) must be reflected in the rules.
- Every change that adds a field or a permission updates the security rules in the same pull request, with tests run against the Firebase emulator.
- Firebase web config values are public by design, but still come from environment variables (`VITE_*`), never hard-coded. Real secrets never go in the client or in the repository.

## Errors

- Handle expected failures (network, permission denied, invalid input) where they happen and show a message in Portuguese that says what the player can do.
- Wrap each page in an error boundary, so one broken screen does not blank the app.
- Log unexpected errors with enough context to reproduce them. Never log personal data.

## Performance

- Split code by route. The first screen a player sees on a phone must load fast on a mobile connection.
- Import Firebase through its modular API, so only the services in use are bundled.
- Check bundle size when adding a dependency. Prefer the platform or MUI over a new library.
