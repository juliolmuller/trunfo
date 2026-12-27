# AGENTS.md

Trunfo is a scoreboard for Trunfo, a trick-taking card game played with family. It replaces the paper someone kept at the table: the match owner runs the table from the app, players place their own bids and report their own results, and anyone with the link can follow the scoreboard in real time.

This file is the entry point for anyone working on the repository, human or AI agent. It is agent-agnostic on purpose: there is no tool-specific instruction file, and everything an agent needs lives here and in [`.agents/`](./.agents/README.md).

## Read before you change anything

| Topic | Where |
|---|---|
| What the app does, who can do what, match lifecycle | [docs/requirements.md](./docs/requirements.md) |
| How the game is played and scored | [docs/rules.md](./docs/rules.md) |
| Portuguese table terms ↔ code names | [docs/glossary.md](./docs/glossary.md) |
| Why the domain is modeled the way it is | [docs/decisions.md](./docs/decisions.md) |
| Architecture and stack | [.agents/rules/architecture.md](./.agents/rules/architecture.md) |
| Language of code, docs and UI | [.agents/rules/language.md](./.agents/rules/language.md) |
| Visual design, responsiveness, PWA and accessibility | [.agents/rules/ui-and-design.md](./.agents/rules/ui-and-design.md) |
| Unit and end-to-end tests | [.agents/rules/testing.md](./.agents/rules/testing.md) |
| Commits, branches, pull requests and quality gates | [.agents/rules/workflow.md](./.agents/rules/workflow.md) |

The requirements, the rules and the glossary are the source of truth for the domain. When code and docs disagree, the docs win, unless the docs are what you were asked to change.

## Ground rules

1. **English everywhere, except the UI.** Code, comments, commits, branches, pull requests and docs are in English. Everything the player sees is in Brazilian Portuguese (pt-BR). The glossary is the bridge between the two. See [language](./.agents/rules/language.md).
2. **A client-only SPA.** Vite builds a single-page app. There is no server rendering and no custom backend. See [architecture](./.agents/rules/architecture.md).
3. **Firebase is the backend.** Authentication, data storage and real-time updates come from Firebase. Permissions are enforced by Firebase security rules, never only by the UI.
4. **MUI is the component library.** Build on MUI components and its theme before writing custom ones.
5. **Mobile first, desktop well used.** Most people use the app on a phone at the table. The owner may run it on a laptop or a TV, so wide screens must be used well, not just stretched.
6. **Installable as a PWA.**
7. **Tested.** Unit tests follow Better Specs. End-to-end tests cover whole user journeys. See [testing](./.agents/rules/testing.md).
8. **Gates are not optional.** A change is done only when the [quality gates](./.agents/rules/workflow.md#quality-gates) pass.

## Commands

The project uses [Bun](https://bun.sh). The Node.js version is pinned in [`.nvmrc`](./.nvmrc).

| Command | What it does |
|---|---|
| `bun install` | Installs dependencies and the Git hooks. |
| `bun run dev` | Starts the Firebase emulators (Auth, Firestore and Realtime Database, UI on port 4000) and the development server on port 8080. Data is kept in `.emulator-data/` between runs. |
| `bun run emulators` | Starts only the emulators. |
| `bun run dev:prod` | Starts the development server against the real Firebase project in `.env.local`. |
| `bun run build` | Type-checks and builds for production. |
| `bun run lint` / `bun run lint:check` | Lints the code, with or without auto-fixing. |
| `bun run typecheck` | Type-checks the code. |
| `bun run test` | Runs the unit tests. |
| `bun run test:rules` | Runs the security rules tests of both databases against the emulators. |
| `bun run test:e2e` | Builds the app for the emulators and runs the end-to-end tests in Chromium. |
| `.agents/gates/verify.sh` | Runs every quality gate whose package script exists, the same way CI does. |

Local development and every test run on the [Firebase Emulator Suite](https://firebase.google.com/docs/emulator-suite) under demo projects (`demo-trunfo` for development, `demo-trunfo-e2e` for the end-to-end tests, which clear it): no credentials needed, and production data is never touched. The emulators need Java 21 or later. Only `dev:prod` and production builds read the Firebase web config from `.env.local` (see [`.env.example`](./.env.example)).

## Keeping this harness up to date

- A new convention goes in the matching file under [`.agents/rules/`](./.agents/rules/), not in this file. Keep this file short: it is loaded into every agent's context.
- A decision about the domain or the project goes in the [decision log](./docs/decisions.md), as a new entry.
- A repeatable procedure goes in a skill under [`.agents/skills/`](./.agents/README.md#skills).
- A check that must always hold goes in a [gate](./.agents/gates/), not in prose.
