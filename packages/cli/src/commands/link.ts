import { Command } from "commander";
import chalk from "chalk";
import { loadChat, saveChat, listChatFiles, SearchIndex } from "@chathub/core";
import { requireInit, resolveId } from "../helpers.js";

export const linkCommand = new Command("link")
  .description("Link a chat to a pull request")
  .argument("<id>", "Chat ID (full or prefix)")
  .requiredOption("--pr <url>", "Pull request URL")
  .action((idPrefix: string, opts: { pr: string }) => {
    const repoRoot = requireInit();
    const id = resolveId(listChatFiles(repoRoot), idPrefix);
    const chat = loadChat(repoRoot, id)!;

    chat.git_context.pr_url = opts.pr;
    saveChat(repoRoot, chat);

    const index = new SearchIndex(repoRoot);
    index.indexChat(chat);
    index.close();

    console.log(chalk.green(`Linked chat ${chat.id.slice(0, 8)} to PR: ${opts.pr}`));
  });
