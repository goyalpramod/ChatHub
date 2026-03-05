import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import type { Message } from "./types.js";

interface CursorTranscriptEntry {
  role: "user" | "assistant";
  message?: {
    content?: Array<{
      type: string;
      text?: string;
    }>;
  };
}

export interface ParsedTranscript {
  sessionId: string;
  messages: Message[];
  filePath: string;
}

export function findCursorTranscriptsDir(
  projectPath: string
): string | null {
  const home = os.homedir();
  const encodedPath = projectPath.replace(/\//g, "-").replace(/^-/, "");

  const possiblePaths = [
    path.join(
      home,
      ".cursor",
      "projects",
      encodedPath,
      "agent-transcripts"
    ),
    path.join(
      home,
      ".cursor",
      "projects",
      `Users-${os.userInfo().username}-${encodedPath}`,
      "agent-transcripts"
    ),
  ];

  // Also look for pattern-matched directories
  const cursorProjectsDir = path.join(home, ".cursor", "projects");
  if (fs.existsSync(cursorProjectsDir)) {
    const dirs = fs.readdirSync(cursorProjectsDir);
    const projectName = path.basename(projectPath);
    for (const dir of dirs) {
      if (dir.includes(projectName)) {
        const candidate = path.join(
          cursorProjectsDir,
          dir,
          "agent-transcripts"
        );
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }

  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }

  return null;
}

export function listTranscripts(transcriptsDir: string): string[] {
  if (!fs.existsSync(transcriptsDir)) return [];

  const results: string[] = [];
  const entries = fs.readdirSync(transcriptsDir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const subdir = path.join(transcriptsDir, entry.name);
      const files = fs.readdirSync(subdir);
      for (const file of files) {
        if (file.endsWith(".jsonl")) {
          results.push(path.join(subdir, file));
        }
      }
    } else if (entry.name.endsWith(".jsonl")) {
      results.push(path.join(transcriptsDir, entry.name));
    }
  }

  return results.sort(
    (a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs
  );
}

export function parseTranscript(filePath: string): ParsedTranscript {
  const raw = fs.readFileSync(filePath, "utf-8");
  const lines = raw.split("\n").filter((l) => l.trim().length > 0);

  const messages: Message[] = [];

  for (const line of lines) {
    try {
      const entry = JSON.parse(line) as CursorTranscriptEntry;
      if (!entry.role || !entry.message?.content) continue;

      const textParts = entry.message.content
        .filter((c) => c.type === "text" && c.text)
        .map((c) => c.text!)
        .join("\n");

      if (textParts.trim().length === 0) continue;

      const cleaned = cleanTranscriptText(textParts);
      if (cleaned.length === 0) continue;

      messages.push({
        role: entry.role,
        content: cleaned,
      });
    } catch {
      // skip malformed lines
    }
  }

  const sessionId = path.basename(path.dirname(filePath));

  return { sessionId, messages, filePath };
}

function cleanTranscriptText(text: string): string {
  return text
    .replace(/<user_query>\n?/g, "")
    .replace(/\n?<\/user_query>/g, "")
    .replace(/<system_reminder>[\s\S]*?<\/system_reminder>/g, "")
    .replace(/<user_info>[\s\S]*?<\/user_info>/g, "")
    .replace(/<open_and_recently_viewed_files>[\s\S]*?<\/open_and_recently_viewed_files>/g, "")
    .replace(/<attached_files>[\s\S]*?<\/attached_files>/g, "")
    .replace(/<agent_transcripts>[\s\S]*?<\/agent_transcripts>/g, "")
    .replace(/<agent_skills>[\s\S]*?<\/agent_skills>/g, "")
    .trim();
}

export function generateTitleFromMessages(messages: Message[]): string {
  const firstUserMsg = messages.find((m) => m.role === "user");
  if (!firstUserMsg) return "Untitled Chat";

  const text = firstUserMsg.content.trim();
  const firstLine = text.split("\n")[0];
  if (firstLine.length <= 80) return firstLine;
  return firstLine.slice(0, 77) + "...";
}
