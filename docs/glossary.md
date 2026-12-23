# Glossary

All code, entities, database fields and documentation in this repository are written in English. The game itself is played in Portuguese, so this glossary maps the terms the players use at the table to the names used in the code.

See the [game rules](./rules.md) for how each concept works, the [requirements](./requirements.md) for how the app handles it, and the [decision log](./decisions.md) for why these names were chosen.

## Terms

| Português                 | English (code)           | Meaning                                                                                                         |
| ------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Jogo                      | `Match`                  | A full session of Trunfo, from start to finish, with its players and scoreboard. Has one or more hands.         |
| Jogador (no jogo)         | `Player` / `MatchPlayer` | A person taking part in a match. `MatchPlayer` is the player within a specific match.                           |
| Dono do jogo              | `owner`                  | The user who runs the match. Starts as its creator and can be transferred.                                      |
| Jogador-usuário           | `kind: 'user'`           | A player with an account in the app, who bids and reports for themselves.                                       |
| Jogador não controlado    | `kind: 'guest'`          | An avatar for someone playing offline. The owner records their values.                                          |
| Quem entra no meio        | `lateJoiner`             | A player who joined after the first hand was closed.                                                            |
| Pontuação inicial         | `startingScore`          | The points a player starts with: `0`, or for a late joiner the score the players agreed on, set by the owner.   |
| Partida                   | `Hand`                   | One deal of cards, played to the end: bidding, tricks and scoring.                                              |
| Rodada de descarte (vaza) | `Trick`                  | One pass in which every player plays exactly one card; the highest qualifying card wins it.                     |
| Palpite (`a`)             | `bid`                    | How many tricks a player says they will win in a hand.                                                          |
| Rodadas feitas (`g`)      | `tricksWon`              | How many tricks a player actually won in a hand.                                                                |
| Cartas por partida (`r`)  | `cardsPerHand`           | Cards dealt to each player in a hand. Always equals the number of tricks in that hand.                          |
| Quem abre os palpites     | `leadPlayer`             | The player who bids first in a hand. Rotates clockwise.                                                         |
| Vez (de palpitar)         | `playerTurn`             | The player whose turn it is to bid. Not used in scoring, when every player reports tricks won at the same time. |
| Pontuação da partida      | `handScore`              | Points a player earned or lost in one hand.                                                                     |
| Placar acumulado          | `totalScore`             | Sum of a player's hand scores over the match.                                                                   |
| Status do jogo            | `MatchStatus`            | The state the match is in. See [requirements](./requirements.md#match-status).                                  |
| Coleta de palpites        | `bidding`                | The hand phase in which players bid, one at a time.                                                             |
| Coleta de resultados      | `scoring`                | The hand phase in which players report their tricks won, all at once.                                           |
| Configurações do jogo     | `MatchSettings`          | Options agreed when the match is created (below).                                                               |

## Match settings

| Português                  | English (code)  | Meaning                                                                                                |
| -------------------------- | --------------- | ------------------------------------------------------------------------------------------------------ |
| Acertar zero pontua        | `zeroBidScores` | Whether hitting a bid of zero earns points. Off by default.                                            |
| Pontos por acertar zero    | `zeroBidPoints` | Points for a hit zero bid when `zeroBidScores` is on: `−20` to `+20` in steps of `5`, `+5` by default. |
| Regra da soma dos palpites | `bidSumRule`    | `free`, `mustEqual` (sum of bids must equal `r`) or `mustNotEqual` (sum of bids must not equal `r`).   |

## Variables used in the rules

| Symbol | Meaning                                                              |
| ------ | -------------------------------------------------------------------- |
| `j`    | Number of players in the match (`2 ≤ j ≤ 20`).                       |
| `p`    | Number of hands in the match (`p ≥ 1`).                              |
| `r`    | Cards per hand, which is also the number of tricks (`cardsPerHand`). |
| `a`    | A player's bid (`bid`).                                              |
| `g`    | Tricks a player won (`tricksWon`).                                   |
| `Σa`   | Sum of all bids in a hand.                                           |

## Watch out

- **"Rodada" is not `Round`.** In Portuguese, _rodada_ is a trick. In English, _round_ usually means a whole deal. To avoid the clash, the code does not use `Round` at all.
- **"Partida" is not `Match`.** At the table, _partida_ is one deal (`Hand`), while _jogo_ is the whole session (`Match`).
- **`Game` is not used for the session.** It could be read as "the game of Trunfo" itself.
