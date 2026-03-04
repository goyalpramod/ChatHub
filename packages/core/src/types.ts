export interface Author {
  name: string;
  email: string;
}

export interface Message {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp?: string;
}

export interface GitContext {
  branch: string;
  commit_hash: string;
  commit_log: string[];
  pr_url?: string;
  files_changed: string[];
}

export interface Chat {
  id: string;
  title: string;
  source: "cursor" | "file" | "paste";
  author: Author;
  created_at: string;
  git_context: GitContext;
  tags: string[];
  messages: Message[];
}

export interface Prompt {
  slug: string;
  title: string;
  content: string;
  author: Author;
  created_at: string;
  tags: string[];
}

export interface ChatHubConfig {
  version: string;
  created_at: string;
}

export interface ChatFilter {
  branch?: string;
  author?: string;
  tag?: string;
  pr?: string;
}

export interface ChatSummary {
  id: string;
  title: string;
  source: string;
  author: Author;
  created_at: string;
  branch: string;
  tags: string[];
  message_count: number;
  pr_url?: string;
}
