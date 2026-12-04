import { spawn } from 'node:child_process';
import { hostname } from 'node:os';
import { createInterface } from 'node:readline/promises';
import chalk from 'chalk';
import type { Command } from 'commander';
import { ApiError, apiBase, call, postOpen, type Whoami } from '../lib/api-client.js';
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

function openBrowser(url: string): void {
  const cmd =
    process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '""', url] : [url];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch {
    // no browser here; the URL is printed
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Browser sign-in, like `gh auth login`: show a code, approve it in Specway, get a key. */
async function browserLogin(noBrowser: boolean): Promise<string> {
  const start = await postOpen('/login/start', { client_name: hostname() });
  if (start.status !== 200) fail(String(start.data.error ?? `HTTP ${start.status}`));
  const { device_code, user_code, verification_url } = start.data as Record<string, string>;
  const interval = Number(start.data.interval ?? 2) * 1000;
  const deadline = Date.now() + Number(start.data.expires_in ?? 600) * 1000;
  console.log();
  console.log(`  Your code: ${chalk.bold(user_code)}`);
  console.log(`  ${noBrowser ? 'Open' : 'Opening'} ${chalk.cyan(verification_url)}`);
  console.log(chalk.dim('  Waiting for you to sign in...'));
  if (!noBrowser) openBrowser(verification_url);
  while (Date.now() < deadline) {
    await sleep(interval);
    const poll = await postOpen('/login/poll', { device_code });
    if (poll.status === 202) continue;
    if (poll.status === 200 && typeof poll.data.key === 'string') return poll.data.key;
    fail(String(poll.data.error ?? `HTTP ${poll.status}`));
  }
  fail('Sign-in timed out. Run specway login again.');
}

function fail(err: unknown): never {
  printError(err instanceof ApiError || err instanceof Error ? err.message : String(err));
  process.exit(1);
}

export function registerAccountCommands(program: Command): void {
  program
    .command('login')
    .description('Sign in through the browser and save a workspace key to ~/.specway/config.json')
    .option('--key <key>', 'Save this API key instead of signing in through the browser')
    .option('--paste', 'Paste a key instead of signing in through the browser')
    .option('--no-browser', 'Print the sign-in link instead of opening it')
    .action(async (opts: { key?: string; paste?: boolean; browser: boolean }) => {
      let key = opts.key;
      if (!key && opts.paste) {
        const origin = apiBase().replace(/\/api\/cli$/, '');
        console.log();
        console.log(`  Create a key at ${chalk.cyan(`${origin}/app/settings/team#cli`)}`);
        console.log();
        key = await ask('  Paste the key: ');
      }
      if (!key) key = await browserLogin(!opts.browser);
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
