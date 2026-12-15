<h1 title="Move.It" align="center">
  <img src="./public/favicon.ico" width="32px" alt="Trunfo" style="position: relative; top: 4px;" />
  Trunfo
</h1>

<!--
<p align="center">
  <a href="#trophy-lessons-learned">Lessons Learned</a>&nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;
  <a href="#rocket-technologies--resources">Technologies</a>&nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;
  <a href="#hammer-setting-up-the-environment">Environment Setup</a>&nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;
  <a href="#zap-features-implementations">Features</a>
</p>

<p align="center">
  <img src="https://img.shields.io/static/v1?labelColor=000000&color=8257E5&label=created%20at&message=april%202021" alt="Creation Date" />

  <img src="https://img.shields.io/github/last-commit/juliolmuller/podcastr?label=updated%20at&labelColor=000000&color=8257E5" alt="Update Date" />

  <img src="https://img.shields.io/static/v1?labelColor=000000&color=8257E5&label=PRs&message=welcome" alt="Pull Requests Welcome" />

  <img src="https://img.shields.io/github/license/juliolmuller/podcastr?labelColor=000000&color=8257E5" alt="Project License" />
</p>
-->

## Modeling

The main domains/entities of the project are structured like this:

```ts
interface User {
  id: string
  name: string
  avatar: string
}

interface Player {
  id: string
  name: string
  order: number
  addedAt: Date
  avatar: string
  userId?: User['id']
}

enum MatchStatus {
  AWAITING = 'awaiting',
  CLOSED = 'closed',
  PLAYERS_BIDDING = 'players bidding',
  PLAYERS_JOINING = 'players joining',
  PLAYING = 'playing',
  REPORTING_TRICKS = 'reporting tricks',
}

interface Match {
  id: string
  name: string
  scoringMode: 'standard' | 'simplified'
  bidSumRule: 'free' | 'mustEqual' | 'mustNotEqual'
  zeroBidScores: boolean
  key: string
  createdAt: Date
  createdBy: User['id']
  status: MatchStatus
  players: Player[]
  hands: Array<{
    id: string
    cardsPerHand: number
    leadPlayer: Player['id']
    playerTurn?: Player['id']
    logs: Array<{
      id: string
      player: Player['id']
      bid: number
      tricksWon: number
    }>
  }>
}
```

## Testing

Unit and component tests use [Vitest](https://vitest.dev/) with [Testing Library](https://testing-library.com/):

```sh
bun run test           # run the suite once
bun run test:watch     # re-run on changes
bun run test:coverage  # collect coverage into coverage/
```

Test files live next to the code they cover (`*.test.ts` / `*.test.tsx`). The shared setup in `src/test/setup.ts` registers jest-dom matchers, React Testing Library cleanup and the `matchMedia` polyfill MUI needs under jsdom. Reusable builders for entities and context values live in `src/test/`.

Specs follow the [Better Specs](https://www.betterspecs.org/) style: the outer `describe` names the unit under test, nested `describe` blocks set the context ("when …") and each `it` states the expected behavior in the present tense. Assertions favor what a user can observe (roles, labels, visible text) over component internals.

## Documentation

- [AGENTS.md](./AGENTS.md): how the project is structured and how to work on it, for people and AI agents. Detailed guidelines live in [`.agents/rules/`](./.agents/rules/).
- [Game rules](./docs/rules.md): how Trunfo is played, how scores are computed and which settings a match can have.
- [Glossary](./docs/glossary.md): Portuguese table terms mapped to the English names used in the code.
- [Decision log](./docs/decisions.md): domain and project decisions, with their reasoning.
- [Class diagram](./docs/class-diagram.drawio): the entities above, for [diagrams.net](https://app.diagrams.net).
