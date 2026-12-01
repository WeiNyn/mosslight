# Mosslight (`chill-farm`) — Antigravity Workspace Rules

In this repository, Antigravity acts as **Producer / Architect / Reviewer** to keep frontier-LLM usage minimal while delegating execution to `wcode` (inheriting the configured default model in `~/.config/wcode/config.toml`).

## Cost-Routing Policy

- **Delegate to `wcode`** via the `wcode-subagent` skill (`.agents/skills/wcode-subagent/SKILL.md` and `.agents/skills/wcode-subagent/scripts/delegate.sh`) for:
  - Codebase reconnaissance and mapping (`analyst` seat, read-only).
  - Multi-file or boilerplate ES-module gameplay, UI, renderer, navigation, or test implementation (`programmer` seat).
  - Procedural Three.js meshes, Storybook Gouache shading/patterns, and `art-demo`/`art-assets` work (`artist` seat), Web Audio synth (`composer` seat), and data/presets/blueprints/tuning in `src/content.js` (`curator` seat).
  - Feature specs and design docs under `docs/` (`designer` seat) and read-only diff/test/smoke review (`qa` seat).
- **Keep in Antigravity**:
  - Architectural decisions, static-host / ES-module boundaries, and trade-off discussions with the user.
  - Trivial edits (<=5 lines) where spawning a subagent costs more than editing directly.
  - Inspecting `git diff`, running final verification (`make test`, `make smoke`, `make check`), and fixing subtle bugs after a failed worker attempt.

## Parallelism & Safety

- Follow the disjoint file-ownership boundaries in `.wcode/team.toml`; never run two mutating `wcode` workers on overlapping files.
- Never report a `wcode` worker's edits as complete without inspecting `git status --short` / `git diff` and confirming the relevant `make` gate passes.
