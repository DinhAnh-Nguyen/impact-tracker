// index.ts
import express from 'express';
import crypto from 'crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import 'dotenv/config';
import { completedTasks, mergedPrs } from './schema';

const app = express();
const port = process.env.PORT || 3000;

// Postgres (e.g. Supabase) connection via Drizzle
const client = postgres(process.env.DATABASE_URL as string);
const db = drizzle(client);

// Keep the raw body: both providers sign the exact bytes they send
app.use(express.raw({ type: 'application/json' }));

// True when `received` is the HMAC-SHA256 of `body` under `secret`.
// Compares in constant time so the check does not leak how much of a guess matched.
function hasValidSignature(body: Buffer, received: unknown, secret: string | undefined, prefix = ''): boolean {
  if (typeof received !== 'string' || !secret) return false;
  const expected = Buffer.from(prefix + crypto.createHmac('sha256', secret).update(body).digest('hex'));
  const actual = Buffer.from(received);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

app.post('/webhook/linear', async (req, res) => {
  if (!hasValidSignature(req.body, req.headers['linear-signature'], process.env.LINEAR_WEBHOOK_SECRET)) {
    return res.status(401).send('Invalid signature');
  }

  const payload = JSON.parse(req.body.toString());
  const state = payload.data?.state?.name;

  // We only care about issue updates where the status changes to 'Done'
  if (payload.action === 'update' && payload.type === 'Issue' && (state === 'Done' || state === 'Merged To Main')) {
    try {
      // A repeated delivery hits the unique key and is skipped, not an error
      await db
        .insert(completedTasks)
        .values({
          linearIssueId: payload.data.id,
          title: payload.data.title,
          storyPoints: payload.data.estimate || 0,
          completedAt: new Date(payload.data.updatedAt),
        })
        .onConflictDoNothing();

      console.log(`Logged task: ${payload.data.title}`);
    } catch (error) {
      console.error('Error inserting into database:', error);
      return res.status(500).send('Internal Server Error');
    }
  }

  res.status(200).send('Webhook received');
});

app.post('/webhook/github', async (req, res) => {
  // GitHub prefixes the hash with 'sha256='
  if (!hasValidSignature(req.body, req.headers['x-hub-signature-256'], process.env.GITHUB_WEBHOOK_SECRET, 'sha256=')) {
    return res.status(401).send('Invalid signature');
  }

  const payload = JSON.parse(req.body.toString());

  // We only care about Pull Requests that are closed AND merged
  if (payload.action === 'closed' && payload.pull_request?.merged) {
    try {
      await db
        .insert(mergedPrs)
        .values({
          githubPrId: payload.pull_request.id,
          title: payload.pull_request.title,
          repository: payload.repository.name,
          additions: payload.pull_request.additions,
          deletions: payload.pull_request.deletions,
          mergedAt: new Date(payload.pull_request.merged_at),
        })
        .onConflictDoNothing();

      console.log(`Logged PR: ${payload.pull_request.title}`);
    } catch (error) {
      console.error('Error inserting PR into database:', error);
      return res.status(500).send('Internal Server Error');
    }
  }

  res.status(200).send('GitHub Webhook received');
});

app.listen(port, () => {
  console.log(`Tracking engine listening on port ${port}`);
});
