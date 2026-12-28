import { createRequire } from 'node:module';
import { Command } from 'commander';
import { registerValidateCommand } from './commands/validate.js';
import { registerInitCommand } from './commands/init.js';
import { registerPreviewCommand } from './commands/preview.js';
import { registerDiffCommand } from './commands/diff.js';
import { registerPublishCommand } from './commands/publish.js';
import { registerAccountCommands } from './commands/account.js';

// Same relative path from src/ and from the bundled dist/, and npm always ships package.json.
const { version } = createRequire(import.meta.url)('../package.json') as { version: string };

const program = new Command();

program
  .name('specway')
  .description('Publish OpenAPI specs to Specway, check them for breaking changes, and validate, preview and diff them locally')
  .version(version);

registerValidateCommand(program);
registerInitCommand(program);
registerPreviewCommand(program);
registerDiffCommand(program);
registerPublishCommand(program);
registerAccountCommands(program);

program.parse();
