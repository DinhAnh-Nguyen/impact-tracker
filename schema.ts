// schema.ts
import { pgTable, text, timestamp, integer, uuid, boolean } from 'drizzle-orm/pg-core';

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
  githubPrId: integer('github_pr_id').notNull().unique(),
  title: text('title').notNull(),
  repository: text('repository').notNull(),
  additions: integer('additions').default(0),
  deletions: integer('deletions').default(0),
  mergedAt: timestamp('merged_at').defaultNow(),
});