import { resolveApiKey } from './config.js';

/**
 * Client for specway.com/api/cli. Every call takes a workspace API key
 * (Settings, then Team, then CLI keys in Specway).
 */

const DEFAULT_API_URL = 'https://specway.com/api/cli';

export function apiBase(): string {
  return (process.env.SPECWAY_API_URL || DEFAULT_API_URL).replace(/\/$/, '');
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: Record<string, unknown> = {}
  ) {
    super(message);
  }
}

export const NO_KEY =
  'No API key. Run `specway login`, or set SPECWAY_TOKEN. Create a key in Specway under Settings, then Team, then CLI keys.';

export async function call<T>(
  path: string,
  opts: { key?: string; body?: unknown } = {}
): Promise<T> {
  const key = resolveApiKey(opts.key);
  if (!key) throw new ApiError(NO_KEY, 401);
  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      method: opts.body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'User-Agent': 'specway-cli',
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch (err) {
    throw new ApiError(`Could not reach ${apiBase()}: ${err instanceof Error ? err.message : err}`, 0);
  }
  const text = await res.text();
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ApiError(`HTTP ${res.status} from ${apiBase()}${path}`, res.status);
  }
  if (!res.ok || data.ok === false) {
    throw new ApiError(String(data.error ?? `HTTP ${res.status}`), res.status, data);
  }
  return data as T;
}

export type ApiSummary = {
  id: string;
  slug: string;
  name: string;
  endpoints: number;
  active: boolean;
  source_url: string | null;
  last_synced_at: string | null;
};

export type Whoami = { workspace: string; docs_url: string; apis: ApiSummary[] };

export type EndpointLine = { method: string; path: string; name: string };

export type CheckResult = {
  api: { slug: string; name: string };
  breaking: number;
  added: EndpointLine[];
  changed: Array<EndpointLine & { changes: string[]; breaking: string[] }>;
  removed: EndpointLine[];
};

export type PushResult = {
  api: { slug: string; name: string };
  added: number;
  changed: number;
  removed: number;
  breaking: number;
  docs_url: string;
  changelog_url: string;
};

export type ContentResult = {
  api: { slug: string; name: string };
  docs_url: string;
  dry_run?: boolean;
  guides?: {
    sections: { title: string; slug: string; from: string; pages: { title: string; slug: string; from: string }[] }[];
    pages: number;
    added: string[];
    updated: string[];
    removed: string[];
  };
  changelog?: { added: string[]; updated: string[]; removed: string[]; total: number; url: string };
};
