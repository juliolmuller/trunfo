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

## D9. Store matches in Cloud Firestore

**Date:** 2026-12-15 · **Status:** accepted

The rewrite keeps matches in Cloud Firestore instead of the Realtime Database used by the first app:

- `matches/{matchId}` holds the match, its settings and its players, as a map keyed by player id, so one player changes with one targeted write.
- `matches/{matchId}/hands/{handId}` holds each hand, with one entry (`bid`, `tricksWon`) per player.
- `memberIds` lists the owner and the `user` players, so a user's matches come from one query.

Firestore security rules can read the parent match from a hand, which is what the access rules need: only the player whose turn it is may bid, only once, and only within `0 ≤ a ≤ r`. Its offline cache gives the read-only, possibly out-of-date copy the architecture asks for. And the rewrite does not touch the first app's data while both exist.

Scores are not stored. They are computed from the bids and tricks won of the closed hands every time, so a correction always shows up in the totals.

## D10. Develop and test against the Firebase Emulator Suite

**Date:** 2026-12-15 · **Status:** accepted

`bun run dev`, the security rules tests and the end-to-end tests all run on the Auth and Firestore emulators under the demo project `demo-trunfo`. Nobody needs credentials to work on the app, and no environment other than production talks to the production project.

Google's sign-in popup needs Google's servers, even with the Auth emulator. Builds that use the emulators (and only those) expose `window.trunfoTest.signIn`, which signs in a fake Google account with an unsigned token that only the emulator accepts. End-to-end tests use it.

## D11. Sign in with Google only

**Date:** 2026-12-15 · **Status:** accepted

Facebook sign-in is dropped: it never worked in the first app, and few of the players still use Facebook. Google covers everyone at the table. Another provider can be added later without changing the data, since players are keyed by their Firebase user id.

## D12. Use the Elfer Raus card as the visual identity

**Date:** 2026-12-15 · **Status:** accepted

Trunfo is played with an Elfer Raus deck: four colors (red, green, orange, blue) of cards numbered 1 to 20. The app draws that card in SVG and uses it as its motif:

- each player is shown by their **seat card**: their seat number, in a color that cycles through the four colors by seat;
- bids and tricks won are cards that are dealt face down and **flip** when submitted;
- the number pickers are rows of cards, and rule-forbidden values stay visible but disabled;
- the hand's cards are dealt as a small fan, the podium shows the winners' cards, and loading is a card turning over.

Motion is short and explains a change, and it is off under `prefers-reduced-motion`.

## D13. Provisional answers to open questions

**Date:** 2026-12-15 · **Status:** proposed

The rewrite had to pick an answer for some open questions in the [rules](./rules.md#open-questions) and [requirements](./requirements.md#open-questions). Each one is easy to change:

- **Zero bid score value:** 5 points, the value the table used so far (`ZERO_BID_POINTS`).
- **Ownership transfer:** the new owner must be a `user` player of the match (a member).
- **Players leaving mid-match:** a player removed after being dealt in stays on the scoreboard, marked as having left, and is no longer dealt in. The cards per hand are capped at `⌊80 / j⌋` for the players at the table.
- **`mustEqual` with earlier bids:** a bid that would make the sum exceed `r` is not allowed, so the last player can always be forced to `r − Σa`. If an owner correction breaks this, no bid is allowed until the owner fixes an earlier one.
- **Automatic cards sequence:** chosen at creation, it is fixed to `1, 2, …, ⌊80 / j⌋` when the owner starts the match and the number of players is known.
- **Last hand:** closing the last hand of the cards sequence closes the match, and the button says so (*Encerrar a partida e o jogo*). Whether a closed match can be reopened is still open.

## D14. Users join matches by themselves

**Date:** 2026-12-17 · **Status:** accepted

The owner can add `guest` players, but not `user` players. A user joins a match by themselves, while it is `PLAYERS_JOINING`, so a match never shows up in someone's list without their agreeing to it. To bring a user in after the start, the owner moves the match back to `PLAYERS_JOINING` between hands. The security rules already enforce this: the owner can add only guests, and a user becomes a member of a match only by joining it themselves.
