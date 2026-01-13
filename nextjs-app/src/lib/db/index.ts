import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from 'ws';
import * as schema from './schema';

neonConfig.webSocketConstructor = ws;
neonConfig.useSecureWebSocket = true;
neonConfig.pipelineConnect = 'password';

if (!process.env.DATABASE_URL) {
  throw new Error(
    'DATABASE_URL must be set. Did you forget to provision a database?'
  );
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  allowExitOnIdle: true,
});

pool.on('connect', (client: any) => {
  client.query('SET statement_timeout = 30000');
});

pool.on('error', (err: Error) => {
  console.error('[DB Pool Error]', err.message);
});

export const db = drizzle({ client: pool, schema });

export async function query(sql: string, params?: any[]) {
  return pool.query(sql, params);
}

export { schema };
