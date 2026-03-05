import * as fs from "fs";
import * as path from "path";
import type { Chat, ChatHubConfig, Prompt, Author } from "./types.js";

const CHATHUB_DIR = ".chathub";
const CHATS_DIR = "chats";
const PROMPTS_DIR = "prompts";
const CONFIG_FILE = "config.json";
const GITIGNORE_FILE = ".gitignore";

export function findRepoRoot(startDir: string = process.cwd()): string | null {
  let dir = path.resolve(startDir);
  while (true) {
    if (fs.existsSync(path.join(dir, ".git"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export function chatHubDir(repoRoot: string): string {
  return path.join(repoRoot, CHATHUB_DIR);
}

export function chatsDir(repoRoot: string): string {
  return path.join(chatHubDir(repoRoot), CHATS_DIR);
}

export function promptsDir(repoRoot: string): string {
  return path.join(chatHubDir(repoRoot), PROMPTS_DIR);
}

export function configPath(repoRoot: string): string {
  return path.join(chatHubDir(repoRoot), CONFIG_FILE);
}

export function indexDbPath(repoRoot: string): string {
  return path.join(chatHubDir(repoRoot), ".index.db");
}

export function isInitialized(repoRoot: string): boolean {
  return fs.existsSync(chatHubDir(repoRoot));
}

export function initChatHub(repoRoot: string): void {
  const hub = chatHubDir(repoRoot);
  fs.mkdirSync(chatsDir(repoRoot), { recursive: true });
  fs.mkdirSync(promptsDir(repoRoot), { recursive: true });

  const config: ChatHubConfig = {
    version: "0.1.0",
    created_at: new Date().toISOString(),
  };
  fs.writeFileSync(configPath(repoRoot), JSON.stringify(config, null, 2));

  const gitignorePath = path.join(hub, GITIGNORE_FILE);
  fs.writeFileSync(gitignorePath, ".index.db\n");
}

export function saveChat(repoRoot: string, chat: Chat): void {
  const filePath = path.join(chatsDir(repoRoot), `${chat.id}.json`);
  fs.writeFileSync(filePath, JSON.stringify(chat, null, 2));
}

export function loadChat(repoRoot: string, id: string): Chat | null {
  const filePath = path.join(chatsDir(repoRoot), `${id}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as Chat;
}

export function listChatFiles(repoRoot: string): string[] {
  const dir = chatsDir(repoRoot);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(".json", ""));
}

export function loadAllChats(repoRoot: string): Chat[] {
  return listChatFiles(repoRoot)
    .map((id) => loadChat(repoRoot, id))
    .filter((c): c is Chat => c !== null);
}

export function savePrompt(repoRoot: string, prompt: Prompt): void {
  const filePath = path.join(promptsDir(repoRoot), `${prompt.slug}.md`);
  const frontmatter = [
    "---",
    `title: "${prompt.title}"`,
    `author: "${prompt.author.name} <${prompt.author.email}>"`,
    `created_at: "${prompt.created_at}"`,
    `tags: [${prompt.tags.map((t) => `"${t}"`).join(", ")}]`,
    "---",
    "",
  ].join("\n");
  fs.writeFileSync(filePath, frontmatter + prompt.content);
}

export function loadPrompt(repoRoot: string, slug: string): Prompt | null {
  const filePath = path.join(promptsDir(repoRoot), `${slug}.md`);
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf-8");
  return parsePromptFile(slug, raw);
}

function parsePromptFile(slug: string, raw: string): Prompt {
  const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fmMatch) {
    return {
      slug,
      title: slug,
      content: raw,
      author: { name: "unknown", email: "unknown" },
      created_at: new Date().toISOString(),
      tags: [],
    };
  }

  const fm = fmMatch[1];
  const content = raw.slice(fmMatch[0].length);

  const titleMatch = fm.match(/title:\s*"(.+?)"/);
  const authorMatch = fm.match(/author:\s*"(.+?)\s*<(.+?)>"/);
  const dateMatch = fm.match(/created_at:\s*"(.+?)"/);
  const tagsMatch = fm.match(/tags:\s*\[(.+?)\]/);

  const author: Author = authorMatch
    ? { name: authorMatch[1].trim(), email: authorMatch[2] }
    : { name: "unknown", email: "unknown" };

  const tags = tagsMatch
    ? tagsMatch[1]
        .split(",")
        .map((t) => t.trim().replace(/"/g, ""))
        .filter(Boolean)
    : [];

  return {
    slug,
    title: titleMatch?.[1] ?? slug,
    content,
    author,
    created_at: dateMatch?.[1] ?? new Date().toISOString(),
    tags,
  };
}

export function listPromptFiles(repoRoot: string): string[] {
  const dir = promptsDir(repoRoot);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.replace(".md", ""));
}

export function loadAllPrompts(repoRoot: string): Prompt[] {
  return listPromptFiles(repoRoot)
    .map((slug) => loadPrompt(repoRoot, slug))
    .filter((p): p is Prompt => p !== null);
}
