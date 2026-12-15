# Language

## English for everything that is not UI

Write in English:

- code: identifiers, types, files, folders, routes, database paths and fields;
- comments, log messages and error messages that only developers see;
- commit messages, branch names, pull request titles and descriptions;
- documentation, rules, skills and decision log entries.

**Why:** the libraries, the tooling and most references are in English, and mixing languages in code makes names harder to guess. See [D1](../../docs/decisions.md#d1-write-all-code-and-documentation-in-english).

## Brazilian Portuguese for the UI

Everything a player can see or hear is in Brazilian Portuguese (`pt-BR`): labels, buttons, messages, errors shown on screen, page titles, the PWA manifest name and description, notifications and accessible names (`aria-label`, `alt`).

- Use the words the players use at the table, as listed in the [glossary](../../docs/glossary.md): *jogo*, *partida*, *palpite*, *rodadas feitas*, and so on. Never translate a code name back into Portuguese on your own.
- Format numbers, dates and times with the `pt-BR` locale (`Intl` APIs), not by hand.
- Set `lang="pt-BR"` on the document.
- Write in a friendly, direct tone. Address the player as *você*. Keep messages short.

## Where the two meet

Some documents connect the UI to the code and are allowed to mix both languages:

- the [glossary](../../docs/glossary.md), which maps each table term to its code name;
- tables in the [rules](../../docs/rules.md) or requirements that show the Portuguese term next to the English one;
- examples of UI text quoted inside English documentation.

Outside these places, Portuguese appears in the repository only as UI text.

## UI text in code

- Keep UI strings out of logic. Put them in one message catalog per locale (for example `src/locales/pt-BR.ts`) and reference them by key, so copy can be reviewed in one place and a second locale stays possible.
- Message keys are in English and describe meaning, not wording: `match.bidding.submit`, not `enviarPalpite`.
- Domain enums and stored values stay in English. Map them to Portuguese labels at the UI layer, through the catalog.
