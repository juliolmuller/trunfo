# Decision log

Decisions about the domain and the project, with the reasoning behind them. Newest entries go at the bottom. When a decision changes, add a new entry that supersedes the old one instead of editing it.

---

## D1. Write all code and documentation in English

**Date:** 2026-12-14 · **Status:** accepted

The whole codebase is in English, including entities, fields and the database schema. The game is played in Portuguese, so the [glossary](./glossary.md) maps every table-side term to its code name. This keeps the code consistent with the libraries it uses and makes the mapping explicit in one place.

## D2. Use `Match` > `Hand` > `Trick` for the game hierarchy

**Date:** 2026-12-14 · **Status:** accepted · **Supersedes:** the `Game` > `Match` > `Round` naming in the README and current code

| Português | Before | Now |
|---|---|---|
| Jogo | `Game` | `Match` |
| Partida | `Match` | `Hand` |
| Rodada (de descarte) | `Round` | `Trick` |

Reasoning:

- **`Trick`** is the standard English name for a pass where each player plays one card and one player takes it (*vaza* in Portuguese). Trunfo is a *trick-taking game*, like Hearts, Spades, Bridge and Oh Hell, its closest relative.
- **`Hand`** is the standard card-game term for one deal played to the end. It doesn't clash with *rodada* or *jogo*.
- **`Round` was dropped** because it sounds like *rodada* (a trick) but in English usually means a whole deal. Either reading would confuse someone.
- **`Match` instead of `Game`** for the whole session, because `Game` can also be read as "the game of Trunfo" itself. `Match` makes it clear that it is one specific session, with those players and that scoreboard.

## D3. Name the per-hand player records `bid` and `tricksWon`

**Date:** 2026-12-14 · **Status:** accepted · **Supersedes:** `betsCount` and `hitsCount`

Each hand records, per player, a `bid` (*palpite*, `a`) and the number of `tricksWon` (*rodadas feitas*, `g`). `bid` is the established term in trick-taking games, and `tricksWon` says exactly what is counted. The app does not need a `Trick` entity, since it never records individual tricks, only these totals.

Related names: `cardsPerHand` (`r`), `leadPlayer`, `handScore`, `totalScore`.

## D4. Group the agreed variants in `MatchSettings`

**Date:** 2026-12-14 · **Status:** accepted · **Supersedes:** `scoreOnZeroBets`, `betsEqualRounds`, `betsUnequalRounds`

Rule variants are agreed by the players when the match is created and stored in `MatchSettings`:

- `zeroBidScores`: off by default, since hitting a zero bid normally scores `0`.
- `cardsSequence`: defaults to `1, 2, 3, …, ⌊80 / j⌋` (80-card deck) and can be customized.
- `bidSumRule`: a single enum, `free` / `mustEqual` / `mustNotEqual`. It replaces two booleans that could both be `true` at once, although the two variants are mutually exclusive.
- `lateJoinStartingScore`: `0` by default, configurable.

See [rules](./rules.md#match-settings) for how each one works.
