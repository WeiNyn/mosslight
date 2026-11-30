# Roadmap and known gaps

This document records the current baseline and proposed next steps. Items after the baseline are candidates, not commitments.

## Baseline

- Playable farming, town-building, terrain, animal, weather, and event systems.
- Local saves, compact share links/codes, presets, sandbox, and postcards.
- Static hosting with no install or build step.
- Git repository on `main`.
- README, gameplay, architecture, development, and third-party documentation.

## Priority 1 — confidence and resilience

Recommended before adding more content:

- Add a minimal browser smoke test for startup and one plant → water → harvest flow.
- Create save fixtures for current and oldest supported schemas.
- Test share-code round trips, malformed input, and URL-hash loading.
- Add a visible WebGL-unavailable or initialization-error state.
- Review keyboard focus, dialog behaviour, and the current `Tab` dock shortcut.
- Improve first-run guidance around watering, harvesting, and building income.
- Verify mobile pointer controls and narrow-screen panel layouts.

## Priority 2 — performance and maintainability

Measure before restructuring:

- Profile scene rebuilds and frame time on 10×10 through 16×16 islands.
- Check geometry/material disposal and repeated mesh creation.
- Identify hot paths in `render.js`, `main.js`, and `animals.js`.
- Consider separating UI state, input handling, and scene controllers only where profiling shows a clear benefit.
- Reduce direct state mutation outside `game.js` when touching related code.

Avoid a broad refactor without a failing test or measured problem.

## Priority 3 — gameplay exploration

Possible directions after the core loop is validated:

- Tune opening costs and first-building timing for a smoother first session.
- Expand letter guidance toward terrain, town, automation, and photography.
- Explore more farm/town synergies instead of isolated building lists.
- Add seasonal goals or visual rewards that reuse existing systems.
- Review whether settlement tiers create meaningful progression.
- Test presets as both onboarding material and visual showcases.

## Priority 4 — repository and release hygiene

Before public release:

- Select a project license.
- Add a repository remote and hosting target.
- Add a small CI check once JavaScript tooling is chosen.
- Document deployment and rollback for the selected static host.
- Confirm save/share behaviour under HTTPS and private browsing.
- Add a concise privacy note explaining local storage and share links.
- Keep `vendor/three.module.min.js` and its MIT notice together.

## Known gaps

- No linting or CI. Automated Node and browser smoke tests exist but are not wired into CI.
- No backend, account system, cloud save, or multiplayer.
- No project-wide license selected.
- No visible fallback for unsupported WebGL environments.
- Large modules concentrate several responsibilities.
- Save and share formats have limited migration coverage.
- Share codes are compact snapshots, not full backups.
- Scene rebuild cost is not yet benchmarked at maximum island size.
- Keyboard and dialog accessibility has not had a dedicated pass.
- Direct `file://` loading is unsupported; an HTTP(S) host is required.

## Suggested next move

Run a focused playtest using the checklist in [Development and deployment](DEVELOPMENT.md), record concrete friction, then choose one high-impact fix. Prefer a small verified improvement over a large speculative feature.
