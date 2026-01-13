import { Pool } from '@neondatabase/serverless';

const SLOW_QUERY_THRESHOLD = 500;
const slowQueryLog: Array<{
  query: string;
  duration: number;
  timestamp: Date;
  params?: any[];
}> = [];

const MAX_LOG_SIZE = 100;

export function logSlowQuery(query: string, duration: number, params?: any[]): void {
  if (duration >= SLOW_QUERY_THRESHOLD) {
    const truncatedQuery = query.length > 500 ? query.substring(0, 500) + '...' : query;
    const entry = {
      query: truncatedQuery,
      duration: Math.round(duration),
      timestamp: new Date(),
      params: params?.slice(0, 5)
    };
    
    slowQueryLog.push(entry);
    
    if (slowQueryLog.length > MAX_LOG_SIZE) {
      slowQueryLog.shift();
    }
    
    console.warn(`[Slow Query] ${Math.round(duration)}ms: ${truncatedQuery.substring(0, 100)}...`);
  }
}

export function getSlowQueryLog(): typeof slowQueryLog {
  return [...slowQueryLog].reverse();
}

export function clearSlowQueryLog(): void {
  slowQueryLog.length = 0;
}

export function getSlowQueryStats(): {
  count: number;
  averageDuration: number;
  maxDuration: number;
  queriesAbove1s: number;
  queriesAbove2s: number;
} {
  if (slowQueryLog.length === 0) {
    return {
      count: 0,
      averageDuration: 0,
      maxDuration: 0,
      queriesAbove1s: 0,
      queriesAbove2s: 0
    };
  }
  
  const durations = slowQueryLog.map(q => q.duration);
  return {
    count: slowQueryLog.length,
    averageDuration: Math.round(durations.reduce((a, b) => a + b, 0) / durations.length),
    maxDuration: Math.max(...durations),
    queriesAbove1s: durations.filter(d => d >= 1000).length,
    queriesAbove2s: durations.filter(d => d >= 2000).length
  };
}

export async function timedQuery<T>(
  pool: Pool, 
  sql: string, 
  params?: any[]
): Promise<{ result: T; duration: number }> {
  const start = performance.now();
  const result = await pool.query(sql, params);
  const duration = performance.now() - start;
  
  logSlowQuery(sql, duration, params);
  
  return { result: result as T, duration };
}
