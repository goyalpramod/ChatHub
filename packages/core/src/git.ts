import simpleGit, { type SimpleGit } from "simple-git";
import type { Author, GitContext } from "./types.js";

function git(cwd: string): SimpleGit {
  return simpleGit(cwd);
}

export async function getAuthor(cwd: string): Promise<Author> {
  const g = git(cwd);
  const name = (await g.getConfig("user.name")).value ?? "unknown";
  const email = (await g.getConfig("user.email")).value ?? "unknown";
  return { name: name.trim(), email: email.trim() };
}

export async function getBranch(cwd: string): Promise<string> {
  const g = git(cwd);
  const status = await g.status();
  return status.current ?? "HEAD";
}

export async function getCommitHash(cwd: string): Promise<string> {
  const g = git(cwd);
  return (await g.revparse(["HEAD"])).trim();
}

export async function getRecentCommits(
  cwd: string,
  count: number = 10
): Promise<string[]> {
  const g = git(cwd);
  const log = await g.log({ maxCount: count });
  return log.all.map((c) => `${c.hash.slice(0, 8)} ${c.message}`);
}

export async function getFilesChanged(cwd: string): Promise<string[]> {
  const g = git(cwd);
  try {
    const defaultBranch = await detectDefaultBranch(cwd);
    const diff = await g.diff(["--name-only", `${defaultBranch}...HEAD`]);
    const files = diff
      .split("\n")
      .map((f) => f.trim())
      .filter(Boolean);
    if (files.length > 0) return files;
  } catch {
    // fall through to status-based detection
  }
  const status = await g.status();
  return [
    ...status.modified,
    ...status.created,
    ...status.not_added,
    ...status.renamed.map((r) => r.to),
  ];
}

async function detectDefaultBranch(cwd: string): Promise<string> {
  const g = git(cwd);
  try {
    const remoteInfo = await g.remote(["show", "origin"]);
    if (typeof remoteInfo === "string") {
      const match = remoteInfo.match(/HEAD branch:\s*(\S+)/);
      if (match) return `origin/${match[1]}`;
    }
  } catch {
    // ignore
  }
  const branches = await g.branchLocal();
  if (branches.all.includes("main")) return "main";
  if (branches.all.includes("master")) return "master";
  return "HEAD~10";
}

export async function getRemoteUrl(cwd: string): Promise<string | null> {
  const g = git(cwd);
  try {
    const remotes = await g.getRemotes(true);
    const origin = remotes.find((r) => r.name === "origin");
    if (!origin) return null;
    return origin.refs.fetch ?? origin.refs.push ?? null;
  } catch {
    return null;
  }
}

export function parseGitHubUrl(
  remoteUrl: string
): { owner: string; repo: string } | null {
  const sshMatch = remoteUrl.match(/git@github\.com:(.+?)\/(.+?)(?:\.git)?$/);
  if (sshMatch) return { owner: sshMatch[1], repo: sshMatch[2] };
  const httpsMatch = remoteUrl.match(
    /https?:\/\/github\.com\/(.+?)\/(.+?)(?:\.git)?$/
  );
  if (httpsMatch) return { owner: httpsMatch[1], repo: httpsMatch[2] };
  return null;
}

export async function collectGitContext(cwd: string): Promise<GitContext> {
  const [branch, commit_hash, commit_log, files_changed] = await Promise.all([
    getBranch(cwd),
    getCommitHash(cwd),
    getRecentCommits(cwd),
    getFilesChanged(cwd),
  ]);

  return {
    branch,
    commit_hash,
    commit_log,
    files_changed,
  };
}
