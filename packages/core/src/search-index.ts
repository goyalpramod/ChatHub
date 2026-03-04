import Database from "better-sqlite3";
import * as path from "path";
import * as fs from "fs";
import type { Chat, ChatFilter, ChatSummary } from "./types.js";
import { indexDbPath, loadAllChats } from "./storage.js";

export class SearchIndex {
  private db: Database.Database;

  constructor(repoRoot: string) {
    const dbPath = indexDbPath(repoRoot);
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chats (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        source TEXT NOT NULL,
        author_name TEXT NOT NULL,
        author_email TEXT NOT NULL,
        created_at TEXT NOT NULL,
        branch TEXT NOT NULL DEFAULT '',
        commit_hash TEXT NOT NULL DEFAULT '',
        pr_url TEXT DEFAULT '',
        message_count INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS chat_tags (
        chat_id TEXT NOT NULL,
        tag TEXT NOT NULL,
        PRIMARY KEY (chat_id, tag),
        FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS chat_fts USING fts5(
        id,
        title,
        content,
        author_name,
        branch,
        tags
      );
    `);
  }

  rebuild(repoRoot: string): number {
    const chats = loadAllChats(repoRoot);
    this.db.exec("DELETE FROM chat_tags");
    this.db.exec("DELETE FROM chats");
    this.db.exec("DELETE FROM chat_fts");

    const insertChat = this.db.prepare(`
      INSERT OR REPLACE INTO chats (id, title, source, author_name, author_email, created_at, branch, commit_hash, pr_url, message_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTag = this.db.prepare(`
      INSERT OR IGNORE INTO chat_tags (chat_id, tag) VALUES (?, ?)
    `);
    const insertFts = this.db.prepare(`
      INSERT INTO chat_fts (id, title, content, author_name, branch, tags)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const insertAll = this.db.transaction((chats: Chat[]) => {
      for (const chat of chats) {
        insertChat.run(
          chat.id,
          chat.title,
          chat.source,
          chat.author.name,
          chat.author.email,
          chat.created_at,
          chat.git_context.branch,
          chat.git_context.commit_hash,
          chat.git_context.pr_url ?? "",
          chat.messages.length
        );

        for (const tag of chat.tags) {
          insertTag.run(chat.id, tag);
        }

        const fullContent = chat.messages
          .map((m) => `${m.role}: ${m.content}`)
          .join("\n");
        insertFts.run(
          chat.id,
          chat.title,
          fullContent,
          chat.author.name,
          chat.git_context.branch,
          chat.tags.join(" ")
        );
      }
    });

    insertAll(chats);
    return chats.length;
  }

  indexChat(chat: Chat): void {
    const insertChat = this.db.prepare(`
      INSERT OR REPLACE INTO chats (id, title, source, author_name, author_email, created_at, branch, commit_hash, pr_url, message_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const deleteOldTags = this.db.prepare(
      "DELETE FROM chat_tags WHERE chat_id = ?"
    );
    const insertTag = this.db.prepare(
      "INSERT OR IGNORE INTO chat_tags (chat_id, tag) VALUES (?, ?)"
    );
    const deleteFts = this.db.prepare(
      "DELETE FROM chat_fts WHERE id = ?"
    );
    const insertFts = this.db.prepare(`
      INSERT INTO chat_fts (id, title, content, author_name, branch, tags)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const run = this.db.transaction(() => {
      insertChat.run(
        chat.id,
        chat.title,
        chat.source,
        chat.author.name,
        chat.author.email,
        chat.created_at,
        chat.git_context.branch,
        chat.git_context.commit_hash,
        chat.git_context.pr_url ?? "",
        chat.messages.length
      );

      deleteOldTags.run(chat.id);
      for (const tag of chat.tags) {
        insertTag.run(chat.id, tag);
      }

      deleteFts.run(chat.id);
      const fullContent = chat.messages
        .map((m) => `${m.role}: ${m.content}`)
        .join("\n");
      insertFts.run(
        chat.id,
        chat.title,
        fullContent,
        chat.author.name,
        chat.git_context.branch,
        chat.tags.join(" ")
      );
    });

    run();
  }

  list(filter?: ChatFilter): ChatSummary[] {
    let query = `
      SELECT c.id, c.title, c.source, c.author_name, c.author_email,
             c.created_at, c.branch, c.message_count, c.pr_url
      FROM chats c
    `;
    const conditions: string[] = [];
    const params: string[] = [];

    if (filter?.branch) {
      conditions.push("c.branch = ?");
      params.push(filter.branch);
    }
    if (filter?.author) {
      conditions.push("(c.author_name LIKE ? OR c.author_email LIKE ?)");
      params.push(`%${filter.author}%`, `%${filter.author}%`);
    }
    if (filter?.pr) {
      conditions.push("c.pr_url = ?");
      params.push(filter.pr);
    }
    if (filter?.tag) {
      conditions.push(
        "c.id IN (SELECT chat_id FROM chat_tags WHERE tag = ?)"
      );
      params.push(filter.tag);
    }

    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }
    query += " ORDER BY c.created_at DESC";

    const rows = this.db.prepare(query).all(...params) as Array<{
      id: string;
      title: string;
      source: string;
      author_name: string;
      author_email: string;
      created_at: string;
      branch: string;
      message_count: number;
      pr_url: string;
    }>;

    return rows.map((r) => {
      const tags = (
        this.db
          .prepare("SELECT tag FROM chat_tags WHERE chat_id = ?")
          .all(r.id) as Array<{ tag: string }>
      ).map((t) => t.tag);

      return {
        id: r.id,
        title: r.title,
        source: r.source,
        author: { name: r.author_name, email: r.author_email },
        created_at: r.created_at,
        branch: r.branch,
        tags,
        message_count: r.message_count,
        pr_url: r.pr_url || undefined,
      };
    });
  }

  search(query: string): ChatSummary[] {
    const escaped = query.replace(/"/g, '""');
    const rows = this.db
      .prepare(
        `
        SELECT f.id, c.title, c.source, c.author_name, c.author_email,
               c.created_at, c.branch, c.message_count, c.pr_url
        FROM chat_fts f
        JOIN chats c ON c.id = f.id
        WHERE chat_fts MATCH ?
        ORDER BY rank
      `
      )
      .all(`"${escaped}"`) as Array<{
      id: string;
      title: string;
      source: string;
      author_name: string;
      author_email: string;
      created_at: string;
      branch: string;
      message_count: number;
      pr_url: string;
    }>;

    return rows.map((r) => {
      const tags = (
        this.db
          .prepare("SELECT tag FROM chat_tags WHERE chat_id = ?")
          .all(r.id) as Array<{ tag: string }>
      ).map((t) => t.tag);

      return {
        id: r.id,
        title: r.title,
        source: r.source,
        author: { name: r.author_name, email: r.author_email },
        created_at: r.created_at,
        branch: r.branch,
        tags,
        message_count: r.message_count,
        pr_url: r.pr_url || undefined,
      };
    });
  }

  close(): void {
    this.db.close();
  }
}
