---
name: wcode-subagent
description: >-
  Delegate Mosslight (chill-farm) codebase recon, ES-module gameplay/UI/render/test
  implementation, procedural Three.js meshes & Storybook Gouache art, Web Audio
  synth, content/balance curation, design docs, or QA review to `wcode` as a
  low-cost coding subagent. Use when planning or executing multi-file edits,
  codebase exploration, mesh/art-demo work, audio tweaks, content tuning, or
  read-only review in Mosslight.
---

# Mosslight (`chill-farm`) `wcode` Subagent Delegation

Offload heavy exploration, implementation, procedural 3D mesh/art-demo work,
Web Audio synth, content curation, and QA review to `wcode` so Antigravity stays
in the **Producer / Architect / Reviewer** role and saves frontier-model tokens.

## Cost-Routing Rule

- **Keep in Antigravity:** trivial 1–5 line edits, architectural/design
  alignment with the user, reading `git diff`, running final `make` gates, and
  debugging subtle failures after a worker fails.
- **Delegate to `wcode`:** codebase recon (`analyst`), multi-file or boilerplate
  ES-module gameplay/UI/render/test edits (`programmer`), procedural Three.js
  meshes & Storybook Gouache art demos (`artist`), Web Audio seasonal music &
  SFX (`composer`), crops/buildings/presets/blueprints/tuning (`curator`),
  numbered design specs & docs (`designer`), and read-only diff/test review
  (`qa`).

## Seat Ownership Table (Parallel-Safe Boundaries)

Mirrored from `.wcode/team.toml` so independent seats can run in parallel
without file conflicts:

| Seat | Read-only | Writes | Never writes |
|---|---|---|---|
| `analyst` | Yes | nothing (recon only) | any repo file |
| `designer` | No | `docs/**` | anything shippable (`src/**`, `index.html`, `style.css`, `tests/**`) |
| `programmer` | No | `index.html`, `style.css`, `src/main.js`, `src/game.js`, `src/render.js`, `src/animals.js`, `src/sketch.js`, `tests/**`, `Makefile` | `src/meshes.js`, `src/town_meshes.js`, `src/details.js`, `src/patterns.js`, `src/artdemo/**`, `art-demo.*`, `art-assets.*`, `src/audio.js`, `src/content.js` |
| `artist` | No | `src/meshes.js`, `src/town_meshes.js`, `src/details.js`, `src/patterns.js`, `src/artdemo/**`, `art-demo.html`, `art-demo.css`, `art-assets.html`, `art-assets.css` | `src/game.js`, `src/main.js`, `src/render.js`, `src/animals.js`, `src/audio.js`, `src/content.js`, `tests/**` |
| `composer` | No | `src/audio.js` | any other `src/**`, HTML/CSS, `tests/**` |
| `curator` | No | `src/content.js` | `src/game.js`, `src/main.js`, `src/render.js`, `src/meshes.js`, `src/town_meshes.js`, `src/audio.js`, `tests/**` |
| `qa` | Yes | `/tmp` scratch only | any repo file |

Never run two mutating `wcode` workers on overlapping files at the same time.

## Invocation Modes

### 1. Single-seat delegation (cheapest, default)

Use [delegate.sh](./scripts/delegate.sh), which loads `.wcode/agents/<seat>.md`
(optional model, effort, role instructions, read-only banner) and invokes
`wcode` directly without spinning up an extra orchestrator layer:

```sh
.agents/skills/wcode-subagent/scripts/delegate.sh <seat> "<prompt>"
```

For multi-line prompts, pipe via stdin with `-`:

```sh
.agents/skills/wcode-subagent/scripts/delegate.sh programmer - <<'EOF'
Scope: src/game.js, tests/logic.test.mjs
Goal: ...
Gate: make test && make smoke
EOF
```

Useful flags:
- `--model <id>` / `--effort <level>`: override the seat's frontmatter defaults (omitting `model:` inherits `~/.config/wcode/config.toml`).
- `--session`: keep a `wcode` session file (default is `--no-session`).
- `--dry-run`: inspect the resolved command and prompt without calling the LLM.
- Seat `default`: skip role files and use `wcode`'s configured global default model.

For parallel disjoint seats (e.g. `programmer` + `curator` or `artist` + `composer`),
launch separate `run_command` calls with `WaitMsBeforeAsync: 500` and
`NotificationTimeoutSeconds: 180`, then stop calling tools and wait reactively.

### 2. Multi-seat coordinated team

When a medium/large feature needs `wcode`'s own orchestrator to sequence
multiple seats (`designer` -> `programmer`/`artist` -> `qa`):

```sh
wcode --agents --no-session -p "<feature goal, constraints, and required make gate>"
```

### 3. Stateful multi-turn worker

When iterative back-and-forth is needed with one worker without re-sending context:

1. Start a daemon (`IsDaemon: true`):
   ```sh
   wcode serve --socket /tmp/wcode-cf-<seat>.sock
   ```
2. Send turns:
   ```sh
   wcode --socket /tmp/wcode-cf-<seat>.sock -p "<turn prompt>"
   ```
3. Clean up when done: kill the daemon task via `manage_task` and `rm -f /tmp/wcode-cf-<seat>.sock`.

## Prompting Checklist

Every prompt sent to `wcode` must include:
1. **Scope**: exact files/directories the seat owns (or explicitly state read-only).
2. **Goal & Constraints**: concrete behavior, numbers, ES-module static-host rules (no framework/bundler, 2-space indent, semicolons, single quotes), Storybook Gouache visual rules, save schema v8 / share payload v3 compatibility, and what NOT to touch.
3. **Gate**: which Makefile target to run (`make test`, `make smoke`, or `make check`).
4. **Output format**: concise summary citing `path:line` for findings or edits.

## Mandatory Verification

After any editing `wcode` worker finishes:
1. Run `git status --short` and `git diff` to inspect every change.
2. Run the relevant gate (`make test`, `make smoke`, or `make check`) yourself if not already verified cleanly, and report the verified results.
