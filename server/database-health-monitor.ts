import { db } from "./db.js";
import { sql } from "drizzle-orm";

interface QueryPerformance {
  query: string;
  avgDuration: number;
  count: number;
  lastExecuted: Date;
}

interface TableSize {
  tableName: string;
  rowCount: number;
  totalSize: string;
  indexSize: string;
}

interface DatabaseHealthMetrics {
  connectionPool: {
    total: number;
    active: number;
    idle: number;
    waiting: number;
  };
  slowQueries: QueryPerformance[];
  tableSizes: TableSize[];
  indexUsage: Array<{
    tableName: string;
    indexName: string;
    scans: number;
    tupleReads: number;
  }>;
  cacheHitRatio: number;
  transactionStats: {
    commits: number;
    rollbacks: number;
    activeTransactions: number;
  };
}

// In-memory tracking of query performance
const queryMetrics = new Map<string, { durations: number[]; lastExecuted: Date }>();
const MAX_QUERY_SAMPLES = 100;

export function trackQuery(queryText: string, durationMs: number) {
  // Normalize query (remove values for grouping)
  const normalizedQuery = queryText
    .replace(/\$\d+/g, '$?')
    .replace(/\b\d+\b/g, '?')
    .replace(/'\w+'/g, "'?'")
    .substring(0, 200); // Limit length

  if (!queryMetrics.has(normalizedQuery)) {
    queryMetrics.set(normalizedQuery, { durations: [], lastExecuted: new Date() });
  }

  const metrics = queryMetrics.get(normalizedQuery)!;
  metrics.durations.push(durationMs);
  metrics.lastExecuted = new Date();

  // Keep only recent samples
  if (metrics.durations.length > MAX_QUERY_SAMPLES) {
    metrics.durations.shift();
  }
}

export async function getDatabaseHealthMetrics(): Promise<DatabaseHealthMetrics> {
  try {
    // Get connection pool stats (Neon doesn't expose pool stats, so we'll use approximations)
    const connectionPool = {
      total: 10, // Neon default
      active: 0, // Would need pgpool instrumentation
      idle: 0,
      waiting: 0
    };

    // Get slow queries from our in-memory tracking
    const slowQueries: QueryPerformance[] = Array.from(queryMetrics.entries())
      .map(([query, metrics]) => ({
        query,
        avgDuration: metrics.durations.reduce((a, b) => a + b, 0) / metrics.durations.length,
        count: metrics.durations.length,
        lastExecuted: metrics.lastExecuted
      }))
      .filter(q => q.avgDuration > 100) // Slow = >100ms
      .sort((a, b) => b.avgDuration - a.avgDuration)
      .slice(0, 10);

    // Get table sizes
    const tableSizeResults = await db.execute(sql`
      SELECT 
        schemaname || '.' || tablename AS table_name,
        pg_total_relation_size(schemaname || '.' || tablename) AS total_size,
        pg_relation_size(schemaname || '.' || tablename) AS table_size,
        pg_indexes_size(schemaname || '.' || tablename) AS index_size
      FROM pg_tables
      WHERE schemaname = 'public'
      ORDER BY pg_total_relation_size(schemaname || '.' || tablename) DESC
      LIMIT 20;
    `);

    const tableSizes: TableSize[] = tableSizeResults.rows.map((row: any) => ({
      tableName: row.table_name,
      rowCount: 0, // Will fetch separately
      totalSize: formatBytes(parseInt(row.total_size)),
      indexSize: formatBytes(parseInt(row.index_size))
    }));

    // Get row counts for tables
    for (const table of tableSizes) {
      try {
        const countResult = await db.execute(sql.raw(`SELECT COUNT(*) as count FROM ${table.tableName}`));
        table.rowCount = parseInt(countResult.rows[0].count);
      } catch (error) {
        console.error(`Error counting rows for ${table.tableName}:`, error);
      }
    }

    // Get index usage stats
    const indexUsageResults = await db.execute(sql`
      SELECT
        schemaname || '.' || tablename AS table_name,
        indexname AS index_name,
        idx_scan AS scans,
        idx_tup_read AS tuple_reads
      FROM pg_stat_user_indexes
      WHERE schemaname = 'public'
      ORDER BY idx_scan DESC
      LIMIT 20;
    `);

    const indexUsage = indexUsageResults.rows.map((row: any) => ({
      tableName: row.table_name,
      indexName: row.index_name,
      scans: parseInt(row.scans) || 0,
      tupleReads: parseInt(row.tuple_reads) || 0
    }));

    // Get cache hit ratio
    const cacheHitResult = await db.execute(sql`
      SELECT 
        CASE WHEN blks_hit + blks_read = 0 THEN 0
             ELSE ROUND(blks_hit::numeric / (blks_hit + blks_read)::numeric, 4)
        END AS cache_hit_ratio
      FROM pg_stat_database
      WHERE datname = current_database();
    `);

    const cacheHitRatio = parseFloat(cacheHitResult.rows[0]?.cache_hit_ratio || '0');

    // Get transaction stats
    const txStatsResult = await db.execute(sql`
      SELECT
        xact_commit AS commits,
        xact_rollback AS rollbacks
      FROM pg_stat_database
      WHERE datname = current_database();
    `);

    const transactionStats = {
      commits: parseInt(txStatsResult.rows[0]?.commits || '0'),
      rollbacks: parseInt(txStatsResult.rows[0]?.rollbacks || '0'),
      activeTransactions: 0 // Would need pg_stat_activity
    };

    return {
      connectionPool,
      slowQueries,
      tableSizes,
      indexUsage,
      cacheHitRatio,
      transactionStats
    };
  } catch (error) {
    console.error('[DB HEALTH] Error fetching metrics:', error);
    return {
      connectionPool: { total: 0, active: 0, idle: 0, waiting: 0 },
      slowQueries: [],
      tableSizes: [],
      indexUsage: [],
      cacheHitRatio: 0,
      transactionStats: { commits: 0, rollbacks: 0, activeTransactions: 0 }
    };
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}
