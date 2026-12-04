import { Command } from 'commander';
import { registerValidateCommand } from './commands/validate.js';
import { registerInitCommand } from './commands/init.js';
import { registerPreviewCommand } from './commands/preview.js';
import { registerDiffCommand } from './commands/diff.js';
import { registerPublishCommand } from './commands/publish.js';
import { registerAccountCommands } from './commands/account.js';

const program = new Command();

program
  .name('specway')
  .description('Publish OpenAPI specs to Specway, check them for breaking changes, and validate, preview and diff them locally')
  .version('1.1.0');

registerValidateCommand(program);
registerInitCommand(program);
registerPreviewCommand(program);
registerDiffCommand(program);
registerPublishCommand(program);
registerAccountCommands(program);

program.parse();
