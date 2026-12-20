# Diffagent environment variables

## Overview

Diffagent applications (`diffagent-cli`, `diffagent-desktop`, `diffagent-web`), the local Hono server (`diffagent-api`), and the TypeScript `e2e/` suites read environment variables to isolate state directories, locate binaries, select API endpoints, configure LLM credentials, and control structured logging.

## Runtime configuration

| Variable                  | Component                                             | Default                                                                                                                          | Description                                                                                                                          |
| ------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `DIFFAGENT_HOME`          | `diffagent-cli`, `diffagent-desktop`, `diffagent-api` | `~/.diffagent` (`<worktree>/.tmp/diffagent-home` inside `mise` tasks)                                                            | Overrides the Diffagent home directory storing `agents/{slug}/SOUL.md` and `skills/`, reported by `diffagent status` and `app_info`. |
| `DIFFAGENT_DESKTOP_BIN`   | `diffagent-cli`                                       | Auto-discovered (sibling binary, `apps/diffagent-desktop/target/{debug,release}`, `PATH`, `/Applications/diffagent-desktop.app`) | Overrides the `diffagent-desktop` executable path launched by `diffagent open`.                                                      |
| `DIFFAGENT_WEB_PORT`      | `diffagent-web`, `diffagent-desktop`                  | `1420` (falls back to a free `127.0.0.1` port when busy)                                                                         | Overrides the Vite development server port and Tauri `devUrl` used by `dev:web` and `dev:desktop`.                                   |
| `DIFFAGENT_API_HOST`      | `diffagent-api`                                       | `127.0.0.1`                                                                                                                      | Bind hostname parsed via `c12` and Zod in `libs/diffagent-api/src/env.ts`.                                                           |
| `DIFFAGENT_API_PORT`      | `diffagent-api`                                       | `1422` (`0` for ephemeral port in E2E)                                                                                           | Port bound by the standalone local Bun Hono API server.                                                                              |
| `DIFFAGENT_API_URL`       | `diffagent-web` (Vite proxy), `e2e/desktop`           | `http://127.0.0.1:1422/api` (`/api` in browser dev)                                                                              | Base URL targeted by `ApiClient` so local Hono execution swaps cleanly to a remote Diffagent server.                                 |
| `VITE_DIFFAGENT_API_URL`  | `diffagent-web`                                       | Unset (falls back to `/api`)                                                                                                     | Optional build-time browser override for the Diffagent Hono API base URL.                                                            |
| `DIFFAGENT_DEFAULT_MODEL` | `diffagent-gateway`, `diffagent-api`                  | `deepseek/deepseek-chat-v3-0324`                                                                                                 | Default low-cost OpenRouter model identifier assigned to bots and live gateway turns.                                                |
| `OPENROUTER_API_KEY`      | `diffagent-gateway`                                   | Unset                                                                                                                            | OpenRouter API credential used by the Pi SDK gateway during live streaming chat turns.                                               |
| `DIFFAGENT_LOG`           | `diffagent-api`                                       | `debug`                                                                                                                          | Log level threshold (`trace`, `debug`, `info`, `warning`, `error`, `fatal`) for structured LogTape output.                           |
| `RUST_LOG`                | `diffagent-cli`                                       | `warn`                                                                                                                           | `tracing_subscriber::EnvFilter` directive controlling diagnostic output written to `stderr`.                                         |

## End-to-end test harness (`e2e/`)

| Variable                 | Component                                      | Default                      | Description                                                                                                                  |
| ------------------------ | ---------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `DIFFAGENT_IPC_BRIDGE`   | `e2e/desktop/fixtures.ts`, `diffagent-desktop` | Unset (`1` under Playwright) | Marks subprocess execution inside the `diffagent-desktop --ipc-bridge <home>` harness.                                       |
| `DIFFAGENT_API_TESTING`  | `diffagent-api`, `e2e/desktop/fixtures.ts`     | Unset (`1` under Playwright) | Enables the test-only `POST /api/testing/reset` endpoint for resetting mock fixtures and isolated agent directories.         |
| `DIFFAGENT_API_FIXTURE`  | `diffagent-api`                                | `seeded`                     | Initial mock database fixture (`seeded` or `empty`) loaded by `serve.ts`.                                                    |
| `DIFFAGENT_API_LOG_PATH` | `diffagent-api`, `e2e/desktop/fixtures.ts`     | Unset                        | Optional file path receiving runtime JSONL records (`api.log`); `e2e/common/pretty-log.ts` renders `api.pretty.log` from it. |
| `DIFFAGENT_E2E_EXTENDED` | `e2e/common/config.ts`                         | `false`                      | Includes `@extended` Vitest cases when set to `true`.                                                                        |
| `DIFFAGENT_E2E_SPEC`     | `e2e/common/config.ts`                         | `**/*.spec.ts`               | Restricts Vitest CLI discovery to a single glob or spec file.                                                                |
| `CARGO_TARGET_DIR`       | `e2e/common/test-harness.ts`                   | `<repo>/target`              | Overrides the Cargo build directory used to locate the compiled `diffagent` CLI binary.                                      |

## References

- [Software architecture](architecture/index.md).
- [diffagent-api module architecture](architecture/diffagent-api/index.md).
- [End-to-end test suite guide](../e2e/README.md).
- [Workspace task configuration](../mise.toml).
