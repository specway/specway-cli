import { createInterface } from 'node:readline/promises';
import chalk from 'chalk';
import type { Command } from 'commander';
import { ApiError, apiBase, call, type Whoami } from '../lib/api-client.js';
import { CONFIG_PATH, clearConfig, setConfig } from '../lib/config.js';
import { printError, printSuccess } from '../lib/output.js';

async function ask(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

function fail(err: unknown): never {
  printError(err instanceof ApiError || err instanceof Error ? err.message : String(err));
  process.exit(1);
}

export function registerAccountCommands(program: Command): void {
  program
    .command('login')
    .description('Save a workspace API key to ~/.specway/config.json')
    .option('--key <key>', 'API key (otherwise you are asked for it)')
    .action(async (opts: { key?: string }) => {
      const origin = apiBase().replace(/\/api\/cli$/, '');
      if (!opts.key) {
        console.log();
        console.log(`  Create a key at ${chalk.cyan(`${origin}/app/settings/team#cli`)}`);
        console.log();
      }
      const key = opts.key ?? (await ask('  Paste the key: '));
      if (!key.startsWith('spw_')) fail('That is not a Specway key (they start with spw_).');
      try {
        const me = await call<Whoami>('/whoami', { key });
        setConfig({ apiKey: key, workspace: me.workspace });
        console.log();
        printSuccess(`Logged in to ${me.workspace}`);
        console.log(chalk.dim(`  Key saved to ${CONFIG_PATH}`));
        console.log();
      } catch (err) {
        fail(err);
      }
    });

  program
    .command('logout')
    .description('Remove the saved API key')
    .action(() => {
      clearConfig();
      printSuccess('Logged out');
    });

  program
    .command('whoami')
    .alias('apis')
    .description('Show the workspace, its docs URL and its APIs')
    .option('--key <key>', 'Specway API key')
    .option('--json', 'Print JSON')
    .action(async (opts: { key?: string; json?: boolean }) => {
      try {
        const me = await call<Whoami>('/whoami', { key: opts.key });
        if (opts.json) {
          console.log(JSON.stringify(me, null, 2));
          return;
        }
        console.log();
        console.log(`  ${chalk.bold(me.workspace)}  ${chalk.cyan(me.docs_url)}`);
        console.log();
        if (me.apis.length === 0) console.log(chalk.dim('  No APIs yet.'));
        for (const a of me.apis) {
          const state = a.active ? '' : chalk.dim(' (off)');
          console.log(`  ${a.slug.padEnd(24)} ${a.name}${state}  ${chalk.dim(`${a.endpoints} endpoints`)}`);
        }
        console.log();
      } catch (err) {
        fail(err);
      }
    });
}
