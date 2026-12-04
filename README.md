<p align="center">
  <br />
  <strong>specway</strong>
  <br />
  The OpenAPI toolkit for your terminal.
  <br />
  <br />
  <a href="#install">Install</a> &bull;
  <a href="#commands">Commands</a> &bull;
  <a href="#ci-integration">CI Integration</a> &bull;
  <a href="https://specway.com">specway.com</a>
  <br />
  <br />
</p>

---

Publish your OpenAPI spec to hosted [Specway](https://specway.com) docs from your terminal or CI, and see the breaking changes in a pull request before it merges. Validate, preview and diff specs locally too, no account needed.

```
$ specway validate petstore.yaml

  Petstore v1.0.0
  https://petstore.swagger.io/v2

  Auth:  Bearer Token
  Endpoints:  4 total
    DELETE  1
    GET     2
    POST    1
  Tags:  Pets

  ✓ Valid
```

## Install

```bash
npm install -g specway
```

Or use without installing:

```bash
npx specway validate openapi.yaml
```

**Requirements:** Node.js 18+

## Quick start with Specway

```bash
npx specway login                       # signs in through the browser
npx specway check openapi.yaml          # what would change, breaking changes marked
npx specway push openapi.yaml           # publish: docs, changelog entry, Slack/Discord alert
```

```
$ specway check openapi.yaml

  Pets API  1 breaking · 0 added · 1 changed · 0 removed

  ! GET    /pets
      Breaking: New required query param status
      Breaking: Removed response field next
      Added response field total
```

## Commands

### `specway validate`

Validate an OpenAPI 3.x or Swagger 2.0 spec. Displays title, version, base URL, auth methods, endpoints by HTTP method, tags, and any errors or warnings.

```bash
specway validate openapi.yaml
specway validate https://petstore3.swagger.io/api/v3/openapi.json

# JSON output for CI pipelines
specway validate openapi.yaml --json

# Treat warnings as errors
specway validate openapi.yaml --strict
```

| Flag | Description |
|------|-------------|
| `--json` | Output structured JSON |
| `--strict` | Treat warnings as errors (exit 1) |

**Exit codes:** `0` valid, `1` errors found.

---

### `specway init`

Scaffold a starter OpenAPI 3.0 spec with bearer auth, example endpoints, and helpful comments.

```bash
specway init                    # Creates openapi.yaml
specway init -f my-api.yaml     # Custom filename
specway init --json             # JSON format instead of YAML
```

| Flag | Description |
|------|-------------|
| `-f, --filename <name>` | Output filename (default: `openapi.yaml`) |
| `--json` | Generate JSON instead of YAML |

---

### `specway preview`

Launch a local documentation server with automatic hot-reload on file save.

```bash
specway preview openapi.yaml
specway preview openapi.yaml -p 3000      # Custom port
specway preview openapi.yaml --no-open    # Don't open browser
```

| Flag | Description |
|------|-------------|
| `-p, --port <port>` | Port number (default: `8080`) |
| `--no-open` | Skip auto-opening browser |

Edit your spec file and the preview updates instantly over SSE, with no manual refresh.

---

### `specway diff`

Compare two specs and detect breaking vs. non-breaking changes. Built for CI: it exits with code 1 when breaking changes are found.

```bash
specway diff v1.yaml v2.yaml
specway diff v1.yaml v2.yaml --breaking-only
specway diff v1.yaml v2.yaml --json
```

```
$ specway diff v1.yaml v2.yaml

  Breaking Changes (3)

    ✗ Endpoint removed: DELETE /pets/{petId}
    ✗ Required parameter added: "status" on GET /pets
    ✗ Parameter type changed: "petId" number -> string on GET /pets/{petId}

  Non-Breaking Changes (2)

    ~ Endpoint added: POST /pets/{petId}/adopt
    ~ Optional parameter added: "species" on GET /pets

  ✗ 3 breaking change(s) detected
    2 non-breaking change(s)
```

**What counts as breaking:**
- Endpoint removed
- Required parameter added
- Parameter type changed
- Required body field added
- Response field removed

**What counts as non-breaking:**
- Endpoint added
- Optional parameter added
- Description changed

| Flag | Description |
|------|-------------|
| `--json` | Output structured JSON |
| `--breaking-only` | Only show breaking changes |

**Exit codes:** `0` no breaking changes, `1` breaking changes found.

---

### `specway login`, `logout`, `whoami`

`login` signs in through the browser, like `gh auth login`: it shows a code, opens Specway, and once you approve it there (workspace owners and admins), saves a new workspace key to `~/.specway/config.json` (mode 600). `--no-browser` prints the link instead of opening it; `--paste` or `--key <key>` saves a key you already have.

On GitHub Actions the CLI tells Specway which repository and commit published, so the API page in Specway shows it. `whoami` lists the workspace, its docs URL and its APIs with their slugs.

Key resolution order: `--key` > `SPECWAY_TOKEN` > `SPECWAY_API_KEY` > `~/.specway/config.json`.

---

### `specway check`

Compares a spec with what your Specway docs show now and lists every change, marking the ones that break existing clients: removed endpoints, parameters or fields, new required inputs, changed types, response fields that may go missing, narrower request enums. Changes nothing.

```bash
specway check openapi.yaml --api pets --fail-on-breaking
```

| Flag | Description |
|------|-------------|
| `--api <slug>` | Which API, when the workspace has more than one |
| `--fail-on-breaking` | Exit `2` when there is a breaking change |
| `--markdown <file>` | Also write the result as Markdown, for a PR comment |
| `--json` | Machine-readable output |

In GitHub Actions the Markdown is also added to the job summary.

---

### `specway push` (alias `publish`)

Publishes a spec to your docs, the same as uploading a new version in the app: endpoints are added, changed and removed, a changelog entry is written, and Slack or Discord is told. The API then follows pushes rather than a URL, so its daily URL sync is turned off.

```bash
specway push openapi.yaml --api pets
```

| Flag | Description |
|------|-------------|
| `--api <slug>` | Which API, when the workspace has more than one |
| `--refuse-breaking` | Publish nothing and exit `2` if the spec has a breaking change |
| `--guides <folder>` | Publish a folder of Markdown/MDX as the API's guides |
| `--changelog <path>` | Publish a `CHANGELOG.md`, or a folder with one file per post, as changelog posts |
| `--dry-run` | With `--guides` or `--changelog`: show what would change, publish nothing |
| `--json` | Machine-readable output |

The spec is optional, so a repo can publish only its guides:

```bash
specway push --guides docs --changelog CHANGELOG.md --api pets
```

A top-level file is a section; a subfolder is a section and its files are pages (`index.md` or `README.md` is the section's own page). Titles come from frontmatter `title` or the first `#` heading, order from `order`, `sidebar_position` or a `01-` prefix. MDX imports are dropped, `<Note>`/`<Tip>`/`<Warning>`/`<Info>` become callouts, raw HTML is removed. Each push replaces the previous push's sections and goes live at once; sections written in the Specway editor are kept, and pushed pages are read-only there. In a Keep a Changelog file each `## [version] - date` is a post, and Unreleased is skipped.

---

## CI Integration

### GitHub Actions

Add the key as a repository secret named `SPECWAY_TOKEN`. Check pull requests, publish on merge:

```yaml
name: API docs
on:
  pull_request:
    paths: [openapi.yaml]
  push:
    branches: [main]
    paths: [openapi.yaml]

jobs:
  docs:
    runs-on: ubuntu-latest
    env:
      SPECWAY_TOKEN: ${{ secrets.SPECWAY_TOKEN }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npx specway validate openapi.yaml
      - if: github.event_name == 'pull_request'
        run: npx specway check openapi.yaml --fail-on-breaking
      - if: github.event_name == 'push'
        run: npx specway push openapi.yaml
```

Without an account, `specway diff` compares two files locally:

```bash
git show origin/main:openapi.yaml > /tmp/old-spec.yaml
npx specway diff /tmp/old-spec.yaml openapi.yaml
```

### Other CI systems

specway uses exit codes for CI integration:

- **validate:** exits `1` on validation errors (or warnings in `--strict` mode)
- **diff:** exits `1` when breaking changes are detected
- **check** (`--fail-on-breaking`) and **push** (`--refuse-breaking`): exit `2` on a breaking change, `1` on any other error

Use `--json` on any command for machine-readable output.

---

## Supported Formats

- OpenAPI 3.0.x
- OpenAPI 3.1.x
- Swagger 2.0
- JSON and YAML (auto-detected)
- File paths and URLs

## License

[MIT](LICENSE)

## Releasing

Bump the version, merge, then push a matching tag:

```bash
npm version patch          # or minor / major; commits and tags vX.Y.Z
git push --follow-tags
```

The tag runs `.github/workflows/publish.yml`, which tests and publishes to npm through trusted publishing (no npm token).
