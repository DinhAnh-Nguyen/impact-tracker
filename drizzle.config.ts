import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

// Used by `npx drizzle-kit push` to create the tables in schema.ts
export default defineConfig({
  schema: './schema.ts',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL as string },
});
