<h1 align="center">
  <img src="./public/img/icon.svg" width="32px" alt="" style="position: relative; top: 4px;" />
  Trunfo
</h1>

<p align="center">The live scoreboard for Trunfo, the trick-taking card game we play with family.</p>

The match owner runs the table from the app, players place their own bids and report their own results from their phones, and anyone with the link follows the scoreboard in real time. It is a PWA: install it from the browser and it opens like an app.

## Stack

React, TypeScript and [MUI](https://mui.com), built by [Vite](https://vite.dev) as a single-page app. [Firebase](https://firebase.google.com) provides Google sign-in, Cloud Firestore and, only to know who is connected to a match, the Realtime Database, with permissions enforced by [security rules](./firebase). See the [architecture](./.agents/rules/architecture.md) and the [decision log](./docs/decisions.md).

```text
src/
├── domain/   Pure game logic: bidding, the bid sum rule, scoring, the scoreboard.
├── data/     Firebase: authentication, reading and writing matches, live subscriptions.
└── ui/       Pages and components, the MUI theme, the card artwork and the pt-BR texts.
firebase/     Security rules of both databases, Firestore indexes and their tests.
scripts/      Build steps, such as publishing the security rules from Vercel.
e2e/          End-to-end journeys (Playwright).
```

## Running locally

You need [Bun](https://bun.sh), the Node.js version in [`.nvmrc`](./.nvmrc), and Java 21 or later for the Firebase emulators.

```sh
bun install
bun run dev
```

`bun run dev` starts the Firebase Emulator Suite (Auth, Firestore and Realtime Database) and the app at <http://localhost:8080>. The emulator UI at <http://localhost:4000> shows the data and the fake accounts. No Firebase project or credentials are needed, and production data is never touched. Data is kept in `.emulator-data/` between runs.

To run against the real project, copy [`.env.example`](./.env.example) to `.env.local`, fill it in and run `bun run dev:prod`.

## Testing

```sh
bun run test         # unit tests (Vitest, Better Specs style)
bun run test:rules   # security rules, against the emulators
bun run test:e2e     # builds the app and runs the journeys in Chromium against the emulators
```

Before the first `test:e2e`, install the browser Playwright drives (CI does the same):

```sh
bunx playwright install --with-deps chromium
```

The end-to-end tests use their own emulator project, `demo-trunfo-e2e`, and clear it before each journey; the development data in `demo-trunfo` is never touched.

See [testing](./.agents/rules/testing.md) for the conventions.

## Deploying

The app is a static build (`bun run build`) served by any static host; Vercel rewrites every path to `index.html`.

### Security rules

Vercel builds with `bun run build:vercel`. On the release branch, `main`, it builds the app and then publishes `firebase/firestore.rules` to the Firebase project in `VITE_FIREBASE_PROJECT_ID`, so the rules are live before the app that needs them ([D20](./docs/decisions.md#d20-vercel-publishes-the-security-rules)). If the rules can't be published, the build fails and the previous app stays up. Pull request previews never publish rules: they share the Firebase project with the released app, so a change that needs new rules only works in its preview after it is merged.

It then does the same with `firebase/database.rules.json`, for the Realtime Database in `VITE_FIREBASE_DATABASE_URL`, when that variable is set. That must be the project's default database, the one the Firebase CLI publishes to: with any other, the build would publish the rules to the wrong place. If those can't be published, the build only warns, and the app leaves out the count of who is connected ([D42](./docs/decisions.md#d42-everyone-sees-how-many-people-follow-a-match)) and lets a user have the same match open in two places ([D46](./docs/decisions.md#d46-a-user-takes-part-in-a-match-from-one-place-at-a-time)).

It needs a service account key, set up once:

1. In the Google Cloud console, open the Firebase project and create a service account under **IAM & Admin > Service Accounts**, such as `vercel-rules`.
2. Grant it only three roles: **Firebase Rules Admin** (`roles/firebaserules.admin`), **Firebase Realtime Database Admin** (`roles/firebasedatabase.admin`), for the rules of the Realtime Database, which the first role doesn't cover, and **Service Usage Consumer** (`roles/serviceusage.serviceUsageConsumer`), which lets the CLI check that the Firestore API is on.
3. Under the account's **Keys**, create a JSON key. It downloads a file.
4. In the Vercel project, under **Settings > Environment Variables**, add `FIREBASE_SERVICE_ACCOUNT` with the whole content of the file. Mark it as sensitive, and limit it to the **Production** environment.
5. Delete the downloaded file. Never commit it, and never give the variable a `VITE_` name, which would put the key in the public app.

Redeploying an old commit of the release branch publishes that commit's rules too, except for commits of `main` from before it became the release branch: their script still expects `rewrite/from-scratch`, so the build passes without publishing. To repair the live rules, don't rely on a green redeploy: check the build log for `Firestore rules published`, or deploy them with the Firebase CLI as shown below. To go back to an earlier app, use Vercel's rollback or promote an existing deployment, which don't build again, and read the notes on older rules below.

### Indexes

Indexes, and rules outside Vercel, are deployed with the Firebase CLI:

```sh
bunx firebase deploy --only firestore:indexes --project <your-project-id>
bunx firebase deploy --only firestore:rules --project <your-project-id>
bunx firebase deploy --only database --project <your-project-id>
```

Deploy the rules and indexes first and check them before releasing the app that needs them. The CLI doesn't wait for a new index to finish building, and the match list needs the one in `firebase/firestore.indexes.json`, so release the app only once the Firebase console lists that index as enabled. New rules accept the records older apps write, but older rules may refuse records the new app writes, such as new settings fields. So keep the new rules when rolling the app back, and don't restore older rules once the new app has written to the database. Rolling the app back only works to a build that runs on the current rules and data: the build before this rewrite does not, so a failed release of the rewrite needs a fix forward, or an earlier rewrite build checked against the current rules first.

The matches the first app kept in the Realtime Database were deleted. That database now holds only who is connected to each match ([D42](./docs/decisions.md#d42-everyone-sees-how-many-people-follow-a-match)) and from where ([D46](./docs/decisions.md#d46-a-user-takes-part-in-a-match-from-one-place-at-a-time)).

## Documentation

- [AGENTS.md](./AGENTS.md): how the project is structured and how to work on it, for people and AI agents.
- [Requirements](./docs/requirements.md): what the app does and who can do what.
- [Game rules](./docs/rules.md): how Trunfo is played and scored.
- [Glossary](./docs/glossary.md): Portuguese table terms and their English code names.
- [Decision log](./docs/decisions.md): decisions and their reasoning.
