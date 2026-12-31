# Product requirements

This document describes what the app should do, who can do what, and how a match moves from one state to the next. Domain terms follow the [glossary](./glossary.md), and the game itself is described in the [rules](./rules.md).

> **Target state.** These are the agreed requirements. The from-scratch rewrite on the `rewrite/from-scratch` branch implements all of them except the public list of match events. The app on `main` does not yet implement the public scoreboard, the `BIDDING` and `SCORING` status names, the transferable `owner`, the player `kind` or the locking of submitted values.

## Purpose

Trunfo replaces the paper or spreadsheet that someone at the table used to keep score. It records every bid and every hand result, so the scoreboard is visible to everyone and no single player, who is usually also playing, has to keep track of it alone.

Most of the time the app is the scoreboard, and the match owner runs the table: they set up each hand and open and close each phase. The other players who have an account can place their own bids when it is their turn and report their own results during scoring, and anyone can follow the match and its history.

## Access

| Who                                         | Can                                                                                                                                                                        |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Anyone with the match URL, signed in or not | View the scoreboard, the hand history and the match events (read-only).                                                                                                    |
| Any signed-in user                          | Create a match, join a match with its code while it is accepting players, and find any match in progress, to follow it.                                                    |
| Any signed-in user, on their own account    | Set the name and photo they show in matches ([D18](./decisions.md#d18-users-edit-their-public-profile), [D19](./decisions.md#d19-the-owner-drags-players-to-other-seats)). |
| A user player in the match                  | Place their own bid when it is their turn, and report their own tricks won during scoring.                                                                                 |
| The match owner                             | Everything listed under [Owner permissions](#owner-permissions).                                                                                                           |

The scoreboard is public so that anyone at the table can audit the match, even without an account.

A match is reached by its link, at any time, or by its code, while it is accepting players ([D26](./decisions.md#d26-a-match-has-a-code-to-join-it)). The user's own list (_Seus jogos_) has only the matches they own or take part in, plus any match offered to them as a pending ownership transfer ([D13](./decisions.md#d13-answers-to-open-questions)), and a match opened by link is not saved to it.

Below it, _Outros jogos em andamento_ lists, for signed-in users, every other match that is `AWAITING`, `BIDDING`, `PLAYING` or `SCORING`, newest first, so they can follow any of them without its link ([D38](./decisions.md#d38-signed-in-users-can-follow-any-match-in-progress)). It is hidden while there are none.

Each of the two lists shows six matches at first, offers included, and six more each time, independently of the other ([D50](./decisions.md#d50-the-home-page-shows-matches-six-at-a-time)). Both have a button for it, _Carregar mais_, and the last one on the page also loads more as the user scrolls to its end. The user's own list goes back as far as their 50 latest matches.

The security rules enforce this: anyone can read a match by its id, but a list only returns, to a signed-in user, the matches in those four statuses, the ones that have the user in `memberIds`, and the ones that have them in `offeredTo` for a pending offer.

The user's own list leaves out closed matches by default. A switch beside its title shows them, and the choice is kept on the device. A closed match offered to the user always shows, since it awaits an answer.

Who only follows a match, signed in or not, sees less of the table than the people in it ([D43](./decisions.md#d43-who-only-follows-a-match-sees-less-of-the-table)). A player who left counts as one of them; an owner who doesn't play does not.

| Status            | People at the table and the owner        | Everyone else                 |
| ----------------- | ---------------------------------------- | ----------------------------- |
| `PLAYERS_JOINING` | The players, with the match's code       | The players, without the code |
| `AWAITING`        | The table, waiting for the next hand     | No table                      |
| `BIDDING`         | The bids, their sum and whose turn it is | The bids and their sum        |
| `PLAYING`         | The bids and their sum                   | The same                      |
| `SCORING`         | The results as they come in              | No table                      |
| `CLOSED`          | No table: the podium and the scoreboard  | The same                      |

Everyone sees the scoreboard from the start of the match, with zeros until the first hand is closed, and the history and the players' pages once a hand was closed.

Everyone with a match open sees, above its name, how many players and how many spectators are connected to it, live ([D42](./decisions.md#d42-everyone-sees-how-many-people-follow-a-match)). A player counts once, on however many devices; everyone else counts as a spectator, an owner who doesn't play included. The counts are left out while the device is offline.

The owner and the players at the table use a match from one place at a time, one device and one tab, until it is closed ([D46](./decisions.md#d46-a-user-takes-part-in-a-match-from-one-place-at-a-time)). Opening it in a second place asks whether to use it there, which deactivates the first, or to go back to the home page. The deactivated one says so and offers the same choice. Different matches can be open at the same time, and who only follows a match can have it open anywhere.

## Match owner

- The user who creates a match becomes its **owner** (`owner`).
- Ownership can be transferred to another user at any time, even after the match is closed. There is always exactly one owner.
- A transfer is an offer the new owner accepts ([D13](./decisions.md#d13-answers-to-open-questions), [D15](./decisions.md#d15-ownership-passes-through-an-offer)). The owner offers the match to a user who played in any of the matches in the owner's list, players who left included. There is one offer at a time: a new one replaces it, and the owner can cancel it. Until the user answers, the match goes on as usual and stays the owner's.
- The offered match shows first in the user's list, marked as pending, with buttons to accept or decline; opening it shows the same choice. Accepting makes the user the owner and a member. The former owner keeps the match in their list only if they have a player record in it.
- The security rules enforce that only the owner makes or cancels an offer, that only the user it is offered to accepts or declines it, and who stays a member. They can't check that the user played with the owner, since a rule can't search other matches: the app limits the choice.
- While the match is in progress, from its start until it is closed (except when it receives players again before the first hand is dealt), the app warns the owner when their device's battery is below 25% and not charging, since the match would be left with nobody to run it. The warning stays in sight until the owner dismisses it or plugs the device in, and has a button to transfer the ownership. Only Chromium browsers (Chrome and Edge, on Android and computers) tell the app the battery level; elsewhere, such as on an iPhone, there is no warning ([D37](./decisions.md#d37-the-owner-is-warned-of-a-low-battery)).
- `createdBy` keeps who created the match and never changes.

### Owner permissions

The owner can:

- change the match settings, until the first hand is dealt (canceling that hand unlocks them again); after that, only the name ([D13](./decisions.md#d13-answers-to-open-questions));
- move the match from one status to the next, while the match is not closed;
- add, edit and remove players;
- choose the avatar of a `guest` player ([D23](./decisions.md#d23-the-owner-chooses-the-avatar-of-guests));
- set the players' order at the table;
- set the number of cards (`cardsPerHand`) of each hand, starting from the app's suggestion ([rules](./rules.md#cards-per-hand));
- set the player who opens the bidding (`leadPlayer`) of each hand;
- set, change or clear the trump color (`trumpColor`) of the hand in progress ([D45](./decisions.md#d45-the-owner-may-set-the-trump-color-of-a-hand));
- start and end hands;
- set whose turn it is (`playerTurn`);
- open and close the bidding phase;
- open and close the scoring phase;
- go back from `PLAYING` to `BIDDING` or from `SCORING` to `PLAYING`, keeping what was recorded;
- record bids and tricks won on behalf of any player;
- browse the match history, and correct any record while the match is not closed;
- transfer ownership;
- close the match;
- delete the match, once it is closed ([D51](./decisions.md#d51-the-owner-can-delete-a-closed-match)).

## Players

A player in a match (`MatchPlayer`) is one of two kinds (`kind`):

| Kind    | Português              | Meaning                                                                                                          |
| ------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `user`  | Jogador-usuário        | A person with an account in the app, linked by `userId`. They place their own bids and report their own results. |
| `guest` | Jogador não controlado | An avatar for someone playing at the table who is not using the app. The owner records their bids and results.   |

The owner can record values for any player, of either kind.

A `user` player shows the name and photo of their profile when they join. The photo is their account's, none, or a generated avatar. A `guest` starts without one, and the owner can choose a generated avatar for them in that match ([D23](./decisions.md#d23-the-owner-chooses-the-avatar-of-guests)). Anyone without a photo is shown by an avatar with the initials of their name ([D21](./decisions.md#d21-players-are-identified-by-their-avatar-and-name)). Changing the profile also changes their record in the matches they are in that are not closed; closed matches keep the name and photo they were played with ([D18](./decisions.md#d18-users-edit-their-public-profile)).

## Match status

A match is always in one of these states (`MatchStatus`). The owner moves the match from one state to the next.

```text
playersJoining ──► awaiting ──► bidding ──► playing ──► scoring ──┐
                      ▲                                           │
                      └───────────────────────────────────────────┘
                      │
                      ▼
                   closed
```

The diagram shows the normal flow. The owner can also close the match from any status, go back one phase from `PLAYING` (_Corrigir palpites_) or `SCORING` (_Retomar partida_) in the match menu, resume a hand left open there too ([D40](./decisions.md#d40-setting-the-status-by-hand-is-a-development-tool)), and reopen one closed without results ([Closing](#closing)).

| Status            | Value             | Português            | What happens                                                              |
| ----------------- | ----------------- | -------------------- | ------------------------------------------------------------------------- |
| `PLAYERS_JOINING` | `players joining` | Recebendo jogadores  | Signed-in users can join the match by themselves.                         |
| `AWAITING`        | `awaiting`        | Aguardando           | The match is in progress, between hands. The owner sets up the next hand. |
| `BIDDING`         | `bidding`         | Coletando palpites   | The active hand's bidding phase. Players bid one at a time.               |
| `PLAYING`         | `playing`         | Em jogo              | Cards are being played at the table. The app only shows the bids.         |
| `SCORING`         | `scoring`         | Coletando resultados | The active hand's scoring phase. Players report their tricks won.         |
| `CLOSED`          | `closed`          | Encerrado            | The match is over. The scoreboard stays public and read-only.             |

`BIDDING` and `SCORING` were called `PLAYERS_BIDDING` (`players bidding`) and `REPORTING_TRICKS` (`reporting tricks`). See [D5](./decisions.md#d5-keep-a-single-match-status-and-rename-the-hand-phases).

On the development server only, the owner can also set any status by hand ([D40](./decisions.md#d40-setting-the-status-by-hand-is-a-development-tool)). The rules below say what the app checks when the owner moves the match forward.

### Joining

- Each match has a unique code of 6 characters, shown on its page while it is `PLAYERS_JOINING`, only to the owner and the user players at the table. Typing it on the home page opens the match, signed in or not. In any other status the code opens nothing, and the app says the match is not accepting players; it works again if the owner reopens the match to players. The security rules enforce this ([D26](./decisions.md#d26-a-match-has-a-code-to-join-it)).
- Above the code, the same people see a QR code with the match's link and its code (`?pass=`), for others to scan. The app keeps the code in memory and takes it out of the address. Being the link, it opens the match in any status.
- Users can join a match by themselves only while it is `PLAYERS_JOINING`, and only with its code. Whoever scanned the QR code or typed the code on the home page is not asked for it; anyone else types it after pressing the Join button. The security rules enforce this ([D41](./decisions.md#d41-joining-a-match-takes-its-code)).
- At most 20 players can be at the table; players who left don't count. Joining, adding a player or bringing one back is refused while 20 are at the table, and the security rules enforce this.
- The owner adds and edits players only while the match is `PLAYERS_JOINING`, not in `BIDDING`, `PLAYING` or `SCORING` ([D31](./decisions.md#d31-players-are-managed-only-while-the-match-receives-them)). The players they add are `guest` players. A `user` player always joins by themselves, so no one is put in a match without agreeing ([D14](./decisions.md#d14-users-join-matches-by-themselves)). A player added or joining after the first hand is a late joiner. They start with `0` points, and the owner can then set the starting score the players agreed on ([D16](./decisions.md#d16-the-owner-sets-a-late-joiners-starting-score)).
- Between hands, the owner manages the players from the match menu (_Gerenciar jogadores_), which moves the match back to `PLAYERS_JOINING`: users can join by themselves again, and the owner can add, bring back and reorder players. When the players are set, the owner resumes the match, which goes back to `AWAITING`.
- Only the owner removes a player, and only between hands, never while a hand is dealt. A removed player becomes inactive: they don't count toward the 20 at the table or the cards per hand. Once a hand was closed, their record stays, even for a player who joined later and never played; before that, it is deleted. They come back only while the match is `PLAYERS_JOINING` and no hand is dealt: the owner brings any of them back, and a removed user can also come back on their own with the Join button, without the code, keeping their seat and starting score. The security rules enforce both ([D13](./decisions.md#d13-answers-to-open-questions)).
- A player keeps who they are once added: only their name and seat change, and a late joiner's starting score, so their `kind`, `userId`, `joinedAt` and `lateJoiner` never do, and neither does anyone else's starting score. The owner edits only the players at the table (their name, seat and, for a late joiner, starting score), at most two of them in one write, as a rename or a swap of two seats does, or the seats alone of any of them, as moving a player to another seat does; a player who left is renamed, or has their starting score set, after coming back. A `user` player changes only their own record's name and photo, from their profile. The security rules enforce this ([D14](./decisions.md#d14-users-join-matches-by-themselves), [D16](./decisions.md#d16-the-owner-sets-a-late-joiners-starting-score), [D18](./decisions.md#d18-users-edit-their-public-profile)).
- Hands already played keep their records. Each hand lists only the players dealt into it: a player who joined later is not in earlier hands, and a player removed later stays listed in the hands they played, marked as having left. The match scoreboard lists the players at the table; players who left show there, dimmed, only with the _incluir inativos_ switch on, a choice kept on each device ([D13](./decisions.md#d13-answers-to-open-questions)).

### Starting a hand

From `AWAITING`, the owner creates a hand by choosing its `cardsPerHand` and its `leadPlayer`. The match then moves to `BIDDING`.

### Trump color

- A hand can have a trump color (`trumpColor`): red, green, yellow or blue, the colors of the deck. It is optional, and only information: nothing in the match depends on it ([D45](./decisions.md#d45-the-owner-may-set-the-trump-color-of-a-hand)).
- Only the owner sets it, once the hand is dealt and until it is closed. Dealing never asks for it. They can also change it, clear it, or let the app draw one. The security rules enforce that no one else does.
- Everyone who sees the hand sees its color at the top, and the history keeps it.

### Bidding

- Players bid one at a time, in table order, starting with the `leadPlayer`.
- `playerTurn` holds the player whose turn it is. When the hand opens, it is the `leadPlayer`.
- Only the player whose turn it is can submit a bid. The app unlocks the bid control for that player alone.
- After a player submits, the turn passes to the next player in table order who has not bid yet, skipping bids already submitted. When every player has bid, `playerTurn` is cleared.
- The owner can set `playerTurn` to any player at any time, and can record a bid for any player by pressing their row.
- The owner's screen shows the bid control for whoever has the turn, user or guest, in that player's row, so the owner can enter every bid one at a time in order. A user player who is not the owner sees the control only on their own turn.
- Under `mustEqual`, the bids that can only take one value are filled in by the app in the same write as the bid that forces them: `0` for everyone left once the bids reach `r`, and `r − Σa` for the last player, who is never asked ([D13](./decisions.md#d13-answers-to-open-questions)).
- The card at the top of the bidding screen shows the sum of the bids placed so far (`Σa`), for everyone following the match. It stays face down until the first bid. Only the people at the table and the owner see whose turn it is.
- The match can move to `PLAYING` only when every player has a bid and the bids follow the match's [bid sum rule](./rules.md#bid-sum-rule).

### Playing

- The cards are played at the table. The app does not record individual tricks.
- The owner moves the match to `SCORING` when the hand has been played.

### Scoring

- There is no turn order. Every player reports their tricks won at the same time.
- `playerTurn` is not used.
- The owner's screen collects one result at a time, in bidding order from the `leadPlayer`: it shows the control in the row of the first player, user or guest, who has not reported yet. Results reported meanwhile by the players themselves are skipped.
- The owner can also record or correct the result of any player, in any order, by pressing their row. Here and in bidding, the whole row does it for the owner, so the player's avatar and name don't open their page ([D48](./decisions.md#d48-names-dont-leave-the-owners-entry-screens)).
- The owner can close the hand only when every player has reported and the reported tricks add up to the number of tricks in the hand: `Σg = r`.
- If they don't add up, the app blocks closing the hand. The table sorts out offline who reported the wrong number, and the owner corrects it.
- When the owner closes the hand, the hand scores are computed and the match goes back to `AWAITING`. There is no last hand: only the owner closes the match ([D13](./decisions.md#d13-answers-to-open-questions)).

### Locking submitted values

- A bid or a tricks-won value is `null` until it is submitted.
- Once a player submits a value, they cannot change it themselves.
- To fix it, the owner records the correct value on the player's behalf, by pressing the player's row.
- In bidding, the owner can instead give the player another chance, from the row's menu, by setting `playerTurn` back to them, which unlocks their bid so they can submit it again. In scoring there is no such action ([D32](./decisions.md#d32-only-the-owner-corrects-a-result)).

### Keyboard

Whoever has a keyboard can enter their numbers and, as the owner, run a whole hand without a mouse ([D24](./decisions.md#d24-the-owner-runs-a-hand-from-the-keyboard)):

- Digits and arrow keys select a bid, a result or the cards per hand. Enter records a bid or a result. Selecting never saves anything.
- Two digits typed one after the other make one number when it exists in the hand: `1` `0` is 10 with 10 cards or more, and 0 with fewer.
- Ctrl + Enter (or Cmd + Enter) runs the main action of the phase: start the match, deal, open the bidding with the chosen cards, start playing, collect the results and close the hand. Enter alone never does, unless the button itself is in focus ([D53](./decisions.md#d53-ctrl--enter-moves-the-match-on)).
- A number typed for a player who submits it themselves meanwhile is dropped, never recorded for the next player.
- With no number selected, Backspace opens the last bid or result the owner recorded in the phase, for correction. It needs Enter to save, like any other.
- While collecting the results, Page Down and Page Up choose whose result comes next, without saving anything.
- Correcting a past hand, the bids and results are typed, with Tab between them, where the hints are shown. Phones keep the lists. Enter saves there, and also when renaming a player or setting a starting score.
- Letters open the less frequent actions: `J` adds a player while the match is receiving them (between hands, it first moves the match there, as the menu does; in `BIDDING`, `PLAYING` and `SCORING`, it does nothing), `C` opens the settings, `X` cancels the hand, `E` closes the match, `L` shares the link of the match and, on the home page, `N` starts a match. Each works only for whoever can do it, when they can. `X` and `E` ask first.
- `?` lists the keys that work at the moment. The same list has a switch, kept on each device, that limits the keys to the control in focus.
- On the match page, the shortcuts and the button that lists them are only for the owner, playing or not, and the players at the table. Whoever just watches has neither ([D52](./decisions.md#d52-spectators-see-fewer-buttons)).

### History

- The history lists every closed hand, newest first, with its cards and trump color. Each opens the hand's page.
- While the match is not closed, the owner can correct the bids and tricks won of any past hand, from its page. Scores are recomputed from the corrected values.
- Everyone else sees the history and the hands read-only.

### Hand page

Each closed hand has a page of its own in the match ([D55](./decisions.md#d55-each-hand-has-a-page-inside-the-match)). It is public and live, like the scoreboard.

- It opens from the history, and leads to the hands right before and after it. Going back returns to the match as it was.
- It lists each player's bid, tricks won and hand score, in the order of the table, and marks who bid first.
- It shows the scoreboard as the hand left it, among who played it, with the places each player gained or lost. Someone in their first hand is marked as such, and the first hand of the match has no changes.
- It also shows the table's hit rate next to the one of the whole match, the sum of the bids against the number of tricks, the hand scores as a chart, the highest and lowest scores and who made them, the points won and lost, the average score, how many players won more or fewer tricks than they bid, and how long the hand took from the deal to the close.

### Scoreboard

- Players are ranked by total score, then by the [tiebreakers](./rules.md#tiebreakers). Those still tied show the same place.
- A note below the scoreboard lists the tiebreakers in order, for everyone following the match ([D35](./decisions.md#d35-four-tiebreakers-before-a-shared-place)).
- When the ranking changes, each player slides from the place they had to the new one ([D58](./decisions.md#d58-players-slide-to-their-new-place-in-the-ranking)).

### Player page

Each player has a page of their own in the match, with only their data ([D29](./decisions.md#d29-each-player-has-a-page-inside-the-match)). It is public and live, like the scoreboard.

- It opens from the player's name in any list of players of the match (scoreboard, a hand's page, bids, results and the players at the table), once a hand was closed. For the owner, the bids and results are the exception ([D48](./decisions.md#d48-names-dont-leave-the-owners-entry-screens)). Going back returns to the match, or to the hand, as it was: the same tab and scroll.
- It lists every closed hand with the player's bid, tricks won, hand score and running total, and marks the hands they were not dealt into. For a late joiner, it ends with their starting score.
- The hit rate counts every hit bid, a hit zero bid included even when it scores nothing. Hit zero bids are also counted apart. The miss rate is the rest.
- It also shows the running total as a chart, how often each bid was hit, the points won and lost, the best and worst hands, the average hand score, the longest run of hits, and how many times the player won more or fewer tricks than they bid.

### Closing

- The owner can close the match from any status. A closed match accepts no more bids, results, player changes, corrections to past hands or status changes. Transferring ownership is the only change still allowed, besides reopening a match without results and deleting it.
- Closing asks first. With a hand in progress, the confirmation warns that it won't count in the scoreboard.
- A closed match shows the podium: everyone in the first, second and third places among the players still at the table. Who left before the end is not on it ([D39](./decisions.md#d39-a-match-closed-without-results-can-be-reopened)). Tied players share their place, with their avatars stacked and their names joined ([D44](./decisions.md#d44-tied-players-are-stacked-on-the-podium)), so there can be more than three people on it. The three steps always show, and one that nobody reached is empty ([D57](./decisions.md#d57-the-podium-always-has-its-three-steps)).
- The final scoreboard sits below the podium, in the same card, instead of in the side panel of wide screens. On phones both are in the _Placar_ tab, which is the one that opens, and there is no _Mesa_ tab ([D56](./decisions.md#d56-a-closed-match-shows-the-scoreboard-below-the-podium)).
- A match closed with no closed hand has no results, so it shows an empty state instead of the podium and the scoreboard. There, its owner can reopen it: it goes back to `PLAYERS_JOINING`, and a hand that was in progress is discarded. The security rules enforce this ([D39](./decisions.md#d39-a-match-closed-without-results-can-be-reopened)).

### Deleting

- The owner can delete a closed match, with or without results, from its menu. One under way has to be closed first ([D51](./decisions.md#d51-the-owner-can-delete-a-closed-match)).
- Deleting asks first, and can't be undone. The match goes for everyone, with its hands, its scoreboard and its players' pages: it leaves the lists of who took part in it, and its link opens _Jogo não encontrado_.
- The security rules enforce who deletes a match and when.

## Installing the app

The app can be installed on the phone. It offers this in a message at the bottom of the screen ([D30](./decisions.md#d30-the-app-offers-its-own-installation)), only when all of these hold:

- the user is signed in;
- the device's screen is taller than wide, and so is the page, so a phone on its side gets no offer;
- the browser can install the app and doesn't have it installed. Safari doesn't tell a page that the app is installed, so there only the installed app itself gets no offer.

_Instalar_ opens the browser's own installation window. Safari on an iPhone has none, so there the message says how to do it by hand. After a no, or after _Entendi_ in Safari, the offer stays away from that device for 30 days. It gives its place to the notice of a new version and to the short messages about what the person just did, and comes back after them.

## Open questions

Ownership transfer is settled in [D13](./decisions.md#d13-answers-to-open-questions).

- **Audit trail:** whether owner corrections to past hands should be listed as match events, so anyone can see what changed and who changed it.
- **Reopening:** whether a closed match with results can be reopened by the owner.
