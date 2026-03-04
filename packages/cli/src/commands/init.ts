import { Command } from "commander";
import chalk from "chalk";
import { isInitialized, initChatHub } from "@chathub/core";
import { requireRepo } from "../helpers.js";

export const initCommand = new Command("init")
  .description("Initialize ChatHub in the current git repository")
  .action(() => {
    const repoRoot = requireRepo();

    if (isInitialized(repoRoot)) {
      console.log(chalk.yellow("ChatHub is already initialized in this repo."));
      return;
    }

    initChatHub(repoRoot);
    console.log(chalk.green("ChatHub initialized!"));
    console.log(chalk.dim(`  Created .chathub/ in ${repoRoot}`));
    console.log(
      chalk.dim("  Run `chathub export` to share your first agent chat.")
    );
  });
