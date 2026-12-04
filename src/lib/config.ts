import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

interface SpecwayConfig {
  apiKey?: string;
  workspace?: string;
}

const CONFIG_DIR = join(homedir(), '.specway');
const CONFIG_FILE = join(CONFIG_DIR, 'config.json');

export function getConfig(): SpecwayConfig {
  try {
    if (!existsSync(CONFIG_FILE)) return {};
    return JSON.parse(readFileSync(CONFIG_FILE, 'utf-8'));
  } catch {
    return {};
  }
}

export function setConfig(updates: Partial<SpecwayConfig>): void {
  const config = { ...getConfig(), ...updates };
  if (!existsSync(CONFIG_DIR)) mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  writeFileSync(CONFIG_FILE, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  chmodSync(CONFIG_FILE, 0o600);
}

export function clearConfig(): void {
  rmSync(CONFIG_FILE, { force: true });
}

export const CONFIG_PATH = CONFIG_FILE;

/** API key from: --key > SPECWAY_TOKEN > SPECWAY_API_KEY > ~/.specway/config.json */
export function resolveApiKey(flagValue?: string): string | undefined {
  return (
    flagValue || process.env.SPECWAY_TOKEN || process.env.SPECWAY_API_KEY || getConfig().apiKey
  );
}
