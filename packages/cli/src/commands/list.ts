import { Command } from "commander";
import chalk from "chalk";
import Table from "cli-table3";
import { SearchIndex } from "@chathub/core";
import type { ChatFilter } from "@chathub/core";
import { requireInit } from "../helpers.js";

export const listCommand = new Command("list")
  .alias("ls")
  .description("List exported chats")
  .option("--branch <name>", "Filter by branch")
  .option("--author <name>", "Filter by author name or email")
  .option("--tag <tag>", "Filter by tag")
  .option("--pr <url>", "Filter by PR URL")
  .action((opts) => {
    const repoRoot = requireInit();

    const index = new SearchIndex(repoRoot);

    const filter: ChatFilter = {};
    if (opts.branch) filter.branch = opts.branch;
    if (opts.author) filter.author = opts.author;
    if (opts.tag) filter.tag = opts.tag;
    if (opts.pr) filter.pr = opts.pr;

    const chats = index.list(
      Object.keys(filter).length > 0 ? filter : undefined
    );
    index.close();

    if (chats.length === 0) {
      console.log(chalk.yellow("No chats found."));
      return;
    }

    const table = new Table({
      head: [
        chalk.cyan("ID"),
        chalk.cyan("Title"),
        chalk.cyan("Author"),
        chalk.cyan("Branch"),
        chalk.cyan("Msgs"),
        chalk.cyan("Date"),
      ],
      colWidths: [10, 40, 16, 20, 6, 12],
      wordWrap: true,
    });

    for (const chat of chats) {
      table.push([
        chat.id.slice(0, 8),
        chat.title.length > 38
          ? chat.title.slice(0, 35) + "..."
          : chat.title,
        chat.author.name,
        chat.branch,
        String(chat.message_count),
        chat.created_at.slice(0, 10),
      ]);
    }

    console.log(table.toString());
    console.log(chalk.dim(`\n${chats.length} chat(s) found.`));
  });
