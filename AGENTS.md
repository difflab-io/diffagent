# Repository Guidance

## Hard Rules

- Run builds, formatters, linters, and tests through root [Mise tasks](mise.toml) via Premise (`premise run format`, `premise run lint`, `premise run test`, `premise run build`, `premise run e2e:smoke`, `premise run e2e`).
- Scaffold workspace projects and workflows with [Premise](premise.yaml) and author design, architecture, plan, and review documents from Difflab templates.
- Keep `apps/diffagent-desktop` excluded from the root [Cargo workspace](Cargo.toml) so Tauri native dependencies stay isolated from CLI builds.
- Regenerate `apps/diffagent-web/src/lib/gen/bindings.ts` with `cargo run --manifest-path apps/diffagent-desktop/Cargo.toml -- --export-bindings` whenever Tauri commands or Specta types change. Never edit generated bindings by hand.
- Isolate every worktree task and automated test from `~/.diffagent` via `DIFFAGENT_HOME`. Keep `assertIsolatedTestHome` in place before any test directory cleanup.
- Keep `diffagent open` argumentless. Opening the desktop application takes no path or workspace arguments.

## Organization

### Repository layout

- Place deployable binaries and shells under `apps/` (`diffagent-cli`, `diffagent-desktop`, `diffagent-web`), shared packages under `libs/` (`tsutils`, `diffagent-bot`, `diffagent-db`, `diffagent-api`, `diffagent-ui`), TypeScript end-to-end suites under `e2e/` (`common`, `cli`, `desktop`), and maintained references under [`docs/`](docs/architecture/index.md).
- Place generic cross-workspace TypeScript utilities in `libs/tsutils`, separating runtime-specific exports into `src/client/` and `src/server/` subdirectories with matching module names (such as `logging.ts`).
- Keep declarative bot disk operations (reading, writing, and scaffolding `SOUL.md` directives and `skills/*/SKILL.md` under `$DIFFAGENT_HOME/agents/{slug}/`) in `libs/diffagent-bot`, documented under `docs/architecture/diffagent-bot/index.md`.
- Keep `libs/diffagent-ui` strictly for application-agnostic UI primitives; place feature components, reactive presenters (`presenter.svelte.ts`), and view models (`view-models.ts`) inside `apps/diffagent-web/src/lib/<feature>/` (`shell/`, `bots/`, `chat/`, `observability/`, `connectors/`). Keep dependency-injected domain services strictly inside the API (`libs/diffagent-api/src/services/`), never inside frontend feature directories.
- Retain git-ignored E2E artifacts under `e2e/outputs/<suite>/<spec>/<test-slug>/` (`cli.log` or `ipc.log` plus `diffagent-home/`) after both passing and failing runs for direct inspection.

### File layout

- Keep one responsibility per module and service. Wire cross-service events at application entry points (`apps/diffagent-desktop/src/app.rs` and `apps/diffagent-web/src/lib/components/Shell.svelte`).
- Place API error classes and codes in `error.ts`, API environment bindings and `c12`/Zod config loaders in `env.ts`, and per-entity database schemas and models under `libs/diffagent-db/src/models/`.
- In Rust types, use one inherent `impl` block per type with constructors first, `// Public` methods second, `// Private` helpers last, and trait `impl` blocks afterward. Pad section comments with hyphens to column 80.
- [Proposed] Place public functions, methods, and getters ahead of private helpers in Rust modules and TypeScript service classes.
- In Svelte 5 components, group `<script lang="ts">` sections with padded `// Props`, `// State`, `// Lifecycle`, and `// Methods` headers.

## Style

### Rust

- Enable `#![warn(missing_docs, unreachable_pub)]` in crate roots and document crate-visible and public items with `///` docstrings stating boundary purpose.
- Use `pub(crate)` for internal modules and items inside binary crates (`diffagent-cli`) so `-D warnings` stays clean.
- Place CLI output structs under `apps/diffagent-cli/src/models/`, name command payload wrappers `*CommandOutput`, and render both human and `--json` output through `print` methods.

### TypeScript and Svelte

