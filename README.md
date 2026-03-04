# ChatHub

A git-native CLI tool to share AI agent chat transcripts with your team. ChatHub stores conversations alongside your code in a `.chathub/` directory, automatically capturing git context (branch, commits, PR links) so everyone stays aware of the AI-assisted decisions shaping the project.

## Why ChatHub?

When teams use AI coding agents (Cursor, Copilot, Claude, etc.), the conversations that led to architectural decisions, bug fixes, and feature implementations are invisible to teammates. ChatHub makes them visible by:

- **Exporting** agent chat transcripts with full git context
- **Linking** conversations to PRs and branches
- **Searching** across all team conversations
- **Sharing** prompt templates that work well for your project

## Quick Start

```bash
# Install dependencies
pnpm install && pnpm build

# Initialize ChatHub in your repo
chathub init

# Export your most recent Cursor chat
chathub export --source cursor --title "Feature: user auth" --tags "auth,feature"

# List all shared chats
chathub list

# Search across conversations
chathub search "authentication"

# View a specific chat (use ID prefix)
chathub view abc123

# Link a chat to a PR
chathub link abc123 --pr "https://github.com/org/repo/pull/42"
```

## How It Works

ChatHub stores data inside your git repo:

```
.chathub/
  config.json          # Project-level config
  .index.db            # SQLite index (gitignored, rebuilt locally)
  chats/
    <uuid>.json        # Individual chat exports (committed to git)
  prompts/
    <slug>.md          # Shared prompt templates (committed to git)
```

Each chat is a human-readable JSON file that merges cleanly in git. The SQLite index is a local, gitignored cache for fast search and filtering -- it rebuilds automatically from the JSON files.

## Commands

| Command | Description |
|---------|-------------|
| `chathub init` | Initialize `.chathub/` in the current repo |
| `chathub export` | Export a chat transcript with git context |
| `chathub list` | List chats with filters (`--branch`, `--author`, `--tag`, `--pr`) |
| `chathub view <id>` | View a chat in the terminal (supports ID prefix matching) |
| `chathub search <query>` | Full-text search across all chats |
| `chathub link <id> --pr <url>` | Link a chat to a pull request |
| `chathub prompt add <file>` | Add a shared prompt template |
| `chathub prompt list` | List available prompt templates |
| `chathub rebuild-index` | Rebuild the SQLite index from chat files |

### Export Options

```bash
chathub export --source cursor     # Auto-read from Cursor's transcripts (default)
chathub export --file chat.jsonl   # Import from a JSON/JSONL file
chathub export --paste             # Interactive paste mode
chathub export --title "..."       # Set a title
chathub export --tags "a,b,c"      # Add comma-separated tags
chathub export --pr "https://..."  # Link to a PR at export time
```

## What Gets Captured

Each exported chat automatically includes:

- **Branch name** -- what feature/bugfix the chat was about
- **HEAD commit hash** -- exact point in history
- **Recent commit log** -- last 10 commits on the branch
- **Files changed** -- which parts of the codebase were touched
- **Author info** -- from `git config user.name/email`
- **Full conversation** -- all user and assistant messages

## Project Structure

```
packages/
  core/     # Shared library: types, storage, git utils, SQLite index, Cursor parser
  cli/      # CLI tool built with commander.js
  vscode/   # VS Code/Cursor extension (coming soon)
```

## Development

```bash
pnpm install           # Install all dependencies
pnpm build             # Build all packages
pnpm -r dev            # Watch mode for all packages
```

## License

GPL-3.0
