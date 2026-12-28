# Glossary

All code, entities, database fields and documentation in this repository are written in English. The game itself is played in Portuguese, so this glossary maps the terms the players use at the table to the names used in the code.

See the [game rules](./rules.md) for how each concept works, the [requirements](./requirements.md) for how the app handles it, and the [decision log](./decisions.md) for why these names were chosen.

## Terms

| Português | English (code) | Meaning |
|---|---|---|
| Jogo | `Match` | A full session of Trunfo, from start to finish, with its players and scoreboard. Has one or more hands. |
| Jogador (no jogo) | `Player` / `MatchPlayer` | A person taking part in a match. `MatchPlayer` is the player within a specific match. |
| Dono do jogo | `owner` | The user who runs the match. Starts as its creator and can be transferred. |
| Jogador-usuário | `kind: 'user'` | A player with an account in the app, who bids and reports for themselves. |
| Jogador não controlado | `kind: 'guest'` | An avatar for someone playing offline. The owner records their values. |
| Quem entra no meio | `lateJoiner` | A player who joined after the first hand was closed. |
| Pontuação inicial | `startingScore` | The points a player starts with: `0`, or for a late joiner the score the players agreed on, set by the owner. |
| Partida | `Hand` | One deal of cards, played to the end: bidding, tricks and scoring. |
| Rodada de descarte (vaza) | `Trick` | One pass in which every player plays exactly one card; the highest qualifying card wins it. |
| Palpite (`a`) | `bid` | How many tricks a player says they will win in a hand. |
| Rodadas feitas (`g`) | `tricksWon` | How many tricks a player actually won in a hand. |
| Cartas por partida (`r`) | `cardsPerHand` | Cards dealt to each player in a hand. Always equals the number of tricks in that hand. |
| Cor-trunfo | `trumpColor` | The color of the deck that is trump in a hand: `red` (vermelho), `green` (verde), `yellow` (amarelo) or `blue` (azul). Optional, set by the owner. |
| Quem abre os palpites | `leadPlayer` | The player who bids first in a hand. Rotates clockwise. |
| Vez (de palpitar) | `playerTurn` | The player whose turn it is to bid. Not used in scoring, when every player reports tricks won at the same time. |
| Pontuação da partida | `handScore` | Points a player earned or lost in one hand. |
| Taxa de acertos | `hitRate` | Share of a player's bids that were hit, zero bids included. |
| Taxa de erros | `missRate` | Share of a player's bids that were missed. |
| Placar acumulado | `totalScore` | Sum of a player's hand scores over the match. |
| Posição no placar | `rank` | A player's place on the scoreboard, from 1. Players still tied after every tiebreaker share it. |
| Pódio | `podium` | The first three places among the players still at the table, shown above the scoreboard when the match is closed. Tied players share a place. |
| Critérios de desempate | `TIEBREAKERS` | What tells players with the same `totalScore` apart, in order (the four below). See [rules](./rules.md#tiebreakers). |
| Partidas jogadas | `handsPlayed` | How many closed hands a player was dealt into. On `Match`, how many hands were closed. |
| Partidas sem perder pontos | `handsWithoutLoss` | How many of a player's hands scored `0` or more. |
| Soma de palpites | `totalBid` | Sum of a player's bids over the match. |
| Total de rodadas feitas | `totalTricksWon` | Sum of the tricks a player won over the match. |
| Código do jogo | `code` | The 6 characters that let people join a match, and open it from the home page, while it is accepting players. |
| Conectados | `connected` / `presence` | Who has the match open right now, in the app. |
| Usar aqui | `instance` / `takeOver` | One tab or installed app in which a user has a match open. Only one at a time is in use for the owner and the players. |
| Observador | `spectator` | Someone who follows a match without playing in it, signed in or not. |
| Status do jogo | `MatchStatus` | The state the match is in. See [requirements](./requirements.md#match-status). |
| Coletando palpites | `bidding` | The hand phase in which players bid, one at a time. |
| Coletando resultados | `scoring` | The hand phase in which players report their tricks won, all at once. |
| Configurações do jogo | `MatchSettings` | Options agreed when the match is created (below). |

## Match settings

| Português | English (code) | Meaning |
|---|---|---|
| Acertar zero pontua | `zeroBidScores` | Whether hitting a bid of zero earns points. Off by default. |
| Pontos por acertar zero | `zeroBidPoints` | Points for a hit zero bid when `zeroBidScores` is on: `−20` to `+20` in steps of `5`, `+5` by default. |
| Regra da soma dos palpites | `bidSumRule` | `free`, `mustEqual` (sum of bids must equal `r`) or `mustNotEqual` (sum of bids must not equal `r`). |

## Variables used in the rules

| Symbol | Meaning |
|---|---|
| `j` | Number of players in the match (`2 ≤ j ≤ 20`). |
| `p` | Number of hands in the match (`p ≥ 1`). |
| `r` | Cards per hand, which is also the number of tricks (`cardsPerHand`). |
| `a` | A player's bid (`bid`). |
| `g` | Tricks a player won (`tricksWon`). |
| `Σa` | Sum of all bids in a hand. |

## Watch out

- **"Rodada" is not `Round`.** In Portuguese, *rodada* is a trick. In English, *round* usually means a whole deal. To avoid the clash, the code does not use `Round` at all.
- **"Partida" is not `Match`.** At the table, *partida* is one deal (`Hand`), while *jogo* is the whole session (`Match`).
- **`Game` is not used for the session.** It could be read as "the game of Trunfo" itself.
