import { Command } from "commander";
import chalk from "chalk";
import { v4 as uuidv4 } from "uuid";
import * as fs from "fs";
import * as readline from "readline";
import {
  saveChat,
  collectGitContext,
  getAuthor,
  findCursorTranscriptsDir,
  listTranscripts,
  parseTranscript,
  generateTitleFromMessages,
  SearchIndex,
} from "@chathub/core";
import type { Chat, Message } from "@chathub/core";
import { requireInit } from "../helpers.js";

export const exportCommand = new Command("export")
  .description("Export an agent chat transcript with git context")
  .option("--source <type>", 'Source type: "cursor", "file", or "paste"')
  .option("--file <path>", "Path to a JSON/JSONL transcript file")
  .option("--paste", "Interactive mode: paste your conversation")
  .option("--title <title>", "Title for the exported chat")
  .option("--tags <tags>", "Comma-separated tags")
  .option("--pr <url>", "Associated pull request URL")
  .action(async (opts) => {
    const repoRoot = requireInit();

    let messages: Message[] = [];
    let source: Chat["source"] = "cursor";

    if (opts.file) {
      source = "file";
      messages = loadFromFile(opts.file);
    } else if (opts.paste) {
      source = "paste";
      messages = await readFromPaste();
    } else if (opts.source === "cursor" || !opts.source) {
      source = "cursor";
      messages = exportFromCursor(repoRoot);
    } else {
      console.error(
        chalk.red(`Unknown source: ${opts.source}. Use cursor, file, or paste.`)
      );
      process.exit(1);
    }

    if (messages.length === 0) {
      console.error(chalk.red("No messages found. Nothing to export."));
      process.exit(1);
    }

    const [gitContext, author] = await Promise.all([
      collectGitContext(repoRoot),
      getAuthor(repoRoot),
    ]);

    if (opts.pr) {
      gitContext.pr_url = opts.pr;
    }

    const tags: string[] = opts.tags
      ? opts.tags.split(",").map((t: string) => t.trim()).filter(Boolean)
      : [];

    const title: string = opts.title || generateTitleFromMessages(messages);

    const chat: Chat = {
      id: uuidv4(),
      title,
      source,
      author,
      created_at: new Date().toISOString(),
      git_context: gitContext,
      tags,
      messages,
    };

    saveChat(repoRoot, chat);

    const index = new SearchIndex(repoRoot);
    index.indexChat(chat);
    index.close();

    console.log(chalk.green("Chat exported!"));
    console.log(chalk.dim(`  ID:       ${chat.id}`));
    console.log(chalk.dim(`  Title:    ${chat.title}`));
    console.log(chalk.dim(`  Messages: ${chat.messages.length}`));
    console.log(chalk.dim(`  Branch:   ${chat.git_context.branch}`));
    console.log(chalk.dim(`  Commit:   ${chat.git_context.commit_hash.slice(0, 8)}`));
    if (chat.tags.length > 0) {
      console.log(chalk.dim(`  Tags:     ${chat.tags.join(", ")}`));
    }
    if (chat.git_context.pr_url) {
      console.log(chalk.dim(`  PR:       ${chat.git_context.pr_url}`));
    }
  });

function loadFromFile(filePath: string): Message[] {
  if (!fs.existsSync(filePath)) {
    console.error(chalk.red(`File not found: ${filePath}`));
    process.exit(1);
  }

  const raw = fs.readFileSync(filePath, "utf-8");

  if (filePath.endsWith(".jsonl")) {
    const messages: Message[] = [];
    for (const line of raw.split("\n").filter((l: string) => l.trim())) {
      try {
        const entry = JSON.parse(line);
        if (entry.role && entry.message?.content) {
          const text = entry.message.content
            .filter((c: { type: string; text?: string }) => c.type === "text" && c.text)
            .map((c: { text: string }) => c.text)
            .join("\n");
          if (text.trim()) {
            messages.push({ role: entry.role, content: text.trim() });
          }
        }
      } catch {
        // skip malformed lines
      }
    }
    return messages;
  }

  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (m: unknown): m is Message =>
          typeof m === "object" &&
          m !== null &&
          "role" in m &&
          "content" in m
      );
    }
    if (parsed.messages && Array.isArray(parsed.messages)) {
      return parsed.messages as Message[];
    }
  } catch {
    // not valid JSON
  }

  return [{ role: "user", content: raw.trim() }];
}

function exportFromCursor(repoRoot: string): Message[] {
  const transcriptsDir = findCursorTranscriptsDir(repoRoot);
  if (!transcriptsDir) {
    console.error(
      chalk.red(
        "Could not find Cursor agent-transcripts directory.\n" +
          "Use --file <path> or --paste instead."
      )
    );
    process.exit(1);
  }

  const transcripts = listTranscripts(transcriptsDir);
  if (transcripts.length === 0) {
    console.error(chalk.red("No transcripts found in Cursor's directory."));
    process.exit(1);
  }

  console.log(chalk.cyan(`Found ${transcripts.length} transcript(s). Using most recent.`));

  const parsed = parseTranscript(transcripts[0]);
  console.log(
    chalk.dim(`  Session: ${parsed.sessionId} (${parsed.messages.length} messages)`)
  );

  return parsed.messages;
}

async function readFromPaste(): Promise<Message[]> {
  console.log(
    chalk.cyan(
      "Paste your conversation below. Use blank lines between messages.\n" +
        "Prefix lines with 'user: ' or 'assistant: ' to indicate role.\n" +
        "Press Ctrl+D (or Ctrl+Z on Windows) when done.\n"
    )
  );

  const rl = readline.createInterface({ input: process.stdin });
  const lines: string[] = [];

  for await (const line of rl) {
    lines.push(line);
  }

  const fullText = lines.join("\n");
  const messages: Message[] = [];
  const blocks = fullText.split(/\n(?=(?:user|assistant|system):\s)/i);

  for (const block of blocks) {
    const match = block.match(/^(user|assistant|system):\s*([\s\S]+)/i);
    if (match) {
      messages.push({
        role: match[1].toLowerCase() as Message["role"],
        content: match[2].trim(),
      });
    } else if (block.trim()) {
      messages.push({ role: "user", content: block.trim() });
    }
  }

  return messages;
}
