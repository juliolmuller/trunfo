# Testing

Two kinds of automated tests, with different jobs:

| | Unit | End-to-end |
|---|---|---|
| Protects | Domain rules and isolated components | Whole user journeys |
| Runs against | Code in memory | The built app in a real browser, with the Firebase emulator |
| Tool | [Vitest](https://vitest.dev) (with Testing Library for components) | [Playwright](https://playwright.dev) |
| Speed | Milliseconds per test | Seconds per test |

Vitest shares Vite's config, and Playwright drives real browsers, including mobile viewports. Use these unless a decision record says otherwise.

## Unit tests: Better Specs

Unit tests follow [Better Specs](https://www.betterspecs.org), adapted from RSpec to Vitest:

- **Describe the unit, then the method.** Use `describe('handScore')` for a function. For a method, use `describe('#total')` for an instance method and `describe('.fromSnapshot')` for a static one.
- **Use `context` blocks for conditions.** Start them with *when*, *with* or *without*. Vitest has no `context`, so use `describe` with that wording.
- **Keep descriptions short and in the third person.** Write `it('returns ten points per trick won')`, not `it('should return…')`. The output should read as a sentence: *handScore when the bid is hit returns ten points per trick won*.
- **One behavior per test.** Several `expect` calls are fine when they check the same behavior.
- **Test every case**: the valid path, the edge cases (zero, the maximum, empty lists) and the invalid inputs. The [rules](../../docs/rules.md) list the cases for each scoring and validation rule; each one needs a test.
- **Build only the data the test needs**, with small factory functions (`buildMatch({ players: 3 })`) instead of large fixtures.
- **Mock only at the boundaries**: Firebase, time and randomness. Never mock the domain layer.
- **Use the glossary's English names** in test names and data, so tests read like the rules.

```ts
describe('handScore', () => {
  describe('when the bid is hit', () => {
    it('returns ten points per trick won', () => {
      expect(handScore({ bid: 3, tricksWon: 3 })).toBe(30);
    });
  });

  describe('when the bid is missed', () => {
    it('loses ten points per trick of difference', () => {
      expect(handScore({ bid: 3, tricksWon: 1 })).toBe(-20);
    });
  });
});
```

Place unit tests next to the code they test, named `*.test.ts(x)`.

Coverage goals: the domain layer close to 100%, since it is pure and is what players argue about. For UI components, test behavior a user can see (what renders, what a click does) through Testing Library queries by role and accessible name, not implementation details.

## End-to-end tests: whole journeys

End-to-end tests prove that a person can complete a journey from start to finish. They do not repeat what unit tests already check.

- **One test per journey**, named after what the user achieves: *owner creates a match and starts the first hand*, *player joins a match and places a bid*, *spectator follows a match without signing in*.
- **Run against the Firebase emulator** (Auth and database), seeded per test, so tests are isolated, free and repeatable. Never run against a real Firebase project.
- **Run on a mobile viewport by default**, and on a desktop viewport for journeys that change layout there.
- **Use more than one browser context** for journeys with several people (owner and player in parallel) to cover real-time updates.
- **Select elements as a user would**: by role, label and visible text, in Portuguese. Add `data-testid` only when nothing else is stable.
- Keep tests independent: any test can run alone and in any order.

Journeys to cover at minimum (they follow the [requirements](../../docs/requirements.md)):

1. Sign in and sign out.
2. Create a match with its settings.
3. Players join while the match is accepting players; the owner adds guest players.
4. A full hand: the owner sets up the hand, players bid in turn, the bid sum rule is enforced, players report tricks won, scores update for everyone.
5. The owner corrects a bid or a result.
6. A spectator without an account follows a match live.
7. The owner closes the match; the scoreboard stays read-only.
8. Permission checks: a non-owner cannot perform owner actions, even by calling the database directly (covered by security rules tests).

## When to write tests

- A change in the domain layer comes with unit tests in the same commit.
- A bug fix starts with a failing test that reproduces it.
- A new or changed journey updates its end-to-end test in the same pull request.
- Do not skip, disable or loosen a test to make a change pass. Fix the code, or change the test in the open with a reason.
