# Validation and reproduction

## Basic checks (Node.js 20+)

```sh
npm test
```

This runs source SHA-256 verification, JavaScript syntax checks, reasoning-block equality, raw-data/summary checks, original 3.1.0 regression tests, and local Markdown-link checks. No downloaded website code is needed for these checks.

## Browser integration

```sh
npm ci
npx playwright install chromium
npm run test:prepare
npm run test:browser
```

The preparation command downloads hash-pinned public website engine/CSS and jQuery fixtures into `.test-assets/`. The directory is ignored and excluded from release archives. A changed upstream file fails the hash check. The tests run against a local fixture page with custom game type, not a real leaderboard; they do not submit scores.

On a machine with an existing browser, set `PLAYWRIGHT_EXECUTABLE_PATH` to that executable before running browser tests. No machine-specific path is embedded in the tests.

## Coverage

- Actual website engine: safe-first operations, flags, question marks, 100/150/200% zoom, target pacing, reset/import and unsupported cell states.
- 36 seeded, partly revealed boards across Beginner/Intermediate/Expert sizes with probability disabled, checking safe clicks and flags against known fixtures.
- 12 probability-enabled sample games, distinguishing guesses from deterministic actions.
- A 99×99, 1,960-mine custom board exercising the saturated counter.
- Isolated-world WindowProxy execution.
- Event-to-event timing: manual and automatic play, mixed control, reset, frozen results, and a deliberately delayed score prompt.

These are finite integration and regression checks, not a proof of all boards or all future website versions. Their results are separate from the author-reported 30-game timing sample and six-game recording.

## Packaging verification

The review package records the current run in `data/validation-run.json`. That local run is not a claim that GitHub Actions has already executed. The included workflow can run after repository publication.