- Document exported TypeScript classes, interfaces, and functions with `/** ... */` JSDoc comments.
- Use `c12` and Zod for configuration and environment variable parsing with plain exported functions instead of static config classes.
- Emit structured JSONL logs from application libraries and services via `libs/tsutils` logging; keep human-readable pretty-log transformations inside `e2e/common/` testing utilities.
- Compose `@cloudvoyant/helical-svelte` and `@cloudvoyant/helical-ui` primitives directly in `apps/diffagent-web` (`NavbarProvider`, `Navbar`, `NavbarBrand`, `NavbarActions`, `WhichKeyProvider`, `WhichKey`, `WhichKeyMode`, `CommandProvider`, `CommandPalette`, `CommandMenu`, `SidebarProvider`, `Pane`).
- Build app-agnostic Svelte 5 primitives in `libs/diffagent-ui` with `@ark-ui/svelte`, `class-variance-authority` (`styles.ts`), semantic Tailwind tokens, and standalone `types.ts` contracts suitable for upstreaming to `helical-ui`.
- Keep `apps/diffagent-web/src/app.css` restricted to Tailwind v4 and stock `@cloudvoyant/helical-ui` stylesheet imports plus base resets.

### Documentation

- Document all runtime and test environment variables in [`docs/environment.md`](docs/environment.md) and system boundaries in [`docs/architecture/index.md`](docs/architecture/index.md).
- Write documentation in plain, active-voice English with soft-wrapped paragraphs, no bold list lead-ins, and Mermaid diagrams or tables over long prose.
- Preserve Difflab template headings in `docs/architecture/index.md` without `FR` or `NFR` bullet prefixes under `## Requirement`.
- State `## Requirement` bullets in architecture docs as client-facing behavioral and performance characteristics rather than internal implementation specs.
- Omit UI keyboard shortcut and keybinding reference tables from architecture docs; maintain user-facing keybindings and commands in `docs/user-guide/keybindings.md`.

## Testing

- Write all end-to-end tests in TypeScript under [`e2e/`](e2e/README.md) (`e2e/cli` with Vitest and `e2e/desktop` with Playwright across Chromium and WebKit). Never add Rust E2E suites under `apps/*/tests/`.
- Keep UI primitive unit tests upstream in `helical-ui`. Do not add CVA class-string assertions, static markup tests, or test-harness self-tests in this repository; `libs/diffagent-ui` and `apps/diffagent-web` run `bun test --pass-with-no-tests`.
- Structure stateless command specs action-first (`describe('when <action>', ...)` outside with flat `it('should <outcome> given <condition>')` leaves). Structure stateful desktop specs in plain user language (`Given <user state>` / `When <user action>` / `<user-visible outcome>`), avoiding internal plumbing jargon (such as `--ipc-bridge`, `DIFFAGENT_HOME`, or RPC names) in test titles. Group shared fixture setup in `beforeAll` or `beforeEach` to keep suites readable and fast.
- Separate `// Arrange`, `// Act`, and `// Assert` blocks inside every test body. Run `premise run e2e:smoke` for fast feedback during development and `premise run e2e` before completion.

### Regression Testing

- Run live baseline regression checks at every PR and phase boundary via `premise run e2e` (`e2e/cli` and `e2e/desktop` across Chromium and WebKit against real `diffagent-desktop --ipc-bridge`, local Hono API, and isolated `DIFFAGENT_HOME`), never in replay mode.
- Capture and directly inspect live human-verifiable artifacts covering core surfaces: CLI `status`/`help`/`open` traces, shell startup and keyboard chords, bot creation with `SOUL.md` scaffolding, live streaming chat and floating composer, embedded bot settings, multi-channel `Sessions` search/transcript, `Stats` charts and CSV export, `Connectors` hub and user settings, and 24 pixel-art avatars.
- Keep change-specific verification in `evidence/phase-N-evidence.md` (or `review-evidence.md`) with `## Evidence`, `## Issues and Limits`, and `## Verdict` only, and baseline end-to-end regression in a separate `regression-report` (`evidence/phase-N-regression.md` per stacked PR boundary or `evidence/regression-testing.md` during review). Never cite test-runner pass/fail counts as evidence.
