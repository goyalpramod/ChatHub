import { Command } from "commander";
import chalk from "chalk";
import Table from "cli-table3";
import * as fs from "fs";
import * as path from "path";
import { savePrompt, loadAllPrompts, getAuthor } from "@chathub/core";
import type { Prompt } from "@chathub/core";
import { requireInit } from "../helpers.js";

export const promptCommand = new Command("prompt")
  .description("Manage shared prompt templates");

promptCommand
  .command("add <file>")
  .description("Add a prompt template from a markdown file")
  .option("--title <title>", "Prompt title (defaults to filename)")
  .option("--tags <tags>", "Comma-separated tags")
  .action(async (filePath: string, opts: { title?: string; tags?: string }) => {
    const repoRoot = requireInit();

    const resolvedPath = path.resolve(filePath);
    if (!fs.existsSync(resolvedPath)) {
      console.error(chalk.red(`File not found: ${filePath}`));
      process.exit(1);
    }

    const content = fs.readFileSync(resolvedPath, "utf-8");
    const slug = path
      .basename(filePath, path.extname(filePath))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const author = await getAuthor(repoRoot);
    const tags: string[] = opts.tags
      ? opts.tags.split(",").map((t) => t.trim()).filter(Boolean)
      : [];

    const prompt: Prompt = {
      slug,
      title: opts.title ?? path.basename(filePath, path.extname(filePath)),
      content,
      author,
      created_at: new Date().toISOString(),
      tags,
    };

    savePrompt(repoRoot, prompt);
    console.log(chalk.green(`Prompt saved: ${prompt.slug}`));
    console.log(chalk.dim(`  Title: ${prompt.title}`));
    console.log(chalk.dim(`  Slug:  ${prompt.slug}`));
  });

promptCommand
  .command("list")
  .alias("ls")
  .description("List all shared prompt templates")
  .action(() => {
    const repoRoot = requireInit();
    const prompts = loadAllPrompts(repoRoot);

    if (prompts.length === 0) {
      console.log(chalk.yellow("No prompts found."));
      return;
    }

    const table = new Table({
      head: [
        chalk.cyan("Slug"),
        chalk.cyan("Title"),
        chalk.cyan("Author"),
        chalk.cyan("Tags"),
        chalk.cyan("Date"),
      ],
      colWidths: [20, 30, 16, 20, 12],
      wordWrap: true,
    });

    for (const p of prompts) {
      table.push([
        p.slug,
        p.title,
        p.author.name,
        p.tags.join(", "),
        p.created_at.slice(0, 10),
      ]);
    }

    console.log(table.toString());
    console.log(chalk.dim(`\n${prompts.length} prompt(s) found.`));
  });
