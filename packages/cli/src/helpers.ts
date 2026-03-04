import chalk from "chalk";
import { findRepoRoot, isInitialized } from "@chathub/core";

export function requireRepo(): string {
  const repoRoot = findRepoRoot();
  if (!repoRoot) {
    console.error(
      chalk.red("Error: Not inside a git repository. Run `git init` first.")
    );
    process.exit(1);
  }
  return repoRoot;
}

export function requireInit(): string {
  const repoRoot = requireRepo();
  if (!isInitialized(repoRoot)) {
    console.error(
      chalk.red("Error: ChatHub not initialized. Run `chathub init` first.")
    );
    process.exit(1);
  }
  return repoRoot;
}

export function resolveId(allIds: string[], prefix: string): string {
  const matches = allIds.filter((id) => id.startsWith(prefix));
  if (matches.length === 0) {
    console.error(chalk.red(`No chat found matching: ${prefix}`));
    process.exit(1);
  }
  if (matches.length > 1) {
    console.error(
      chalk.red(
        `Ambiguous ID prefix "${prefix}". Matches:\n` +
          matches.map((m) => `  ${m}`).join("\n")
      )
    );
    process.exit(1);
  }
  return matches[0];
}
