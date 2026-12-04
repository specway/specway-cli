import { appendFileSync, writeFileSync } from 'node:fs';
import chalk from 'chalk';
import type { Command } from 'commander';
import { ApiError, type CheckResult, call, type PushResult } from '../lib/api-client.js';
import { changesMarkdown, printChanges } from '../lib/changes.js';
import { loadSpec } from '../lib/loader.js';
import { printError, printSuccess } from '../lib/output.js';

type Opts = {
  api?: string;
  key?: string;
  json?: boolean;
  refuseBreaking?: boolean;
  failOnBreaking?: boolean;
  markdown?: string;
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
    .command('push <file-or-url>')
    .alias('publish')
    .description('Publish a spec to your Specway docs: changelog entry and alerts included')
    .option('--api <slug>', 'Which API (needed when the workspace has more than one)')
    .option('--refuse-breaking', 'Publish nothing (exit code 2) if the spec has a breaking change')
    .option('--key <key>', 'Specway API key')
    .option('--json', 'Print JSON')
    .action(async (fileOrUrl: string, opts: Opts) => {
      try {
        const { content } = await loadSpec(fileOrUrl);
        const r = await call<PushResult>('/push', {
          key: opts.key,
          body: { api: opts.api, spec: content, refuse_breaking: opts.refuseBreaking === true },
        });
        if (opts.json) {
          console.log(JSON.stringify(r, null, 2));
          return;
        }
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
      } catch (err) {
        if (err instanceof ApiError && err.status === 409 && !opts.json) {
          printError(err.message, 'Run `specway check` to see them, or push without --refuse-breaking.');
          process.exit(2);
        }
        fail(err, opts.json);
      }
    });
}
