# Game rules

This document describes how Trunfo is played, as agreed by the players. It is the reference for every scoring rule and setting implemented in the app. Domain terms follow the [glossary](./glossary.md).

> Trunfo is a trick-taking card game played with family, usually with eight or more people. Someone always kept score on paper. This app replaces the paper so every match can be recorded and audited.

## Structure

```text
Match (jogo)
└── Hand (partida)  × p
    ├── Bidding           – every player places a bid
    ├── Trick (vaza)      × r – every player plays exactly one card
    └── Scoring           – tricks won are counted and scores computed
```

### Match

A **match** is a full session of Trunfo, from start to finish.

- It has `j` players, with `2 ≤ j ≤ 20`.
- Ideally `j` stays the same for the whole match, but players may leave or join a match that is already in progress (see [Late joiners](#late-joiners)).
- It has `p` hands, with `p ≥ 1` and no predefined maximum.

### Hand

A **hand** is one deal of cards, played to the end. Every hand has:

1. **Bidding:** one pass in which each player places a bid.
2. **Tricks:** `r` tricks, where `r` is the number of cards each player was dealt in that hand (`cardsPerHand`). `r` varies from hand to hand.
3. **Scoring:** the number of tricks each player won is recorded and the hand score is computed.

### Trick

In each **trick**, every player plays exactly one card. The player holding the highest _qualifying_ card on the table wins the trick. What makes a card "qualifying" is not relevant to the app and is out of scope here.

Since every player plays one card per trick, the number of tricks in a hand always equals the number of cards in each player's hand: `tricks = r`.

### Trump color

Each hand may have a **trump color**, one of the four colors of the deck: red, green, yellow or blue. The players usually find it by turning over a card left after the deal. When every card is dealt there is none left, so they agree on a color or draw one. The app can record the color, and draw it, but it doesn't change the scores ([D45](./decisions.md#d45-the-owner-may-set-the-trump-color-of-a-hand)).

## Bidding

- Each player, in turn, says how many tricks they expect to win in that hand. That number is their **bid** (`a`).
- A different player opens the bidding in each hand (the **lead player**). The role rotates clockwise from one hand to the next.
- A bid must be between `0` and `r`, inclusive: `0 ≤ a ≤ r`. Nobody can bid more tricks than the hand has.
- Depending on the match's [bid sum rule](#bid-sum-rule), the sum of all bids may be further restricted, which mostly affects the last player to bid.

## Scoring

At the end of each hand, each player has a bid `a` and a number of tricks won `g`. Their **hand score** is:

| Situation                       | Hand score                                    | Example              |
| ------------------------------- | --------------------------------------------- | -------------------- |
| Hit the bid (`a = g`)           | `g × 10`                                      | bid 3, won 3 → `+30` |
| Hit a bid of zero (`a = g = 0`) | `0` (see [Zero bid scores](#zero-bid-scores)) | bid 0, won 0 → `0`   |
| Missed the bid (`a ≠ g`)        | `−10 × \|a − g\|`                             | bid 3, won 1 → `−20` |

In code terms:

```ts
function handScore(bid: number, tricksWon: number): number {
  if (bid === tricksWon) {
    return tricksWon * 10;
  }

  return Math.abs(bid - tricksWon) * -10;
}
```

A player's **total score** is the sum of their hand scores over the match (plus their starting score, if they joined late).

### Tiebreakers

Players are ranked by total score. When two or more have the same total, these criteria apply in order, each one only if the previous ones left them tied. In all of them, the higher value goes ahead ([D35](./decisions.md#d35-four-tiebreakers-before-a-shared-place)):

1. **Hands played** (`handsPlayed`): the hands the player was dealt into. A late joiner goes below someone who has played since the start.
2. **Hands without loss** (`handsWithoutLoss`): the hands in which the player's hand score was `0` or more.
3. **Sum of bids** (`totalBid`): `Σa` of the player over the match, which favors whoever bid more.
4. **Tricks won** (`totalTricksWon`): `Σg` of the player over the match, whether or not they hit their bids.

Only closed hands count. Players still tied after the four share the same place, and the next player has the place right after it: `1, 1, 2` ([D57](./decisions.md#d57-the-podium-always-has-its-three-steps)).

## Match settings

The players agree on these options when the match is created. They are stored in `MatchSettings`.

| Setting                 | Default | Options                               |
| ----------------------- | ------- | ------------------------------------- |
| `zeroBidScores`         | `false` | `true` / `false`                      |
| `zeroBidPoints`         | `+5`    | `−20` to `+20`, in steps of `5`       |
| `bidSumRule`            | `free`  | `free` / `mustEqual` / `mustNotEqual` |

The settings can change until the first hand is dealt. From then on they are fixed; only the match name and its players can still change ([D13](./decisions.md#d13-answers-to-open-questions)). A canceled hand doesn't count: if the owner cancels the first hand, nobody has scored yet and the settings can change again until the next deal.

### Zero bid scores

By default, hitting a bid of zero scores `0`. Some players prefer a variant in which hitting a zero bid earns points. When `zeroBidScores` is on, that variant applies, and a hit zero bid scores `zeroBidPoints`: from `−20` to `+20`, in steps of `5`.

### Cards per hand

The deck has **80 cards**, so each player can be dealt at most `⌊80 / j⌋` cards. For example, with 10 players the maximum is 8 cards per hand.

The owner picks the number of cards of each hand as they deal it. The app suggests one: 1 for the first hand, then the previous number plus the step between the last two hands (+1 after the first hand). At the maximum for the players at the table the suggestion stays there once and then turns back, and the same at 1: for example `7, 8 → 8` and `7, 8, 8 → 7`. There is no last hand: the match goes on until the owner closes it ([D13](./decisions.md#d13-answers-to-open-questions)).

### Bid sum rule

Let `Σa` be the sum of all bids in a hand. The three options are mutually exclusive:

- **`free`** (default): no restriction on `Σa`. Each bid only has to be between `0` and `r`.
- **`mustEqual`**: the sum of bids must equal the number of tricks, `Σa = r`. Bids can never add up to more than `r`, and the last player to bid is forced to bid the difference, `r − Σa` of the previous bids. Once the bids reach `r`, everyone still to bid is forced to bid `0`. The app fills in forced bids by itself ([D13](./decisions.md#d13-answers-to-open-questions)).
- **`mustNotEqual`**: the sum of bids must **not** equal the number of tricks, `Σa ≠ r`. It must end up above or below `r`, so the last player to bid cannot pick the value that would make the sum equal `r`.

### Late joiners

Players may join a match in progress. A player who joins after the first hand was closed is a late joiner (`lateJoiner`). Like everyone, they start with `0` points, and the players agree at the table on the score they should start with instead. The owner then sets it as that player's starting score (`startingScore`), while the match is receiving players and they are at the table ([D31](./decisions.md#d31-players-are-managed-only-while-the-match-receives-them)). It counts toward their total on the scoreboard. Only a late joiner's starting score can be changed; the other players always start at `0` ([D16](./decisions.md#d16-the-owner-sets-a-late-joiners-starting-score)).

### Players leaving

Only the owner takes a player off the table, and only between hands. A player who left no longer counts toward `j`, and so not toward the cards per hand either. They come back only when the owner reopens the match to players: the owner brings them back, or a user comes back on their own by joining again, keeping their seat and starting score. Once a hand was closed, a player who left keeps their record. Their past hands keep counting on the scoreboard ([D13](./decisions.md#d13-answers-to-open-questions)).

## Open questions

These points are not settled yet and should be decided before they are implemented. The zero bid score value, players leaving and `mustEqual` with earlier bids are settled in [D13](./decisions.md#d13-answers-to-open-questions).

- **Simplified scoring:** the current code has a `simplified` scoring mode (`+10` for any hit, `−10` for any miss). It is not part of the rules above, so it is unclear whether it should stay as a setting.
