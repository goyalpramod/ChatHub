#!/usr/bin/env node

import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { exportCommand } from "./commands/export.js";
import { listCommand } from "./commands/list.js";
import { viewCommand } from "./commands/view.js";
import { searchCommand } from "./commands/search.js";
import { linkCommand } from "./commands/link.js";
import { promptCommand } from "./commands/prompt.js";
import { rebuildIndexCommand } from "./commands/rebuild-index.js";

const program = new Command();

program
  .name("chathub")
  .description(
    "Git-native tool to share AI agent chats with your team"
  )
  .version("0.1.0");

program.addCommand(initCommand);
program.addCommand(exportCommand);
program.addCommand(listCommand);
program.addCommand(viewCommand);
program.addCommand(searchCommand);
program.addCommand(linkCommand);
program.addCommand(promptCommand);
program.addCommand(rebuildIndexCommand);

program.parse();
