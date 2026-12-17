# Workflow

## Commits

Commits follow [Conventional Commits](https://www.conventionalcommits.org), enforced by commitlint on every commit.

```text
<type>(<optional scope>): <summary in the imperative, lower case, no period>
```

- Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `style`, `build`, `ci`, `chore`, `revert`.
- Scopes are short and in English, such as `deps`, `lint`, `match`, `auth`, `pwa`.
- Write the summary in English, and in the body explain _why_ when it isn't obvious.
- One logical change per commit. A dependency upgrade, a refactor and a feature go in separate commits.

## Branches

- `main` is always deployable. Never push to it directly.
- Name branches `<type>/<short-description>` in kebab case, using the commit types: `feat/late-joiners`, `fix/bid-sum-validation`, `docs/agent-harness`.

## Pull requests

- Title in Conventional Commits format, in English.
- Describe what changed and why, and how it was tested. Link the issue or decision it relates to.
- Keep pull requests small enough to review in one sitting. Split large work into a sequence.
- Update the docs in the same pull request when behavior changes: rules, glossary, requirements and decision log. A pull request that changes a convention updates the matching file in `.agents/rules/`.
- Include screenshots on a phone and a desktop width for any visible change.
- All gates must pass before merging.

## Quality gates

A change is done only when every gate passes. Gates are deterministic: they pass or fail, with no judgment involved.

| Gate                  | Command                                  | Runs on                 |
| --------------------- | ---------------------------------------- | ----------------------- |
| Commit message format | commitlint                               | every commit (Git hook) |
| Lint of staged files  | ESLint via lint-staged                   | every commit (Git hook) |
| Type check            | `bun run typecheck`                      | every push (Git hook), `verify.sh`, CI |
| Lint                  | `bun run lint:check` (or `bun run lint`) | `verify.sh`, CI         |
| Unit tests            | `bun run test`                           | `verify.sh`, CI         |
| Security rules tests  | `bun run test:rules` (needs Java)        | `verify.sh`, CI         |
| End-to-end tests      | `bun run test:e2e`                       | `verify.sh`             |
| Production build      | `bun run build`                          | `verify.sh`             |

[`.agents/gates/verify.sh`](../gates/verify.sh) runs all the repository-wide gates in order and stops at the first failure. It runs each package script only if it exists, so it keeps working while the test setup is being added. CI runs the same gates except the end-to-end tests and the build, which join it once the app shell is in place. Run it before opening or updating a pull request.

Rules:

- Never bypass a gate (`--no-verify`, disabling a lint rule for a whole file, skipping a test) to get a change through. If a gate is wrong, fix the gate in its own commit and say why.
- A lint rule may be disabled on a single line only, with a comment that explains why.
- When a rule in these docs can be checked by a tool, prefer adding it as a gate (a lint rule, a test, a script) over writing more prose.

## Dependencies

- Add a dependency only when the platform, React or MUI can't do the job reasonably. Say why in the pull request.
- Commit `bun.lock`. Install with `--frozen-lockfile` in CI and deploys.
- Pin GitHub Actions to a commit SHA, with the version in a comment.

## Decisions

Record decisions about the domain, the stack or a convention in the [decision log](../../docs/decisions.md). Never edit an accepted entry; add a new one that supersedes it.
