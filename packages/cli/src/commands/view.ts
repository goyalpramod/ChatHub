import { Command } from "commander";
import chalk from "chalk";
import { loadChat, listChatFiles } from "@chathub/core";
import { requireInit, resolveId } from "../helpers.js";

export const viewCommand = new Command("view")
  .description("View a specific chat transcript")
  .argument("<id>", "Chat ID (full or prefix)")
  .action((idPrefix: string) => {
    const repoRoot = requireInit();
    const id = resolveId(listChatFiles(repoRoot), idPrefix);
    const chat = loadChat(repoRoot, id)!;

    console.log(chalk.bold.cyan(`\n${chat.title}`));
    console.log(chalk.dim("\u2500".repeat(60)));
    console.log(chalk.dim(`ID:       ${chat.id}`));
    console.log(chalk.dim(`Source:   ${chat.source}`));
    console.log(chalk.dim(`Author:   ${chat.author.name} <${chat.author.email}>`));
    console.log(chalk.dim(`Date:     ${chat.created_at}`));
    console.log(chalk.dim(`Branch:   ${chat.git_context.branch}`));
    console.log(chalk.dim(`Commit:   ${chat.git_context.commit_hash.slice(0, 8)}`));
    if (chat.git_context.pr_url) {
      console.log(chalk.dim(`PR:       ${chat.git_context.pr_url}`));
    }
    if (chat.tags.length > 0) {
      console.log(chalk.dim(`Tags:     ${chat.tags.join(", ")}`));
    }
    if (chat.git_context.files_changed.length > 0) {
      console.log(chalk.dim(`Files:    ${chat.git_context.files_changed.length} changed`));
      for (const f of chat.git_context.files_changed.slice(0, 10)) {
        console.log(chalk.dim(`          ${f}`));
      }
      if (chat.git_context.files_changed.length > 10) {
        console.log(
          chalk.dim(`          ... and ${chat.git_context.files_changed.length - 10} more`)
        );
      }
    }
    if (chat.git_context.commit_log.length > 0) {
      console.log(chalk.dim("\nRecent commits:"));
      for (const c of chat.git_context.commit_log.slice(0, 5)) {
        console.log(chalk.dim(`  ${c}`));
      }
    }

    console.log(chalk.dim("\n" + "\u2500".repeat(60)));
    console.log(
      chalk.bold(`\nConversation (${chat.messages.length} messages):\n`)
    );

    for (const msg of chat.messages) {
      const roleColor =
        msg.role === "user"
          ? chalk.bold.green
          : msg.role === "assistant"
            ? chalk.bold.blue
            : chalk.bold.yellow;

      console.log(roleColor(`[${msg.role.toUpperCase()}]`));
      console.log(msg.content);
      console.log();
    }
  });
