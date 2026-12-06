# Impact Tracker

A small webhook service that turns Linear tickets and merged GitHub pull requests into a Postgres record of what a team shipped, so "what did we deliver this week?" is a query instead of a report written from memory.

Case study: [daniel-nguyen.dev/projects/impact-tracker](https://daniel-nguyen.dev/projects/impact-tracker/)

## How it works

```text
Linear  ──POST /webhook/linear──┐
                                ├──▶  verify HMAC signature  ──▶  Postgres (Drizzle)
GitHub  ──POST /webhook/github──┘
```

| Endpoint | Records | When |
| --- | --- | --- |
| `POST /webhook/linear` | issue id, title, story points, completed time → `completed_tasks` | an issue moves to **Done** or **Merged To Main** |
| `POST /webhook/github` | PR id, title, repository, additions, deletions, merged time → `merged_prs` | a pull request is closed **and** merged |

- **Authentic requests only.** Each endpoint checks the provider's HMAC-SHA256 signature over the raw body, compared in constant time. Anything unsigned or mis-signed gets `401`.
- **Safe to redeliver.** The Linear issue id and GitHub PR id are unique keys, and inserts use `ON CONFLICT DO NOTHING`, so a retried webhook never creates a duplicate row.

## Stack

TypeScript, Express 5, Drizzle ORM, PostgreSQL (works with Supabase), run with `tsx`.

## Run it locally

Requirements: Node.js 20+ and a Postgres database.

```bash
npm install
cp .env.example .env      # then fill in the values
npx drizzle-kit push      # create the two tables from schema.ts
npm start                 # listens on PORT (default 3000)
```

Then point the webhooks at your server (for local testing, expose it with a tunnel such as `ngrok http 3000`):

- **Linear:** Settings → API → Webhooks. URL `https://<host>/webhook/linear`, resource type *Issues*. Copy the signing secret into `LINEAR_WEBHOOK_SECRET`.
- **GitHub:** repository Settings → Webhooks. URL `https://<host>/webhook/github`, content type `application/json`, event *Pull requests*, and a secret of your choice in `GITHUB_WEBHOOK_SECRET`.

## Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `LINEAR_WEBHOOK_SECRET` | Linear webhook signing secret |
| `GITHUB_WEBHOOK_SECRET` | GitHub webhook secret |
| `PORT` | Port to listen on (default `3000`) |

## Scripts

| Command | Does |
| --- | --- |
| `npm start` | Run the server |
| `npm run typecheck` | Type-check with `tsc --noEmit` |

## License

[ISC](LICENSE)
