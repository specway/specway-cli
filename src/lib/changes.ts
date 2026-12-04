import chalk from 'chalk';
import type { CheckResult } from './api-client.js';

const code = (s: string) => s.replace(/`([^`]+)`/g, (_m, v) => chalk.cyan(v));

/** The result of `specway check` for a terminal. */
export function printChanges(r: CheckResult): void {
  const total = r.added.length + r.changed.length + r.removed.length;
  console.log();
  if (total === 0) {
    console.log(`  ${chalk.green('✓')} No endpoint changes for ${chalk.bold(r.api.name)}.`);
    console.log();
    return;
  }
  const counts = [
    r.breaking ? chalk.red.bold(`${r.breaking} breaking`) : chalk.green('0 breaking'),
    `${r.added.length} added`,
    `${r.changed.length} changed`,
    `${r.removed.length} removed`,
  ].join(chalk.dim(' · '));
  console.log(`  ${chalk.bold(r.api.name)}  ${counts}`);
  console.log();
  for (const e of r.added) {
    console.log(`  ${chalk.green('+')} ${e.method.padEnd(6)} ${e.path}`);
  }
  for (const e of r.changed) {
    const breaks = e.breaking.length > 0;
    console.log(`  ${breaks ? chalk.red('!') : chalk.yellow('~')} ${e.method.padEnd(6)} ${e.path}`);
    for (const c of e.changes) {
      const isBreaking = e.breaking.includes(c);
      console.log(`      ${isBreaking ? chalk.red(`Breaking: ${code(c)}`) : chalk.dim(code(c))}`);
    }
  }
  for (const e of r.removed) {
    console.log(`  ${chalk.red('-')} ${e.method.padEnd(6)} ${e.path}  ${chalk.red('Breaking: endpoint removed')}`);
  }
  console.log();
}

/** The same result as Markdown, for a pull request comment. */
export function changesMarkdown(r: CheckResult): string {
  const total = r.added.length + r.changed.length + r.removed.length;
  const lines: string[] = ['<!-- specway-check -->', `### Specway: ${r.api.name}`, ''];
  if (total === 0) {
    lines.push('No endpoint changes.');
    return lines.join('\n');
  }
  lines.push(
    `**${r.breaking} breaking** · ${r.added.length} added · ${r.changed.length} changed · ${r.removed.length} removed`,
    ''
  );
  if (r.removed.length || r.changed.some((c) => c.breaking.length)) {
    lines.push('#### Breaking', '');
    for (const e of r.removed) lines.push(`- \`${e.method} ${e.path}\`: endpoint removed`);
    for (const e of r.changed) {
      for (const b of e.breaking) lines.push(`- \`${e.method} ${e.path}\`: ${b}`);
    }
    lines.push('');
  }
  const other = r.changed.flatMap((e) =>
    e.changes.filter((c) => !e.breaking.includes(c)).map((c) => `- \`${e.method} ${e.path}\`: ${c}`)
  );
  if (r.added.length || other.length) {
    lines.push('#### Other changes', '');
    for (const e of r.added) lines.push(`- \`${e.method} ${e.path}\`: added`);
    lines.push(...other, '');
  }
  return lines.join('\n');
}
