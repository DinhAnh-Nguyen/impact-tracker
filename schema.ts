// schema.ts
import { pgTable, text, timestamp, integer, bigint, uuid } from 'drizzle-orm/pg-core';

export const completedTasks = pgTable('completed_tasks', {
  id: uuid('id').defaultRandom().primaryKey(),
  linearIssueId: text('linear_issue_id').notNull().unique(),
  title: text('title').notNull(),
  storyPoints: integer('story_points').default(0),
  completedAt: timestamp('completed_at').defaultNow(),
  source: text('source').default('linear'),
});

export const mergedPrs = pgTable('merged_prs', {
  id: uuid('id').defaultRandom().primaryKey(),
  // GitHub PR ids are past 2^31, so a 32-bit integer overflows
  githubPrId: bigint('github_pr_id', { mode: 'number' }).notNull().unique(),
  title: text('title').notNull(),
  repository: text('repository').notNull(),
  additions: integer('additions').default(0),
  deletions: integer('deletions').default(0),
  mergedAt: timestamp('merged_at').defaultNow(),
});