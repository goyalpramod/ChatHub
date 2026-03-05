import { Command } from "commander";
import chalk from "chalk";
import { SearchIndex } from "@chathub/core";
import { requireInit } from "../helpers.js";

export const rebuildIndexCommand = new Command("rebuild-index")
  .description("Rebuild the SQLite search index from chat files")
  .action(() => {
    const repoRoot = requireInit();
    const index = new SearchIndex(repoRoot);
    const count = index.rebuild(repoRoot);
    index.close();

    console.log(chalk.green(`Index rebuilt. ${count} chat(s) indexed.`));
  });
