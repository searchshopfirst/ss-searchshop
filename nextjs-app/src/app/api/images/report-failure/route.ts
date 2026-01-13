import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { imageValidationEvents, vehicleImageHealth } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { z } from 'zod';

const reportFailureSchema = z.object({
  vehicleId: z.string().optional(),
  imageUrl: z.string().url(),
  errorType: z.string(),
  errorMessage: z.string().optional(),
  httpStatus: z.number().optional(),
  responseTimeMs: z.number().optional(),
});

const reportSuccessSchema = z.object({
  vehicleId: z.string().optional(),
  imageUrl: z.string().url(),
  responseTimeMs: z.number().optional(),
});

const batchReportSchema = z.object({
  failures: z.array(reportFailureSchema).optional(),
  successes: z.array(reportSuccessSchema).optional(),
});

function extractHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return 'unknown';
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = batchReportSchema.safeParse(body);
    
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { failures = [], successes = [] } = parsed.data;
    const vehicleUpdates = new Map<string, { successes: number; failures: number }>();

    if (failures.length > 0) {
      const failureRecords = failures.map(f => ({
        vehicleId: f.vehicleId || null,
        imageUrl: f.imageUrl,
        hostname: extractHostname(f.imageUrl),
        success: false,
        httpStatus: f.httpStatus || null,
        errorType: f.errorType,
        errorMessage: f.errorMessage || null,
        source: 'client' as const,
        responseTimeMs: f.responseTimeMs || null,
      }));

      await db.insert(imageValidationEvents).values(failureRecords);

      for (const f of failures) {
        if (f.vehicleId) {
          const current = vehicleUpdates.get(f.vehicleId) || { successes: 0, failures: 0 };
          current.failures++;
          vehicleUpdates.set(f.vehicleId, current);
        }
      }
    }

    if (successes.length > 0) {
      const successRecords = successes.map(s => ({
        vehicleId: s.vehicleId || null,
        imageUrl: s.imageUrl,
        hostname: extractHostname(s.imageUrl),
        success: true,
        httpStatus: 200,
        errorType: null,
        errorMessage: null,
        source: 'client' as const,
        responseTimeMs: s.responseTimeMs || null,
      }));

      await db.insert(imageValidationEvents).values(successRecords);

      for (const s of successes) {
        if (s.vehicleId) {
          const current = vehicleUpdates.get(s.vehicleId) || { successes: 0, failures: 0 };
          current.successes++;
          vehicleUpdates.set(s.vehicleId, current);
        }
      }
    }

    const ONE_HOUR_MS = 60 * 60 * 1000;
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - ONE_HOUR_MS);

    for (const [vehicleId] of vehicleUpdates) {
      const recentEvents = await db
        .select()
        .from(imageValidationEvents)
        .where(
          and(
            eq(imageValidationEvents.vehicleId, vehicleId),
            sql`${imageValidationEvents.createdAt} > ${oneHourAgo}`
          )
        )
        .orderBy(sql`${imageValidationEvents.createdAt} DESC`)
        .limit(20);

      const distinctSuccesses = new Set<string>();
      const distinctFailures = new Set<string>();
      let consecutiveFailures = 0;
      let sawSuccess = false;

      for (const event of recentEvents) {
        if (event.success) {
          distinctSuccesses.add(event.imageUrl);
          sawSuccess = true;
        } else {
          distinctFailures.add(event.imageUrl);
          if (!sawSuccess) {
            consecutiveFailures++;
          }
        }
      }

      const recentSuccessCount = distinctSuccesses.size;
      const recentFailureCount = distinctFailures.size;
      const hasRecentSuccess = recentSuccessCount > 0;

      let status: 'healthy' | 'degraded' | 'unhealthy' | 'unknown' = 'unknown';
      if (recentSuccessCount >= 2) {
        status = 'healthy';
      } else if (recentSuccessCount === 1) {
        status = 'degraded';
      } else if (consecutiveFailures >= 5 && !hasRecentSuccess) {
        status = 'unhealthy';
      } else if (recentFailureCount > 0) {
        status = 'degraded';
      }

      const existing = await db
        .select()
        .from(vehicleImageHealth)
        .where(eq(vehicleImageHealth.vehicleId, vehicleId))
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(vehicleImageHealth)
          .set({
            validImageCount: recentSuccessCount,
            failedImageCount: recentFailureCount,
            totalImageCount: recentSuccessCount + recentFailureCount,
            consecutiveFailures,
            status,
            lastCheckedAt: now,
            lastSuccessAt: hasRecentSuccess ? now : existing[0].lastSuccessAt,
            updatedAt: now,
          })
          .where(eq(vehicleImageHealth.vehicleId, vehicleId));
      } else {
        await db.insert(vehicleImageHealth).values({
          vehicleId,
          status,
          validImageCount: recentSuccessCount,
          totalImageCount: recentSuccessCount + recentFailureCount,
          failedImageCount: recentFailureCount,
          consecutiveFailures,
          lastCheckedAt: now,
          lastSuccessAt: hasRecentSuccess ? now : null,
        });
      }
    }

    return NextResponse.json({ 
      success: true, 
      processed: { failures: failures.length, successes: successes.length } 
    });
  } catch (error) {
    console.error('Error reporting image status:', error);
    return NextResponse.json({ error: 'Failed to report image status' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const vehicleId = searchParams.get('vehicleId');

  if (!vehicleId) {
    return NextResponse.json({ error: 'vehicleId is required' }, { status: 400 });
  }

  try {
    const health = await db
      .select()
      .from(vehicleImageHealth)
      .where(eq(vehicleImageHealth.vehicleId, vehicleId))
      .limit(1);

    if (health.length === 0) {
      return NextResponse.json({ status: 'unknown', validImageCount: 0 });
    }

    return NextResponse.json(health[0]);
  } catch (error) {
    console.error('Error fetching image health:', error);
    return NextResponse.json({ error: 'Failed to fetch image health' }, { status: 500 });
  }
}
