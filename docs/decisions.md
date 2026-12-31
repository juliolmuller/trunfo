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

## D13. Answers to open questions

**Date:** 2026-12-15 · **Updated:** 2026-12-17 · **Status:** accepted, not yet implemented

The rewrite first picked provisional answers for some open questions in the [rules](./rules.md#open-questions) and [requirements](./requirements.md#open-questions). Ju settled them as follows. The app on `rewrite/from-scratch` still follows the provisional answers until a later PR implements these.

- **Zero bid score value:** `zeroBidScores` stays as a switch, off by default (a hit zero bid earns nothing). When it is on, a slider sets the points, from −20 to +20 in steps of 5.
- **Settings after the start:** once the first hand has started, only the match name and its players can change. The other settings are fixed.
- **Ownership transfer:** only a `user` can own a match. The owner offers the match to any `user` who played in any of the owner's matches, so the choice is limited to people they already know. The offer waits until the recipient accepts; meanwhile the match goes on normally and still belongs to the current owner, who can cancel the offer. The recipient sees the offered match at the top of the list where their own matches appear, marked as pending, and may get an in-app notice. This is the one way a match they haven't joined reaches their list: it stays there only as a pending offer, which they accept or decline, and leaves the list if the offer is declined or cancelled.
- **Players leaving:** only the owner removes a player, and only between hands. A removed player becomes inactive: they don't count toward the cards per hand or similar limits. They come back only when the owner reopens the match to players (`PLAYERS_JOINING`).
- **Showing inactive players:** a hand lists only the players dealt into it, and marks one who has since left. The scoreboard for the whole match hides inactive players, shown dimmed only when an *incluir inativos* switch is on (a local, per-device choice).
- **`mustEqual` with earlier bids:** each bid is limited to what still fits in `r`, so the sum can never go over. Bids that are forced (every player still to bid must bid 0, or the last player must bid `r − Σa`) are filled in by the app, without asking those players. In every case the last player's bid is automatic.
- **Cards per hand:** there is no cards sequence setting; this supersedes `cardsSequence` in [D4](#d4-group-the-agreed-variants-in-matchsettings). The owner picks the number of cards for each hand, and the app suggests one: 1 for the first hand; then the previous number plus the step between the last two hands (+1 when there is only one). When the last two hands had the same number, the step is −1 at the maximum for the players at the table and +1 otherwise, so the suggestion stays at the maximum once and then turns back (for example 7, 8 → 8 and 7, 8, 8 → 7), and the same at 1. The suggestion is always kept between 1 and the maximum for the players at the table now, so after players join it never goes over the lower maximum (for example 7, 8 with a maximum that dropped to 6 → 6).
- **Last hand:** there is no last hand. Only the owner closes the match, deliberately.

## D14. Users join matches by themselves

**Date:** 2026-12-17 · **Status:** accepted

The owner can add `guest` players, but not `user` players. A user joins a match by themselves, while it is `PLAYERS_JOINING`, so a match never shows up in someone's list without their agreeing to it, except as a pending ownership offer ([D13](#d13-answers-to-open-questions)), which they accept or decline. To bring a user in after the start, the owner moves the match back to `PLAYERS_JOINING` between hands. The security rules enforce the part that keeps a match out of someone's list: a user becomes a member of a match (`memberIds`) only by joining it themselves, and a player the owner adds must be a `guest`. One gap remains: the rules trust the owner's later edits to existing player records, so an owner could turn a guest into a `user` record under another user's id. That user still doesn't get the match in their list, but could no longer join it under their own id. The players part of D13 will make `kind` and `userId` fixed once a player is added.

## D15. Ownership passes through an offer

**Date:** 2026-12-18 · **Status:** accepted · **Supersedes:** the direct ownership transfer of [D6](#d6-give-each-match-a-transferable-owner); details the ownership transfer answer of [D13](#d13-answers-to-open-questions)

Ju settled the details of the ownership transfer in D13 as follows, and the app on `rewrite/from-scratch` implements them, which completes D13.

- **Every transfer is an offer.** Even a user who plays in the match takes it by accepting; the owner can no longer hand it over directly.
- **Who can receive it:** every `user` player, active or not, of the matches in the owner's list, other than the owner. A security rule can't search other matches, so only the app enforces this.
- **One offer at a time.** A match has one owner, so a new offer replaces the pending one. The owner can also cancel it, in any status, a closed match included.
- **Each offer has its own id** (`offerId`) and the time it was made (`offeredAt`), which the security rules stamp with the time of the write. Accepting, declining or cancelling acts only on the offer the person saw, so a stale screen can't answer a newer offer, even one that reuses an id.
- **On accepting**, the user becomes the owner and a member. The former owner stays a member, keeping the match in their list, only if they have a `user` player record in it.
- **Notice:** the pending card at the top of the user's list is the only one. The user can open the match before answering, as anyone with its link can.
- **What the offer shows:** the match keeps the recipient's id and name while the offer is pending. Like the player records, they are readable by anyone with the match's link.

## D16. The owner sets a late joiner's starting score

**Date:** 2026-12-20 · **Status:** accepted · **Supersedes:** the `lateJoinStartingScore` setting of [D4](#d4-group-the-agreed-variants-in-matchsettings)

Ju found that a starting score for late joiners doesn't belong in the match settings: someone joining in the middle is rare, and the players agree on that score at the table, when it happens, rather than in advance. So:

- `lateJoinStartingScore` is no longer a setting. Every player, late or not, joins with `0` points.
- A player who joins after the first hand was closed is marked `lateJoiner` on their record, which never changes afterwards.
- The owner can change a late joiner's `startingScore` from the player's menu, at any time while they are at the table and the match is not closed. Like a rename, it waits for a player who left to come back: the security rules can only check the records of the players at the table. They allow that change on late joiners' records only; everyone else's starting score stays `0`.
- Matches and player records stored before this change still load: the old setting is ignored, and a record without `lateJoiner` counts as not a late joiner. The rules also accept a new player written the previous app version's way, without `lateJoiner` and, for a late joiner, with the match's former `lateJoinStartingScore` (`0` when it has none), so joining keeps working while the rules are deployed ahead of the app. Such a record keeps that score, as before this change, and the owner can't change it. Once every client runs the new app, a follow-up can require `lateJoiner` on every new player.

## D17. The scoreboard is a resizable side panel on wide screens

**Date:** 2026-12-20 · **Status:** accepted

Ju asked for the scoreboard to work like a split screen on laptops and TVs, and for the first screens of a match to stay simple. So:

- On wide screens, the scoreboard is a panel fixed at the left edge of the screen, under the app bar, that stays in place while the page scrolls. The rest of the match page (the current hand, the players and the history) sits beside it.
- The divider between the two resizes both. It can be dragged, or focused and moved with the arrow keys (Shift for bigger steps, Home and End for the narrowest and widest). A double click brings it back to its starting width. The width is kept on each device, like the _incluir inativos_ switch, and the panel never goes past half the screen.
- Until the first hand is dealt there is no score to show, so the scoreboard is hidden: no side panel on wide screens and no _Placar_ tab on phones.
- For the same reason the history is hidden until the first hand is closed, in any phase of the match: no history below the table on wide screens and no _Histórico_ tab on phones. Before the first hand, with only the table left, phones show it without any tabs.

## D18. Users edit their public profile

**Date:** 2026-12-20 · **Status:** accepted

Ju asked for each user to choose the name and photo others see, instead of always showing their Google account's, and for an avatar generator, so someone without a photo of their own still gets one. So:

- **Profile:** each user has a profile (`users/{userId}`: `name`, `photoURL`, `updatedAt`) that only they read and write. Until they save one, the app shows their account's name and photo, as before. The name follows the same 1 to 40 characters as a player's.
- **Photo:** the account's photo, no photo, or an avatar generated by [DiceBear](https://www.dicebear.com)'s HTTP API from a random seed, in one of a few styles released under CC0 (`thumbs`, `lorelei`, `notionists`, `open-peeps`, `pixel-art`, `shapes`), so no credit is owed. The URL is pinned to API version `10.x`, so a saved avatar keeps its look.
- **Photo hosts:** a photo used to come only from Google's photo host, so a public scoreboard never made its viewers load an image from elsewhere. DiceBear's API is now the one other host. The security rules accept only its exact URL shape (version, offered style and a letters-and-digits seed, no other options), so it can't be used to load anything else or to tell one viewer from another.
- **Matches:** a player record keeps its own copy of the name and photo. Saving the profile also updates the user's own record in every match they are a member of that is not closed, players who left included; closed matches keep the name and photo they were played with. The security rules let a user change their own record's `name` and `photoURL`, and nothing else, while the match is not closed. A rename by the owner in an open match is replaced by the user's next profile change.
- **Without a Google photo:** Google gives every account a `photoURL`, a letter on a colored background when the user set no photo of their own, so "the account's photo" is always offered for Google sign-in.

## D19. The owner drags players to other seats

**Date:** 2026-12-21 · **Status:** accepted

Ju asked to replace the up and down arrows of the players list with drag and drop, with motion polished enough to show the family. So:

- The owner moves a player to another seat by dragging their row by its grip, with a mouse or a finger, from the keyboard (space or enter to pick the player up, the up and down arrows to move, space or enter to drop, Esc to cancel), or by the move actions in the player's menu, which give a single-pointer alternative to dragging (WCAG 2.2 SC 2.5.7). Each step is announced to screen readers in Portuguese, with the seat number the player really has.
- While a player is dragged, the other rows slide out of the way and every seat card shows the seat it would get. On drop, the row settles into place and lights up for a moment. Devices that ask for reduced motion get none of this motion.
- A move takes the new seat and moves every player in between by one seat, so one move can change the seats of many records. The update rule for the owner checks at most two records at once (a rename, or a swap of two seats), so the security rules have a rule of their own for a write that changes only seats: every record it changes belongs to a player at the table, and only its seat changed, to a whole number of at least 1.
- Every rule of a request shares Firestore's budget of 1,000 evaluated expressions, and each record costs part of it. So a move is one atomic transaction, bound to the table the owner saw, while it changes up to 10 seats; a longer one, only possible on a table of 11 or more, is saved in hops of up to 10 seats toward the new seat. Each hop is a complete, valid table order, so a failure midway leaves the player in a seat on the way. The owner sees the final order right away; others may see the player pass through a seat on the way. Each move is bound to the order shown on screen when it was chosen, and the list keeps showing the chosen order while those intermediate snapshots arrive. A move saved in hops holds a reservation on the match (`seatMove`, the holder's user id in `seatMoveBy`, and the time of its latest hop in `seatMoveAt`) from its first hop to its last: each hop renews the stamp as proof that it still holds the reservation, and the holder clears it with a fresh stamp. `startHand` refuses to deal while it is live and clears it when it was abandoned; the holder may renew or clear it, while any other session may take it over or clear it only after 30 seconds by the server's clock, as enforced by the security rules, so an owner whose clock is ahead can't clear a live reservation. The rules also turn away a seat or roster change that leaves a live reservation untouched, so an older tab or another session can't break the move, while name and profile updates stay allowed. A hop refuses to run if the reservation is gone, and the rules accept a hand only when no reservation remains on the match, so a hand never takes an intermediate order, even from another session of the owner.
- The drag and drop comes from [dnd kit](https://dndkit.com) (`@dnd-kit/core` and `@dnd-kit/sortable`): MUI has no sortable list, and dnd kit supports React 19, touch, the keyboard and screen readers.

## D20. Vercel publishes the security rules

**Date:** 2026-12-22 · **Status:** accepted

Twice, a pull request changed the Firestore security rules and nobody published them after the merge, so the released app was refused: first when creating a match, then when dragging players to other seats. Ju asked for the deploy on Vercel to publish them. So:

- The Vercel build of the release branch publishes `firebase/firestore.rules` after building the app and before Vercel releases it. If that fails, the build fails, so the app never goes ahead of its rules.
- Only the release branch publishes. Every deployment uses the same Firebase project, so a preview that published its rules would put unreviewed permissions in front of everyone.
- The build signs in with a service account that can only manage rules, kept in a Vercel variable limited to the release branch.
- Indexes are still deployed by hand: they seldom change, and the CLI doesn't wait for a new one to finish building.

## D21. Players are identified by their avatar and name

**Date:** 2026-12-22 · **Status:** accepted

Ju found that the seat number shown beside each player means nothing to the people at the table, and asked to drop it everywhere. This replaces the seat card of [D12](#d12-use-the-elfer-raus-card-as-the-visual-identity) and the seat numbers shown while dragging in [D19](#d19-the-owner-drags-players-to-other-seats); the rest of both stands. So:

- A player is shown by their avatar and name in every list, table and panel, the podium included. The seat still sets the table order, but its number is not shown on screen. The drag and drop still announces the place in the order to screen readers, which have no other way to tell where the player is.
- The avatar is the photo of their profile. Without one, or when it fails to load, it is the initials of their first and last names, or one letter for a single name. Guests always get initials.
- Initials sit on one of the four deck colors, picked from the player's id, so the color stays the same when the table is reordered or the player is renamed. Two players may share a color: the name tells them apart.
- Bid cards are orange in every phase. They used to take the color of the seat while the hand was played.

## D22. Phones show the match tabs at the bottom of the screen

**Date:** 2026-12-22 · **Status:** accepted

Ju asked for the _Mesa_, _Placar_ and _Histórico_ tabs to sit at the bottom of small screens, so the app feels like a native Android one. So:

- Wherever the match shows tabs (below the `md` breakpoint), they are a bar fixed at the bottom edge of the screen, above the phone's safe area, each with an icon and its label. When each tab shows is unchanged ([D17](#d17-the-scoreboard-is-a-resizable-side-panel-on-wide-screens)), and so are wide screens.
- They stay tabs for assistive technology: only their place and look changed.
- Opening a tab starts its section at the top of the page, since the bar can be reached from anywhere down the page.
- The end of the page and the messages at the bottom of the screen always stay clear of the bar.

## D23. The owner chooses the avatar of guests

**Date:** 2026-12-23 · **Status:** accepted

With avatars now identifying every player ([D21](#d21-players-are-identified-by-their-avatar-and-name)), Ju asked for the owner to be able to change the avatar of players without an account. This replaces "Guests always get initials" in D21; the rest of it stands. So:

- A guest still starts with the initials of their name. From the player's menu, the owner can give them a generated avatar, in the same styles and with the same picker a user has in their profile ([D18](#d18-users-edit-their-public-profile)), or go back to the initials.
- The avatar is the guest's `photoURL`, kept in the match like their name, so it shows wherever a player is shown, to everyone, and only in that match.
- Like a rename, it can change in any phase until the match is closed, while the guest is at the table.
- The owner can't change a user player's photo: it comes from that person's profile. The security rules enforce both, and accept only a generated avatar or none for a guest, never a photo from an account.

## D24. The owner runs a hand from the keyboard

**Date:** 2026-12-23 · **Status:** accepted

Ju asked for easier data entry on a computer, mainly for the owner: typing the numbers, using the arrows, and shortcuts to run the match. So:

- The match page hears the keyboard wherever the focus is, and gives each key to the number being entered, then to the main action of the phase. Moving the focus to the cards at each turn was considered: a click anywhere else would break it, and the focus would jump whenever a player submits from their phone.
- Typing only selects. Enter records, so the app never guesses whether a number is complete. A second digit joins the first within 1.5 seconds, when the result is within the hand.
- Up and right increase, down and left decrease, as in a [slider](https://www.w3.org/WAI/ARIA/apg/patterns/slider/).
- Enter also moves the match to its next phase, but only one second after that becomes possible, so a double tap on the last bid doesn't.
- When someone else's submission moves the entry to another player, the number being typed is dropped, the owner is told, and the keys are ignored for one second.
- Text fields, open menus and dialogs, and combinations with Ctrl, Alt or Cmd keep their keys.
- The hints show only on devices with a mouse or a touchpad, or once a key or the switch below was used, so phones stay as they were. While the keys are off, the button that opens their list shows everywhere, so they can be turned back on.
- The keys can be turned off on each device, which [WCAG 2.1.4](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html) requires of single-character shortcuts.

## D25. One letter for each less frequent action

**Date:** 2026-12-23 · **Status:** accepted

Follows [D24](#d24-the-owner-runs-a-hand-from-the-keyboard), for what isn't part of running a hand:

- One letter each, without Ctrl or Alt, which belong to the browser. The letters come from the words on the screen: `J`ogador, `C`onfigurações, `S`tatus, `E`ncerrar, `L`ink, `N`ovo jogo. `X` cancels the hand, since `C` was taken.
- The letters show in the menus, at the right of each item, and work there while the menu is open.
- `X` and `E` only open the confirmation, which starts with the focus on Cancelar, so a letter followed by Enter never discards anything.
- Transferring ownership and removing a player have no letter: they are rare, and hard to undo.
- Backspace corrects only what this device's owner recorded in the current phase, and opens a window instead of undoing: the match has no history of single values to go back to, and an undo could overwrite what a player submitted since.
- The home page follows the same switch, which is on the match page.

## D26. A match has a code to join it

**Date:** 2026-12-23 · **Status:** accepted

The home page had a field to paste a match link. Ju pointed out that whoever has the link can open it in the browser, and asked for the original idea instead: a unique code of 6 characters per match, which opens it only while it is accepting players. So:

- The code has capital letters and digits, without `0`, `O`, `1`, `I` and `L`, which are easily mistaken for each other when read across the table. Case, spaces and hyphens don't matter when typing it.
- `matchCodes/{code}` holds the id of the match the code opens, and the match keeps its `code`. Both are written at once, and the security rules never let a code be replaced, so no two matches share one. A query on the matches was considered: it would need them to be listable, and nothing would keep codes unique.
- The rules let a code be read only while its match is `PLAYERS_JOINING`, so the limit holds outside the app too, for the owner as well. The match itself stays public to whoever has its link, in any status.
- A match keeps its code for good, so reopening it to players makes the same code work again.
- A match created before this gets its code when its owner opens it while it is accepting players.

## D27. Pages change with Android's own motion

**Date:** 2026-12-23 · **Status:** accepted

Ju asked for a transition between pages, using something standard on Android so the app feels native. So:

- Every page changes with Material 3's [shared axis](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md#shared-axis): the old page slides a little and fades out while the new one slides in, with the distance, duration and easing of Android's own component library.
- Going deeper comes from the right. Going back comes from the left: a link to the home page always goes back, and the browser's or the phone's buttons follow the history.
- The top bar, the bottom tabs and the messages stay in place. A touch while the page moves ends the motion, so the tap isn't lost.
- The match's bottom tabs use Material's [fade through](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md#fade-through) instead, since they are side by side and none is deeper than another. Only the section that comes in is animated.
- It is built on React's `<ViewTransition>`, which React Router recommends over its own deprecated option, so no library was added. React skips it for the back button, so the root route puts those navigations off until the browser's event is over.
- When the browser draws its own transition, as for a swipe back, the app adds none. Pages don't move either with reduced motion, nor in browsers without view transitions. The tabs' motion is plain CSS, so only reduced motion turns it off.
- A page now opens at its top. It used to keep how far down the last one was scrolled.

## D28. Past hands are typed, and results come in any order

**Date:** 2026-12-23 · **Status:** accepted

Completes the plan started in [D24](#d24-the-owner-runs-a-hand-from-the-keyboard):

- Correcting a past hand uses number fields where there is a keyboard. A hand of 20 players has 40 values, and a list for each takes a click, a search and another click. Phones keep the lists, which are easier to tap.
- A number above the cards per hand stays in its field with the reason, instead of being cut to the maximum, so a typo is never saved as another number.
- Page Down and Page Up move the entry between the players without a result. Digits and arrows were taken by the number itself, and Tab must keep moving the focus.
- After a result entered out of order, the entry goes back to the first player missing in table order, so nobody is skipped.

## D29. Each player has a page inside the match

**Date:** 2026-12-24 · **Status:** accepted

Ju asked for a page with one player's statistics in a match, opened from any list of players, and wasn't sure where it fits beside the table, the scoreboard and the history. So:

- It is a page of its own below the match, `/matches/{matchId}/players/{playerId}`, and not a fourth tab. A tab is a section of the whole match, and this one would be empty until a player was picked. As a page, it opens from anywhere, has a link to share, and the back button works.
- Going back returns to the match as the person left it. The open tab and the open hands are kept in memory for each entry of the history, not in the address, so a match link always opens at the table.
- Before the first closed hand there is nothing to show, so names are not links.
- A hit zero bid counts as a hit, and is also shown apart, since by default it scores nothing.
- Everything is computed from the recorded hands. Nothing new is stored, so corrections show at once and past matches have it too.
- The charts are drawn with the app's own components: they are a line and a few bars, too little to pay for a chart library on a phone.

## D30. The app offers its own installation

**Date:** 2026-12-24 · **Status:** accepted

Ju asked for a message offering to install the app on the phone, only for signed-in users and on a screen taller than wide. So:

- The message replaces the browser's own banner. The browser's menu can still install the app at any time, for anyone.
- The size that counts is the device's screen, not only the page, so a narrow window on a laptop gets no offer.
- Safari on an iPhone doesn't let a page open the installation, so the message there explains the steps in the share menu. Safari also doesn't tell a page that the app is already installed, so someone who goes back to the site in Safari can see the steps again. Answering _Entendi_ keeps them away for 30 days. Other browsers on the iPhone get no offer, since their menus differ, and neither do the ones inside other apps, which can't install.
- A no, in the message or in the browser's window, lasts 30 days on that device: long enough not to insist at every match, without giving up for good.
- The notice of a new version comes first, since both use the same place on the screen. The short messages about what the person just did use it too, so both wait for them.

## D31. Players are managed only while the match receives them

**Date:** 2026-12-25 · **Status:** accepted · **Supersedes:** in what the app offers, "at any time while they are at the table and the match is not closed" in [D16](#d16-the-owner-sets-a-late-joiners-starting-score) and "in any phase until the match is closed" in [D23](#d23-the-owner-chooses-the-avatar-of-guests)

Ju asked for no player management section in any status of a match in progress, since changing who plays is rare. So:

- The list where the owner adds, renames, reorders and removes players, and sets avatars and starting scores, shows only while the match is `PLAYERS_JOINING`.
- Between hands (`AWAITING`), _Gerenciar jogadores_ in the match menu, or `J`, takes the match back there, at a full table too. In `BIDDING`, `PLAYING` and `SCORING` neither does it, so a wrong name or a newcomer usually waits for the hand to end. If it can't wait, the owner can still set the match to `PLAYERS_JOINING` by hand, as any status. To go on with that hand, they then set the previous status by hand too, with _Mudar status_ or `S`. _Começar o jogo_ is not for this: it leaves the match `AWAITING` with the hand still open, so the next deal is refused.
- This is about what the app offers. The security rules still accept adding a guest or fixing a name during a hand, which harms nothing: a hand lists only the players dealt into it.

## D32. Only the owner corrects a result

**Date:** 2026-12-25 · **Status:** accepted · **Supersedes:** in what the app offers, "in scoring by clearing their value" in [D8](#d8-lock-submitted-bids-and-results)

Ju found the menu of each row unnecessary while results are collected, since pressing the row already corrects the result. On a phone, it also left too little room for the player's name. So:

- In `SCORING`, the rows have no menu, and the app no longer clears a result for the player to report it again. The owner records the right one. Bidding keeps its menu, to give a player the turn.
- The score each result gives shows only where the list has room for it beside the name, as on tablets and laptops. It depends on the width of the list and not of the screen, since the scoreboard's side panel ([D17](#d17-the-scoreboard-is-a-resizable-side-panel-on-wide-screens)) can take half of it.
- This is about what the app offers. The security rules still let the owner clear a result.

## D33. The scoreboard is the first tab on phones

**Date:** 2026-12-25 · **Status:** accepted

Ju asked for the _Mesa_ and _Placar_ tabs of [D22](#d22-phones-show-the-match-tabs-at-the-bottom-of-the-screen) to swap places. So:

- From left to right, the tabs are _Placar_, _Mesa_ and _Histórico_. When each one shows is unchanged.
- The match still opens on _Mesa_.

## D34. The end of a hand opens the scoreboard on phones

**Date:** 2026-12-25 · **Status:** accepted

Ju asked for the scoreboard to be the open tab when a hand is closed, instead of the table. So:

- When the owner closes a hand, phones on _Mesa_ go to the top of _Placar_, for everyone following the match. _Mesa_ is one tap away, and the owner deals the next hand from there.
- Someone reading _Histórico_ stays there, since the owner may be correcting a hand in it.
- Discarding a hand changes no tab, and neither does coming back to the app when the next hand has already been dealt. Wide screens always show the scoreboard, so nothing changes there.

## D35. Four tiebreakers before a shared place

**Date:** 2026-12-25 · **Status:** accepted

Until now only the total score ranked the players, so ties were common. Ju chose four [tiebreakers](./rules.md#tiebreakers), in this order: hands played, hands with a score of zero or more, sum of bids, and tricks won. So:

- Hands played comes first, so a late joiner never goes above someone with the same total who has played since the start.
- The second counts hand scores and not hits. They differ only when a hit zero bid loses points (`zeroBidPoints` below 0).
- The sum of bids counts every bid, hit or missed. It rewards who bid more and is simpler to explain than looking only at the hits.
- Players equal in all four stay tied and share the place. Nothing else decides, and the seat only sets who is listed first.
- The criteria are always written below the scoreboard, and not in a tooltip, which phones don't open by hovering and a shared screen never shows.
- Nothing new is stored: every criterion comes from the recorded bids and tricks won, so past matches are ranked by them too, closed ones included.

## D36. Tied players share a step of the podium

**Date:** 2026-12-25 · **Status:** accepted

The podium showed the first three players listed, so a tie put someone on a lower step than their place, or left them out. Ju asked for room for two or more people in the first, second or third place. So:

- Everyone whose place on the scoreboard is 1, 2 or 3 is on the podium, however many they are.
- There is one step per place, and tied players stand together on it. Their score shows once, since it is the same.
- Places are the scoreboard's own. After two winners comes the third place, with no second step, so the podium never disagrees with the scoreboard.

## D37. The owner is warned of a low battery

**Date:** 2026-12-26 · **Status:** accepted

Only the owner can run the match, so if their device turns off, the table is stuck. Ju asked for the app to check that the owner has at least 25% of battery while a match is in progress, and to warn them otherwise, with a button to pass the match to another player. So:

- The warning shows below 25%, and only while the device is not charging.
- A match is in progress from its start until it is closed, also while it receives players between hands. If the owner goes back to receiving players before the first hand is dealt, it is not: nothing was played yet, and the stored match is the same as one that never started. The warning is back once the match starts again.
- The button opens the same transfer as the owner's menu, so the other player still has to accept it ([D15](#d15-ownership-passes-through-an-offer)). That is one more reason to warn at 25%, and not when the battery is almost gone.
- The warning is on the match page and stays at the top while it scrolls. It is not a window, which would take the keys from an owner typing bids or results.
- Once dismissed, it comes back only if the battery recovers and gets low again, or if the owner opens the match anew.
- The battery level stays on the device: it is never sent to the match, so the other players see nothing.
- Safari and Firefox don't tell a page the battery level. There is no way around it in a web app, so an owner on an iPhone gets no warning.

## D38. Signed-in users can follow any match in progress

**Date:** 2026-12-27 · **Status:** accepted

Ju asked for signed-in people to see the matches in progress and follow any of them, in a section like the list of their own matches, right above it. So:

- The section lists every match that is `AWAITING`, `BIDDING`, `PLAYING` or `SCORING`, whoever owns it. Until now a match could only be found by its link or code.
- A match that is `PLAYERS_JOINING` is left out: listing it would invite strangers to join, and its code is meant for the people at the table ([D26](#d26-a-match-has-a-code-to-join-it)). A match that goes back to receiving players between hands leaves the section meanwhile, while whoever has it open keeps following it. Following a match doesn't let anyone join it: that takes its code ([D41](#d41-joining-a-match-takes-its-code)).
- The user's own matches and the ones offered to them are left out too, since they show right below. That is why the section is called _Outros jogos em andamento_.
- The list gives the app the whole match, as its link does. That includes who a pending offer of ownership is for ([D15](#d15-ownership-passes-through-an-offer)), by the same id and public name the players have.
- Signed-out visitors don't get the section, and the security rules refuse them the list. They still follow a match by its link.
- A match nobody closed stays in the section, as it is still in progress. So the section shows the six newest at first and the rest on request, and the user's own matches never end up far down the page.
- The app sorts the matches and the query has no limit, so it needs no new index, which would have to be deployed by hand ([D20](#d20-vercel-publishes-the-security-rules)). At this scale the extra reads don't matter. With hundreds of matches left open, an index by status and creation date, with a limit, would be the next step.

## D39. A match closed without results can be reopened

**Date:** 2026-12-27 · **Status:** accepted · **Supersedes:** in who is on it, "Everyone whose place on the scoreboard is 1, 2 or 3 is on the podium" in [D36](#d36-tied-players-share-a-step-of-the-podium)

Ju reviewed how a match ends. Who left before the end shouldn't be on the podium, and with no hand closed there is nothing to rank. So:

- A hand in progress never counted in the scoreboard, and nothing said so. Closing the match during one now warns about it in the confirmation. Closing a hand, the routine step, still asks nothing.
- The podium ranks only the players at the table when the match was closed. They move up to the places of who left, as on the scoreboard with _incluir inativos_ off. With it on, the scoreboard still ranks everyone, so the two can differ.
- A match closed with no closed hand shows an empty state instead of a podium, and its owner has a button there to reopen it, in case they closed it by mistake.
- Reopening goes back to `PLAYERS_JOINING`, since the match doesn't keep the status it had. A hand that was in progress is discarded, and the screen says so before.
- The security rules allow exactly that write, and only to the owner. A match with a closed hand still can't be reopened.

## D40. Setting the status by hand is a development tool

**Date:** 2026-12-27 · **Status:** accepted · **Supersedes:** in what the app offers, setting the status by hand in [D31](#d31-players-are-managed-only-while-the-match-receives-them), and the `S` key of [D25](#d25-one-letter-for-each-less-frequent-action)

Setting any status by hand can skip a phase, such as collecting results without bids. Ju sees no use for it in production, only as a shortcut while developing. So:

- _Mudar status_ and its `S` key exist only on the development server (`bun run dev` and `bun run dev:prod`), marked with a _Dev_ badge. The built app has neither, the end-to-end build included.
- To undo a phase started by mistake, the owner's menu has _Corrigir palpites_ while the match is `PLAYING`, back to `BIDDING`, and _Retomar partida_ while it is `SCORING`, back to `PLAYING`. _Retomar partida_ also takes a match that is receiving players or `AWAITING`, but still has a hand open, to `BIDDING`: the app no longer leaves one like that, but setting the status by hand could. Neither shows otherwise. The bids and results already recorded stay.
- Otherwise, the owner moves the match with the buttons of each phase, _Gerenciar jogadores_ between hands and _Encerrar o jogo_. During a hand, going back to receiving players means finishing or canceling the hand.
- This is about what the app offers. The security rules still let the owner set the status of an open match.

## D41. Joining a match takes its code

**Date:** 2026-12-27 · **Status:** accepted

Anyone with the link of a match could join it, and its code showed to every visitor. Ju asked for the code to be what lets people in, and for only the people of the match to have it. This changes parts of [D26](#d26-a-match-has-a-code-to-join-it). So:

- The QR code carries the code of the match, in `?pass=`. The app keeps it in memory and takes it out of the address before the page shows, so an address copied from the browser lets no one in. The link from the share button has no code either: it is for following the match.
- Whoever scanned the QR code, or typed the code on the home page, joins without typing it. Anyone else is asked for it when they press the Join button. The code lasts while the app is open, so after reloading the page it is asked for.
- Only the owner and the user players at the table see the code and the QR code, so any of them can bring in the next person. A player who leaves the table no longer does.
- The match is public, so the code moved out of it, to `matches/{matchId}/private/code`, which the security rules let only those people read.
- The security rules check the code too. A user joining writes the code they have in `matches/{matchId}/joins/{userId}`, which no one can read, in the same write, and the rules compare the two.
- A removed user who comes back with the record they kept needs no code, and neither do guests, whom the owner adds.
- The code of a match created before this was public, so anyone may have read it. When its owner opens the match while it is accepting players, it gets a new private code, and the old one stops working, even for people it was shared with. Until then, no one can join it.
- A version of the app from before this can't join matches: it has to be updated.

## D42. Everyone sees how many people follow a match

**Date:** 2026-12-27 · **Status:** accepted

Ju asked for the match header to show how many players and how many spectators are connected, to everyone and not only to the owner. So:

- The counts sit above the match's name: _Conectados: 3 jogadores · 2 observadores_. Being connected means having the match, or the page of one of its players, open.
- A player counts once, however many devices they use. Everyone who isn't at the table is a spectator, an owner who doesn't play included. Nothing is known about who spectators are, so someone watching on two devices counts as two.
- Only numbers are shown, not who is connected.
- It uses the Realtime Database, next to Firestore, which still holds everything else ([D9](#d9-store-matches-in-cloud-firestore)). Firestore can't tell when a connection drops, and refreshing a timestamp in it would cost writes all the time and take minutes to notice who left. The Realtime Database server removes the entry of a connection by itself.
- `presence/{matchId}/{connectionId}` holds one entry for each connection: `true` for a spectator, or the player's user id. Each connection gets a new entry, since the server may notice that an old one dropped only after the new one is up.
- The security rules (`firebase/database.rules.json`) let anyone, signed in or not, add an entry, as spectators need no account, but nobody can pass for another player. Anyone may also remove an entry, because the server does so for connections whose user has just signed out. Someone could therefore distort the counts on purpose. That is accepted: they are informative, and nothing in the match depends on them.
- The same rules close everything else in that database. It held the last matches of the first app, which Ju chose to delete.
- The counts are left out while they aren't known: offline, or without the database's URL or rules. Their room stays empty meanwhile: on a phone they may take a line of their own, and the page jumped when they arrived, enough to lose a tap. Because they may be left out, a failure to publish these rules is a warning in the Vercel build, and doesn't stop the release as it does for the ones of Firestore ([D20](#d20-vercel-publishes-the-security-rules)).
- The free plan takes 100 connections at a time, plenty for a family.

## D43. Who only follows a match sees less of the table

**Date:** 2026-12-27 · **Status:** accepted · **Supersedes:** "Until the first hand is dealt there is no score to show, so the scoreboard is hidden" in [D17](#d17-the-scoreboard-is-a-resizable-side-panel-on-wide-screens)

Ju reviewed what each person sees in each status of the match, and what whoever isn't at the table gets to see got simpler. So:

- Being at the table means being one of its players, or the owner, playing or not. Everyone else only follows the match: visitors, signed in or not, and players who left.
- While the match is `AWAITING` or `SCORING`, who only follows it doesn't see the table: only the scoreboard and, once a hand was closed, the history and the players' pages. The results show up for them when the hand is closed.
- While it is `BIDDING`, they see the bids and their sum, but not whose turn it is, neither on the screen nor in what a screen reader hears.
- The scoreboard shows for everyone from the start of the match, with zeros, and not only from the first hand.
- On phones, the _Mesa_ tab goes away with the table and comes back with it, and there are no tabs while there is only one section. On wide screens the scoreboard takes the page while there is nothing else to put beside it.
- This is about what the app shows. The match stays public ([requirements](./requirements.md#access)), so the security rules still let anyone read its hands, results in progress included.

## D44. Tied players are stacked on the podium

**Date:** 2026-12-27 · **Status:** accepted · **Supersedes:** in how they are shown, "tied players stand together on it" in [D36](#d36-tied-players-share-a-step-of-the-podium)

With an avatar and a name for each tied player, a shared step broke into uneven lines and looked messy. Ju asked for stacked avatars with the names joined. So:

- The avatars of tied players overlap in one line, and their names are one sentence below: _João, Maria e José_.
- When there are more avatars than fit on a phone, the last one counts the others, as in _+2_. The names are always all there.

## D45. The owner may set the trump color of a hand

**Date:** 2026-12-27 · **Status:** accepted

When every card is dealt, none is left to turn over and tell the trump color. Ju asked for the owner to be able to set it in the app, and to draw it there. So:

- The color belongs to the hand (_partida_), not to the match (_jogo_), since each deal has its own. It is stored in the hand as `trumpColor`: `red`, `green`, `yellow`, `blue` or `null`, the four colors of the cards the app draws.
- The fourth color of the deck is yellow (_amarelo_, `#e5bf45`), as Ju calls it, here and on every card. It was orange until now, as [D12](#d12-use-the-elfer-raus-card-as-the-visual-identity) and [D21](#d21-players-are-identified-by-their-avatar-and-name) say. That yellow is too light to read on an ivory card, so its numerals have a dark outline, and the bid cards, once orange, follow it.
- It is optional and only informs the table. Nobody is asked for it, no phase waits for it, and it never changes a bid or a score.
- The owner picks it from the top of a hand already dealt, while it is `BIDDING`, `PLAYING` or `SCORING`. Dealing doesn't ask for it, and the security rules refuse a new hand that comes with one. They can change or clear it until the hand is closed.
- _Sortear_ picks one of the four with the same chance. It only selects the color: the others see it once the owner saves, so a draw made by mistake reaches no one.
- Everyone who sees the hand sees the color, always by name and never by the color alone. The history shows it too.
- The security rules accept only those values, and only from the owner of a match that isn't closed. A player's own bid or result can't carry it.

## D46. A user takes part in a match from one place at a time

**Date:** 2026-12-27 · **Status:** accepted

The owner could run a match from two devices or tabs at once, and a player could bid from two. Ju asked for that to be prevented, the way WhatsApp Web does. So:

- It applies to who takes part in the match: the owner, playing or not, and the players at the table. Who only follows it can have it open in any number of places. It covers the match and the pages of its players.
- Whoever opens a match that is already in use elsewhere is asked whether to use it there or go back to the home page. Using it there deactivates the other place, which shows the same question. The question takes the place of the page, so nothing in it can be used.
- A place that lost the match never takes it back by itself, not even when the other one closes or after being offline: the user chooses. That lasts while the match is open there, reloads included. Who goes back to the home page gives the match up in that place, and opening it again later is a new choice, as in a new tab: it asks only if the match is in use elsewhere at that moment.
- It is one place for each match. The same user can have different matches open at once.
- It ends when the match is closed, since then there is only the result to look at. If the match is reopened, it applies again.
- It also starts when who was following a match in two tabs joins it or becomes its owner: one of the tabs keeps the match and the other asks.
- Using it there takes effect once the server confirms it, so the match is never usable in both places. Offline, when nothing can confirm it, it takes effect at once. If the connection drops before the answer, the choice counts only if it reached the server and nobody took over since. Otherwise the user is asked again.
- `instances/{matchId}/{userId}` in the Realtime Database holds the instance in use, apart from the public `presence` of [D42](#d42-everyone-sees-how-many-people-follow-a-match): only the user can read theirs. The server removes each of its `connections` when it drops, which may take about a minute if the device just lost its network; until then, the user is asked. The `holder`, the id of the last instance in use, stays. That is how one that comes back knows that another was there meanwhile, even if it is already gone.
- Each tab has an id of its own, which it keeps through a reload, so a page doesn't conflict with the connection it had before. The tab also remembers that it already had an answer about the match, so reloading a deactivated one asks again.
- It is a guard against mistakes, not a permission. The security rules of Firestore can't read the Realtime Database, so they don't refuse a write from a second place, which would be the same user anyway. While it can't be known, offline or without the database's URL or rules, nothing is blocked.

## D48. Names don't leave the owner's entry screens

**Date:** 2026-12-27 · **Status:** accepted · **Supersedes:** for the owner while bidding and scoring, "opened from any list of players" in [D29](#d29-each-player-has-a-page-inside-the-match)

In the lists of bids and results, the owner presses a player's row to record or correct their value, but the avatar and the name, a good part of the row on a phone, opened the player's page. Ju finds that an unwanted distraction on a screen where the owner must focus on recording what each player says. So:

- For the owner, the whole row edits, avatar and name included, and only the row's menu has an action of its own.
- Everyone else records nothing in those lists, so for them the names still open the pages.
- The owner opens the pages from the scoreboard and the history, which don't change.

## D49. Pages open with their data

**Date:** 2026-12-27 · **Status:** accepted

Almost every change of page showed a loader for a fraction of a second, which looked like a glitch. Each page started its own Firestore listeners from nothing when it opened, even for data the previous page had just shown, and the device's cache takes an instant to answer. The notice that a copy may be out of date flashed the same way. Ju asked for pages that change without an explicit loading. So:

- Listeners belong to sources shared by every page (`LiveSource`), and go on for 5 minutes after the last page that uses them closes. A page opened again has its data from the first render, and it is normally up to date. If a listener failed in the meantime, the page shows the last data it had until a retry works.
- Opening a page loads its data first, while the previous page stays on screen, for up to 800 ms. After that the page opens anyway and says it is loading. The first page of the app waits for up to 3 seconds, with only the top bar on screen, and a loader after 1 second.
- The home page loads the user's three latest open matches in the background, and the code of the other pages comes once the first one is up.
- What stands for content still loading appears only after a while. The notice of a copy from the device shows after 2 seconds without the server's answer, or at once when offline.
- Someone who signs in sees the signed-out page until their profile is read, instead of a blank one. Signing out drops everything only that user may see, and stops the loads still waiting for it.
- React Query was considered. It is made for requests that are repeated, and here the database pushes every change. It would be a second cache, with rules of its own about what is out of date, on top of Firestore's, and would still need the code that keeps the listeners.
- The cost is a few more reads: a listener that lingers is charged for what changes meanwhile, and so are the matches loaded ahead.

## D50. The home page shows matches six at a time

**Date:** 2026-12-28 · **Status:** accepted · **Supersedes:** the place of the section, "right above" the user's own matches, and "the six newest at first and the rest on request" in [D38](#d38-signed-in-users-can-follow-any-match-in-progress)

Ju asked for the user's own matches to come first on the home page, above the other matches in progress, and for infinite scrolling in both sections, six matches at a time, with a button to load more and each section paged on its own. So:

- Each section shows six matches at first and has a _Carregar mais_ button that adds six more. A match offered to the user counts among them, and comes first.
- Scrolling to the end loads more by itself only in the last section of the page. In the first, the list would grow under whoever is trying to reach the second, which would never arrive. When there is nothing to follow, the user's own matches are the last section, and scroll too.
- Loading by scrolling takes an actual scroll, so on a wide screen, where the end of the list may show from the start, the page still opens with six.
- Going back to the home page through the history brings back as many matches as were shown, so the person returns to the same place.
- Both lists were already loaded whole, up to the user's 50 latest matches, and stay live. The pages are a matter of what shows, so loading more is immediate and works offline. Paging the queries would save few reads at this scale. It would also complicate leaving out closed matches, which the app does and not the query.

## D51. The owner can delete a closed match

**Date:** 2026-12-28 · **Status:** accepted

Ju asked for a way to delete a match that was already closed. Until now nothing deleted one, so test matches and ones created by mistake stayed in the lists for good. So:

- Only the owner deletes a match, as only they close it, and only once it is closed. Whoever wants to be rid of a match under way closes it first, so nobody loses a table in the middle of a hand.
- It is deleted for good, not hidden: there is no bin and nothing to restore. The confirmation says so, names the match and starts with _Cancelar_ in focus, and the action has no letter on the keyboard.
- It goes for everyone who took part in it, not only from the owner's list. The statistics of a player belong to one match ([D29](#d29-each-player-has-a-page-inside-the-match)), so no other match changes. Who played with the owner only in that match is no longer offered as a new owner of another ([D13](#d13-answers-to-open-questions)).
- The match, its hands and its codes go in a single write, so a failure leaves all of it in place. The security rules refuse the match without its code, and the hands and the code without the match. The app refuses when the hands changed since the owner asked for it, as when the match was reopened and closed again elsewhere, since it could leave a new one behind. Its code can be given to another match later.
- The app deletes the join records of the users with a player record. One of a user removed before the first hand closed may stay behind: it holds a code that opens nothing, and nobody can read it.

## D52. Spectators see fewer buttons

**Date:** 2026-12-28 · **Status:** accepted

Whoever only watched a match had two buttons above it that they had little use for: the list of shortcuts and sharing. Ju asked to hide sharing from who isn't signed in, and the shortcuts from who isn't playing. So:

- Sharing the link of a match takes an account. It is not a permission: the match stays public, and its address can still be copied from the browser.
- The button that lists the shortcuts is for the owner and the players at the table. The owner has it even without playing, since they run the match from the keyboard ([D24](#d24-the-owner-runs-a-hand-from-the-keyboard)). A player who left the table is a spectator.
- Without that button, a spectator couldn't turn the shortcuts off, which [D24](#d24-the-owner-runs-a-hand-from-the-keyboard) promises to everyone who has them. So `?` and `L` do nothing for them, and a signed-in spectator shares with the button only.

## D53. Ctrl + Enter moves the match on

**Date:** 2026-12-28 · **Status:** accepted · **Supersedes:** "Enter also moves the match to its next phase" in [D24](#d24-the-owner-runs-a-hand-from-the-keyboard)

Enter ran the main action of each phase wherever the focus was. Ju finds it too easy to press by accident for something that changes the state of the match, and Enter already has its own uses in HTML controls, such as clicking. So:

- Ctrl + Enter starts the match, deals, opens the bidding, starts playing, collects the results and closes the hand. Cmd + Enter does the same, for Macs. It is an exception to combinations being left to the browser.
- That includes the window where the cards are chosen, since confirming it starts the hand. Enter alone does nothing with the number typed there.
- Enter still records a bid or a result, and saves forms. That is done many times in each hand, changes one value, and can be corrected with Backspace.
- A button in focus is still pressed by Enter, as anywhere on the web and as [accessibility](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html) requires.
- The one-second wait of D24 stays, so pressing the keys twice doesn't skip a phase.

## D54. The deck's yellow is darker, with no outline

**Date:** 2026-12-29 · **Status:** accepted · **Supersedes:** the shade of yellow and the dark outline in [D45](#d45-the-owner-may-set-the-trump-color-of-a-hand)

Ju didn't like the dark outline on the yellow cards, and found that an outline of the very same yellow doesn't work either. Among a warmer yellow with an outline of its own tone and two darker ones without any, Ju chose the darkest. So:

- The yellow of the deck is `#c98500`, on the cards of every size and in the trump color. It is still called yellow (_amarelo_).
- The numerals of the yellow cards have no outline, like those of the other colors.
- Its contrast on the ivory card is 2.9:1, just under the 3:1 recommended for large numerals. Ju chose it by eye, and the darker tone that would pass is closer to brown.

## D55. Each hand has a page inside the match

**Date:** 2026-12-28 · **Status:** accepted · **Supersedes:** the open hands of the history in [D29](#d29-each-player-has-a-page-inside-the-match), and where [D48](#d48-names-dont-leave-the-owners-entry-screens) says the owner opens the players' pages from the history

The history opened each hand in place, as an accordion, with only a table of bids and results. Ju asked for the details of a hand in a page of their own, with statistics, as the players have. So:

- It is `/matches/{matchId}/hands/{handId}`, opened from the history, which is now a plain list of links. The owner's correction moves to it.
- What the paper at the table can't show comes with it: how the hand changed the scoreboard, and how far the bids were from the tricks there were, which is what makes someone miss.
- The places are those of the time, among the players of that hand. Later hands don't count, and neither does whoever had left or hadn't come yet, so it can differ from the scoreboard of today.
- The buttons to the hands before and after replace the page in the history, so going back always leaves the hands, however many were looked at.
- A player's page opened from a hand leads back to that hand.
- As in the players' pages, everything is computed from the recorded hands and nothing new is stored, so past matches have it too.

## D56. A closed match shows the scoreboard below the podium

**Date:** 2026-12-28 · **Status:** accepted · **Supersedes:** for a closed match, the side panel of [D17](#d17-the-scoreboard-is-a-resizable-side-panel-on-wide-screens) and "The match still opens on _Mesa_" in [D33](#d33-the-scoreboard-is-the-first-tab-on-phones)

Once a match is over, the podium and the scoreboard tell the same story, but the first sat on the table's place and the second beside it, or in another tab. Ju asked for them together. So:

- The final scoreboard sits below the podium, in the same card, on every screen. It keeps a readable width, so each name is near its score.
- Wide screens have no side panel then. The history stays below the card.
- Phones have no _Mesa_ tab then, and the match opens on _Placar_. When the owner closes it, phones go to the top of that tab, except for someone reading _Histórico_, as in [D34](#d34-the-end-of-a-hand-opens-the-scoreboard-on-phones).
- A match closed without results ([D39](#d39-a-match-closed-without-results-can-be-reopened)) shows only its empty state, without a scoreboard, even if a hand was in progress.

## D57. The podium always has its three steps

**Date:** 2026-12-28 · **Status:** accepted · **Supersedes:** "After two winners comes the third place, with no second step" in [D36](#d36-tied-players-share-a-step-of-the-podium), and in how many avatars show, [D44](#d44-tied-players-are-stacked-on-the-podium)

With two players tied in second, the podium ended there, though someone came right after them. Ju asked to see the third step even with three players already on the podium. So:

- A tie no longer takes up the places after it: after two players in second comes the third, as in `1, 2, 2, 3`.
- That is how the scoreboard and the players' pages rank everyone too, in matches in progress and closed ones. The podium is right above the scoreboard ([D56](#d56-a-closed-match-shows-the-scoreboard-below-the-podium)), so counting a tie in two ways would show there. The places still differ if the scoreboard includes players who left ([D39](#d39-a-match-closed-without-results-can-be-reopened)).
- A step nobody reached, as in a match of two players, shows dimmed and empty.
- A shared step is one and a half times as wide as the others, and shows at most three avatars, so that three steps fit on a phone. The names are still all there.

## D58. Players slide to their new place in the ranking

**Date:** 2026-12-28 · **Status:** accepted

When a hand ended, the players jumped to their new places on the scoreboard, and nobody could tell who had passed whom. Ju asked for the rows to slide there, like the [move transitions of Vue](https://vuejs.org/guide/built-ins/transition-group.html#move-transitions) and the app before the rewrite. So:

- Every row whose place changes slides to it, in the time the scores take to count up. It happens whenever the ranking changes, corrections of a past hand included.
- On phones the scoreboard isn't on screen while a hand is played ([D34](#d34-the-end-of-a-hand-opens-the-scoreboard-on-phones)). It opens with the ranking the person last saw there, and the players move once the tab is in.
- The same goes for who comes back to the match from another page, as the owner does after a correction, which is made on the page of the hand ([D55](#d55-each-hand-has-a-page-inside-the-match)).
- Nobody moves when the scoreboard only lists more or fewer players, as with _incluir inativos_, nor with reduced motion.
- It is built on the browser's own `Element.animate`, so no library was added.
