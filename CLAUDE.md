# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Specway is a Node.js CLI tool for validating, previewing, diffing, and publishing OpenAPI/Swagger specs. Built with Commander.js, bundled with tsup, targeting Node 18+.

## Commands

```bash
npm run build        # Bundle with tsup (ESM, sourcemaps, dts)
npm run dev          # Build in watch mode
npm test             # Run vitest
npm run test:watch   # Vitest in watch mode
npm run lint         # TypeScript type-check (tsc --noEmit)
```

## Architecture

### CLI Entry (`src/index.ts`)

Commander program registers `validate`, `init`, `preview`, `diff` (local, no account) and `login`, `logout`, `whoami`, `check`, `push` (alias `publish`), which call specway.com/api/cli with a workspace key. Server side lives in apps/specway: `app/api/cli/*`, `lib/cli/*`.

### Commands (`src/commands/`)

Each file exports a `register*Command(program)` function that defines flags and calls into lib modules.

### Lib Modules (`src/lib/`)

| File | Purpose |
|------|---------|
| `loader.ts` | Load spec from file path or URL |
| `parser.ts` | Parse OpenAPI/Swagger into `ParsedAPI` (actions, auth, fields) |
| `types.ts` | Discriminated union types: `ParsedAuth`, `ParsedAction`, `ParsedField`, `ParsedAPI` |
| `diff-engine.ts` | Compare two `ParsedAction[]` sets, classify breaking vs non-breaking changes |
| `diff.ts` | Higher-level diff orchestration |
| `output.ts` | Formatted terminal output (chalk) |
| `config.ts` | Config chain: `--key` flag > `SPECWAY_API_KEY` env > `~/.specway/config.json` |
| `preview-server.ts` | Local HTTP server with chokidar file watching and SSE hot-reload |
| `api-client.ts` | Client for `specway.com/api/cli` (whoami, check, push); `SPECWAY_API_URL` overrides the base. Sends `X-Specway-Source/Repo/Commit` on GitHub Actions. `login` uses `/login/start` + `/login/poll` (browser device flow, server: apps/specway `lib/cli/device-login.ts`) |
| `changes.ts` | Prints `check` results for a terminal and as Markdown for PR comments |
| `content-files.ts` | Reads a guides folder / changelog for `push --guides --changelog` (server: apps/specway `lib/cli/guides.ts`, `lib/cli/changelog.ts`, `/api/cli/guides`) |
| `init.ts` | Scaffold starter OpenAPI spec |

### Tests (`test/`)

Vitest tests for `validate` and `diff`. No test directory under `src/`.

## Key Patterns

- **Discriminated unions for auth**: `ParsedAuth.type` is `'apiKey' | 'bearer' | 'oauth2' | 'none'`, each with a typed `config` shape.
- **Spec loader**: Accepts both file paths and URLs, auto-detects JSON vs YAML.
- **Diff engine**: Compares actions by `METHOD /path` key. Breaking = removed endpoint, added required param, type change, added required body field, removed response field.
- **Config chain**: API key resolves `--key > SPECWAY_TOKEN > SPECWAY_API_KEY > ~/.specway/config.json` via `resolveApiKey()`.
- **Exit codes**: `check --fail-on-breaking` and `push --refuse-breaking` exit 2 on a breaking change, 1 on other errors.
- **ESM-only**: Package is `"type": "module"`, tsup outputs ESM with `#!/usr/bin/env node` banner.
- **Exit codes**: `validate` and `diff` use exit code 1 for errors/breaking changes (CI-friendly).

## Environment Variables

```bash
SPECWAY_TOKEN=       # workspace key (spw_...), from Settings > Team > CLI keys; SPECWAY_API_KEY also works
SPECWAY_API_URL=     # defaults to https://specway.com/api/cli; http://localhost:3002/api/cli for dev
```
