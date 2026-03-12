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

Commander program registers five subcommands: `validate`, `init`, `preview`, `diff`, `publish`.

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
| `api-client.ts` | Publish endpoint client (`specway.com/api/cli`) |
| `init.ts` | Scaffold starter OpenAPI spec |

### Tests (`test/`)

Vitest tests for `validate` and `diff`. No test directory under `src/`.

## Key Patterns

- **Discriminated unions for auth**: `ParsedAuth.type` is `'apiKey' | 'bearer' | 'oauth2' | 'none'`, each with a typed `config` shape.
- **Spec loader**: Accepts both file paths and URLs, auto-detects JSON vs YAML.
- **Diff engine**: Compares actions by `METHOD /path` key. Breaking = removed endpoint, added required param, type change, added required body field, removed response field.
- **Config chain**: API key resolves `flag > env > file` via `resolveApiKey()`.
- **ESM-only**: Package is `"type": "module"`, tsup outputs ESM with `#!/usr/bin/env node` banner.
- **Exit codes**: `validate` and `diff` use exit code 1 for errors/breaking changes (CI-friendly).

## Environment Variables

```bash
SPECWAY_API_KEY=     # API key for publish command (optional, can use --key flag or ~/.specway/config.json)
```
