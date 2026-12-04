import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';

const MARKDOWN = /\.(mdx?|markdown)$/i;
// Folders a docs repo keeps next to its pages that are not pages
const SKIP_DIR = /^(\.|_|node_modules$|snippets$|images?$|assets$|static$|public$)/;

export type ContentFile = { path: string; content: string };

function walk(dir: string, root: string, out: ContentFile[]): void {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (!SKIP_DIR.test(name)) walk(full, root, out);
    } else if (MARKDOWN.test(name)) {
      out.push({ path: relative(root, full).split(sep).join('/'), content: readFileSync(full, 'utf8') });
    }
  }
}

/** Every Markdown/MDX file under a folder, paths relative to it. */
export function readMarkdownFolder(dir: string): ContentFile[] {
  if (!statSync(dir).isDirectory()) throw new Error(`${dir} is not a folder.`);
  const out: ContentFile[] = [];
  walk(dir, dir, out);
  if (out.length === 0) throw new Error(`No .md or .mdx files under ${dir}.`);
  return out;
}

/** A CHANGELOG.md, or a folder with one file per post. */
export function readChangelog(path: string): ContentFile[] {
  if (statSync(path).isDirectory()) return readMarkdownFolder(path);
  return [{ path: basename(path), content: readFileSync(path, 'utf8') }];
}
