// index.ts
import express from 'express';
import crypto from 'crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import 'dotenv/config';
import { completedTasks } from './schema';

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
    payload.data.state.name === 'Done'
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

app.listen(port, () => {
  console.log(`Tracking engine listening on port ${port}`);
});