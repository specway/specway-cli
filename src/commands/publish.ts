import { appendFileSync, writeFileSync } from 'node:fs';
import chalk from 'chalk';
import type { Command } from 'commander';
import { ApiError, type CheckResult, type ContentResult, call, type PushResult } from '../lib/api-client.js';
import { changesMarkdown, printChanges } from '../lib/changes.js';
import { readChangelog, readMarkdownFolder } from '../lib/content-files.js';
import { loadSpec } from '../lib/loader.js';
import { printError, printSuccess } from '../lib/output.js';

type Opts = {
  api?: string;
  key?: string;
  json?: boolean;
  refuseBreaking?: boolean;
  failOnBreaking?: boolean;
  markdown?: string;
  guides?: string;
  changelog?: string;
  dryRun?: boolean;
};

function fail(err: unknown, json?: boolean): never {
  if (json && err instanceof ApiError) {
    console.log(JSON.stringify({ ok: false, error: err.message, ...err.body }, null, 2));
  } else {
    printError(err instanceof Error ? err.message : String(err));
  }
  process.exit(err instanceof ApiError && err.status === 409 ? 2 : 1);
}

export function registerPublishCommand(program: Command): void {
  program
    .command('check <file-or-url>')
    .description('Show what publishing this spec would change, breaking changes marked. Changes nothing.')
    .option('--api <slug>', 'Which API (needed when the workspace has more than one)')
    .option('--fail-on-breaking', 'Exit with code 2 when there is a breaking change')
    .option('--markdown <file>', 'Also write the result as Markdown (for a pull request comment)')
    .option('--key <key>', 'Specway API key')
    .option('--json', 'Print JSON')
    .action(async (fileOrUrl: string, opts: Opts) => {
      try {
        const { content } = await loadSpec(fileOrUrl);
        const r = await call<CheckResult>('/check', { key: opts.key, body: { api: opts.api, spec: content } });
        const md = changesMarkdown(r);
        if (opts.markdown) writeFileSync(opts.markdown, `${md}\n`);
        if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`);
        if (opts.json) console.log(JSON.stringify(r, null, 2));
        else printChanges(r);
        if (opts.failOnBreaking && r.breaking > 0) process.exit(2);
      } catch (err) {
        fail(err, opts.json);
      }
    });

  program
    .command('push [file-or-url]')
    .alias('publish')
    .description('Publish a spec, guides and changelog posts to your Specway docs')
    .option('--api <slug>', 'Which API (needed when the workspace has more than one)')
    .option('--refuse-breaking', 'Publish nothing (exit code 2) if the spec has a breaking change')
    .option('--guides <folder>', 'Publish a folder of Markdown/MDX as the guides (folders become sections)')
    .option('--changelog <path>', 'Publish a CHANGELOG.md, or a folder with one file per post, as changelog posts')
    .option('--dry-run', 'With --guides or --changelog: show what would change, publish nothing')
    .option('--key <key>', 'Specway API key')
    .option('--json', 'Print JSON')
    .action(async (fileOrUrl: string | undefined, opts: Opts) => {
      if (!fileOrUrl && !opts.guides && !opts.changelog) {
        printError('Give a spec file, --guides <folder>, --changelog <path>, or any of them together.');
        process.exit(1);
      }
      try {
        const spec = fileOrUrl ? await pushSpec(fileOrUrl, opts) : undefined;
        const content = opts.guides || opts.changelog ? await pushContent(opts) : undefined;
        // The spec's counts stay at the top level, as in 1.0, so scripts and
        // the GitHub Action keep reading them; guides and changelog sit beside.
        if (opts.json) console.log(JSON.stringify({ ...content, ...spec }, null, 2));
      } catch (err) {
        if (err instanceof ApiError && err.status === 409 && !opts.json) {
          printError(err.message, 'Run `specway check` to see them, or push without --refuse-breaking.');
          process.exit(2);
        }
        fail(err, opts.json);
      }
    });
}

async function pushSpec(fileOrUrl: string, opts: Opts): Promise<PushResult> {
        const { content } = await loadSpec(fileOrUrl);
        const r = await call<PushResult>('/push', {
          key: opts.key,
          body: { api: opts.api, spec: content, refuse_breaking: opts.refuseBreaking === true },
        });
        if (opts.json) return r;
        console.log();
        const total = r.added + r.changed + r.removed;
        if (total === 0) {
          printSuccess(`${r.api.name}: already up to date`);
        } else {
          printSuccess(
            `${r.api.name}: ${r.added} added, ${r.changed} changed, ${r.removed} removed` +
              (r.breaking ? chalk.red(` (${r.breaking} breaking)`) : '')
          );
          console.log(`  ${chalk.dim('Changelog:')} ${chalk.cyan(r.changelog_url)}`);
        }
        console.log(`  ${chalk.dim('Docs:')}      ${chalk.cyan(r.docs_url)}`);
        console.log();
        return r;
}

function list(label: string, items: string[], color: (s: string) => string): void {
  if (items.length) console.log(`  ${color(label)} ${items.join(', ')}`);
}

async function pushContent(opts: Opts): Promise<ContentResult> {
  const r = await call<ContentResult>('/guides', {
    key: opts.key,
    body: {
      api: opts.api,
      ...(opts.guides ? { guides: readMarkdownFolder(opts.guides) } : {}),
      ...(opts.changelog ? { changelog: readChangelog(opts.changelog) } : {}),
      dry_run: opts.dryRun === true,
    },
  });
  if (opts.json) return r;
  const verb = r.dry_run ? 'would' : '';
  console.log();
  if (r.guides) {
    const g = r.guides;
    const n = g.added.length + g.updated.length + g.removed.length;
    printSuccess(
      `${r.api.name} guides: ${g.sections.length} sections, ${g.pages} pages` +
        (n === 0 ? ', no changes' : r.dry_run ? ' (dry run)' : '')
    );
    list(`${verb} add:`.trim(), g.added, chalk.green);
    list(`${verb} update:`.trim(), g.updated, chalk.yellow);
    list(`${verb} remove:`.trim(), g.removed, chalk.red);
  }
  if (r.changelog) {
    const c = r.changelog;
    const n = c.added.length + c.updated.length + c.removed.length;
    printSuccess(`Changelog: ${c.total} posts` + (n === 0 ? ', no changes' : r.dry_run ? ' (dry run)' : ''));
    list(`${verb} add:`.trim(), c.added, chalk.green);
    list(`${verb} update:`.trim(), c.updated, chalk.yellow);
    list(`${verb} remove:`.trim(), c.removed, chalk.red);
    console.log(`  ${chalk.dim('Changelog:')} ${chalk.cyan(c.url)}`);
  }
  console.log(`  ${chalk.dim('Docs:')}      ${chalk.cyan(r.docs_url)}`);
  console.log();
  return r;
}
