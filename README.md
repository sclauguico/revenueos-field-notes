# RevenueOS AI / Field Notes

Interactive GTM mathematics lessons built with React, TypeScript, and Vite.

## Run locally

Use a current Node 22 release or newer (GitHub Actions uses Node 24).

```sh
npm ci
npm run dev
```

Open http://localhost:5173. Alternatively, run `docker compose up --build`.

## Games

1. Reconstruct the Matrix — recover missing classification counts.
2. Recover the Metrics — calculate precision, recall, accuracy, and F1.
3. Find the Right Threshold — satisfy business objectives using a slider.
4. Model Showdown — choose a model for sales requirements.
5. Maximize Business Value — allocate outreach budget for expected profit.

Scored attempts generate new scenarios. Each attempt has a 60-second deadline,
up to 300 base points, and a time bonus for a fully correct result. Untimed
practice preserves the scenario and original scored attempt. The personal best
lasts for the current browser session; refreshing resets it.

## Learning guide

Open [the standalone guide](docs/codebase-guide.html) in a browser. It covers
correctness, data structures, algorithmic complexity, software design, testing,
HTTP and security, persistence, operating systems and asynchronous execution,
and Git/CI/deployment. It also includes beginner JavaScript, TypeScript, and
React lessons plus a codebase reference. Exercises use this project's code.

The app footer links to the guide. Builds copy the single guide source into
`dist/docs/codebase-guide.html`, so the guide is published with the game.

## Code layout

- `src/App.tsx`: shell and theme selection.
- `src/design/tokens.css`: Neural Terminal and Scientific Editorial palettes.
- `src/features/confusion-matrix/MatrixGame.tsx`: lifecycle, timer, scored results, practice.
- `src/features/confusion-matrix/LevelChallenge.tsx`: controls and worked solutions.
- `src/features/confusion-matrix/ConfusionMatrix.tsx`: reusable CSS Grid matrix.
- `src/features/confusion-matrix/calculations.ts`: matrix types and mathematics.
- `src/features/confusion-matrix/scenarios.ts`: generation, business constraints, optimization, grading.
- `tests/scenarios.test.mjs`: mathematical and generated-scenario checks.

## Validation

```sh
npm test
npm run lint
npm run build
npm run preview
```

The tests check fixed examples and 200 seeded generated scenarios, including
solvable thresholds, independently verified optimal allocations, input handling,
metrics, and scoring. They do not automate browser interaction or visual review.

## GitHub Pages

The source repository is `sclauguico/revenueos-field-notes`. Pages serves the
built website from the root of the `gh-pages` branch. This does not require the
personal account's OAuth credential to have the extra `workflow` scope.

To publish an update:

```sh
git add PATHS_YOU_CHANGED
git commit -m "Describe the change"
git push
npm run deploy
```

`npm run deploy` selects the existing `sclauguico` GitHub CLI credential for
this process, runs tests and lint, builds with the project URL prefix, and
publishes to `gh-pages` while preserving deployment-branch history. It does
not change the globally active GitHub login. Review and commit source changes
before deployment; pushing source to `main` alone does not deploy the site.

The repository-local Git credential helper also selects `sclauguico`, while
commit authorship is set only in this repository. Other repositories retain
their existing account and author configuration.

A future GitHub Actions workflow is provided at `docs/deploy-pages.example.yml`.
Enabling it requires a credential with permission to upload workflow files and
switching the Pages build source to GitHub Actions.

To check a project-path build locally:

```sh
VITE_BASE_PATH=/revenueos-field-notes/ npm run build
npm run preview
```

Visit the preview server under `/revenueos-field-notes/`. The game is client-only:
GitHub Pages serves static assets and does not provide a backend or database.
