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

## D5. Keep a single match status and rename the hand phases

**Date:** 2026-12-15 · **Status:** accepted · **Supersedes:** `PLAYERS_BIDDING` and `REPORTING_TRICKS`

The match keeps one `MatchStatus`, which covers both the match lifecycle and the phase of the active hand: `PLAYERS_JOINING`, `AWAITING`, `BIDDING`, `PLAYING`, `SCORING`, `CLOSED`. This is the flow already mapped in the code, so it stays. Only one hand is active at a time, so a separate phase per hand would add a field without adding information.

The two hand phases are renamed to the glossary terms:

| Before | Now |
|---|---|
| `PLAYERS_BIDDING` (`players bidding`) | `BIDDING` (`bidding`) |
| `REPORTING_TRICKS` (`reporting tricks`) | `SCORING` (`scoring`) |

Matches already saved with the old values must be converted when the code changes.

## D6. Give each match a transferable `owner`

**Date:** 2026-12-15 · **Status:** accepted

The match runs under one **owner**, who holds every management permission (see [requirements](./requirements.md#owner-permissions)). The creator is the first owner, and ownership can be transferred at any time. `createdBy` stays as a record of who created the match, because the owner can change and the creator cannot.

## D7. Tell players apart with `kind: 'user' | 'guest'`

**Date:** 2026-12-15 · **Status:** accepted

A `user` player has an account and places their own bids and results. A `guest` player is an avatar for someone playing offline, and the owner records their values. An explicit `kind` says this directly, instead of inferring it from whether `userId` is set.

## D8. Lock submitted bids and results

**Date:** 2026-12-15 · **Status:** accepted

`bid` and `tricksWon` are `null` until submitted. A player cannot change a value after submitting it. Only the owner can correct it, or hand the player another chance: in bidding by setting `playerTurn` back to them, in scoring by clearing their value. This keeps the table's moderation with the owner, as it was on paper.
