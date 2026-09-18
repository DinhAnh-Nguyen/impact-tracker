// index.ts
import express from 'express';
import crypto from 'crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import 'dotenv/config';
import { completedTasks, mergedPrs } from './schema';

const app = express();
const port = process.env.PORT || 3000;

// Initialize Supabase connection via Drizzle
const client = postgres(process.env.DATABASE_URL as string);
const db = drizzle(client);

// Linear sends raw JSON, which we need to verify the signature
app.use(express.raw({ type: 'application/json' }));

app.post('/webhook/linear', async (req, res) => {
  const signature = req.headers['linear-signature'];
  const webhookSecret = process.env.LINEAR_WEBHOOK_SECRET as string;

  // Verify the webhook is authentically from Linear
  const hash = crypto
    .createHmac('sha256', webhookSecret)
    .update(req.body)
    .digest('hex');

  if (hash !== signature) {
    return res.status(401).send('Invalid signature');
  }

  const payload = JSON.parse(req.body.toString());

  // We only care about issue updates where the status changes to 'Done'
  if (
    payload.action === 'update' && 
    payload.type === 'Issue' && 
    (payload.data.state.name === 'Done' || payload.data.state.name === 'Merged To Main')
  ) {
    try {
      await db.insert(completedTasks).values({
        linearIssueId: payload.data.id,
        title: payload.data.title,
        storyPoints: payload.data.estimate || 0,
        completedAt: new Date(payload.data.updatedAt),
      });

      console.log(`Successfully logged task: ${payload.data.title}`);
    } catch (error) {
      console.error('Error inserting into database:', error);
      return res.status(500).send('Internal Server Error');
    }
  }

  res.status(200).send('Webhook received');
});

app.post('/webhook/github', async (req, res) => {
  const signature = req.headers['x-hub-signature-256'] as string;
  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET as string;

  if (!signature || !webhookSecret) {
    return res.status(400).send('Missing signature or secret');
  }

  // GitHub prefixes the hash with 'sha256='
  const hmac = crypto.createHmac('sha256', webhookSecret);
  const digest = 'sha256=' + hmac.update(req.body).digest('hex');

  if (signature !== digest) {
    return res.status(401).send('Invalid signature');
  }

  const payload = JSON.parse(req.body.toString());

  // We only care about Pull Requests that are closed AND merged
  if (payload.action === 'closed' && payload.pull_request?.merged) {
    try {
      await db.insert(mergedPrs).values({
        githubPrId: payload.pull_request.id,
        title: payload.pull_request.title,
        repository: payload.repository.name,
        additions: payload.pull_request.additions,
        deletions: payload.pull_request.deletions,
        mergedAt: new Date(payload.pull_request.merged_at),
      });
      console.log(`Successfully logged PR: ${payload.pull_request.title}`);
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