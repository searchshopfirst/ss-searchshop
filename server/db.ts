import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;
neonConfig.useSecureWebSocket = true;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Configure pool with connection limits and timeouts
export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  max: 20, // Increase to 20 connections for better concurrency
  idleTimeoutMillis: 20000, // Close idle connections after 20 seconds (faster cleanup)
  connectionTimeoutMillis: 5000, // Reduce to 5 seconds for faster failure
  allowExitOnIdle: false, // Keep pool alive
});

// Set statement timeout to prevent hanging queries
pool.on('connect', (client: any) => {
  client.query('SET statement_timeout = 8000'); // 8 second query timeout (increased for complex queries)
});

// Monitor pool health with error handling
pool.on('error', (err: any) => {
  // Log database errors but don't crash the application
  // Errors will be handled at the query level
});

export const db = drizzle({ client: pool, schema });

// Raw SQL query function for marketing module
export async function query(sql: string, params?: any[]) {
  return pool.query(sql, params);
}
