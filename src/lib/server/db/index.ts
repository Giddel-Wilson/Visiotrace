import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import { env } from '$env/dynamic/private';
import * as schema from './schema';

if (!env.DATABASE_URL) {
	throw new Error(
		'DATABASE_URL is not set. Copy .env.example to .env and add your Neon connection string.'
	);
}

// neon-http driver: stateless, works perfectly in Vercel's serverless/edge
// functions where each invocation is short-lived — no connection pooling
// to manage, every query is a single HTTPS request to Neon's data API.
const sql = neon(env.DATABASE_URL);

export const db = drizzle(sql, { schema });
