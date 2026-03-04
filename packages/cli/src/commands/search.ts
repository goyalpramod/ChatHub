import { Command } from "commander";
import chalk from "chalk";
import Table from "cli-table3";
import { SearchIndex } from "@chathub/core";
import { requireInit } from "../helpers.js";

export const searchCommand = new Command("search")
  .description("Full-text search across all chat transcripts")
  .argument("<query>", "Search query")
  .action((query: string) => {
    const repoRoot = requireInit();

    const index = new SearchIndex(repoRoot);
    const results = index.search(query);
    index.close();

    if (results.length === 0) {
      console.log(chalk.yellow(`No results for: ${query}`));
      return;
    }

    const table = new Table({
      head: [
        chalk.cyan("ID"),
        chalk.cyan("Title"),
        chalk.cyan("Author"),
        chalk.cyan("Branch"),
        chalk.cyan("Date"),
      ],
      colWidths: [10, 40, 16, 20, 12],
      wordWrap: true,
    });

    for (const chat of results) {
      table.push([
        chat.id.slice(0, 8),
        chat.title.length > 38
          ? chat.title.slice(0, 35) + "..."
          : chat.title,
        chat.author.name,
        chat.branch,
        chat.created_at.slice(0, 10),
      ]);
    }

    console.log(table.toString());
    console.log(chalk.dim(`\n${results.length} result(s) found.`));
  });
