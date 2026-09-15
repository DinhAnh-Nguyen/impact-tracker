// schema.ts
import { pgTable, text, timestamp, integer, uuid } from 'drizzle-orm/pg-core';

export const completedTasks = pgTable('completed_tasks', {
  id: uuid('id').defaultRandom().primaryKey(),
  linearIssueId: text('linear_issue_id').notNull().unique(),
  title: text('title').notNull(),
  storyPoints: integer('story_points').default(0),
  completedAt: timestamp('completed_at').defaultNow(),
  source: text('source').default('linear'),
});