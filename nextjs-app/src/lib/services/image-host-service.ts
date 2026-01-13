import { db } from "@/lib/db";
import { allowedImageHosts } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

const hostnameCache = new Map<string, boolean>();
let cacheLastRefreshed = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export async function refreshHostCache(): Promise<void> {
  try {
    const hosts = await db
      .select({ hostname: allowedImageHosts.hostname })
      .from(allowedImageHosts)
      .where(eq(allowedImageHosts.isActive, true));
    
    hostnameCache.clear();
    for (const host of hosts) {
      hostnameCache.set(host.hostname.toLowerCase(), true);
    }
    cacheLastRefreshed = Date.now();
  } catch (error) {
    console.error('[image-host-service] Failed to refresh host cache:', error);
  }
}

export async function isHostAllowedFromDb(hostname: string): Promise<boolean> {
  if (Date.now() - cacheLastRefreshed > CACHE_TTL_MS) {
    await refreshHostCache();
  }
  
  const lowerHostname = hostname.toLowerCase();
  
  if (hostnameCache.has(lowerHostname)) {
    return true;
  }
  
  for (const [allowed] of hostnameCache) {
    if (allowed.startsWith('*.')) {
      const domain = allowed.slice(2);
      if (lowerHostname === domain || lowerHostname.endsWith('.' + domain)) {
        return true;
      }
    }
  }
  
  return false;
}

export function extractHostname(urlString: string): string | null {
  try {
    const url = new URL(urlString);
    if (url.protocol !== 'https:') return null;
    return url.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export async function discoverAndAddHost(
  imageUrl: string,
  options: {
    feedConfigId?: string;
    dealerId?: string;
    source?: string;
  } = {}
): Promise<{ added: boolean; hostname: string | null }> {
  const hostname = extractHostname(imageUrl);
  if (!hostname) {
    return { added: false, hostname: null };
  }
  
  if (hostname.includes('ik.imagekit.io')) {
    return { added: false, hostname };
  }
  
  if (hostname.includes('placeholder') || hostname.includes('via.placeholder')) {
    return { added: false, hostname };
  }
  
  try {
    await db
      .insert(allowedImageHosts)
      .values({
        hostname,
        source: options.source || 'feed_import',
        feedConfigId: options.feedConfigId || null,
        dealerId: options.dealerId || null,
        imageCount: 1,
        notes: `Auto-discovered during feed import`,
      })
      .onConflictDoUpdate({
        target: allowedImageHosts.hostname,
        set: {
          imageCount: sql`${allowedImageHosts.imageCount} + 1`,
          updatedAt: sql`NOW()`,
        },
      });
    
    hostnameCache.set(hostname, true);
    return { added: true, hostname };
  } catch (error) {
    console.error('[image-host-service] Failed to add host:', hostname, error);
    return { added: false, hostname };
  }
}

export async function discoverHostsFromImages(
  imageUrls: string[],
  options: {
    feedConfigId?: string;
    dealerId?: string;
  } = {}
): Promise<{ discovered: Set<string>; failed: number }> {
  const discovered = new Set<string>();
  let failed = 0;
  
  const hostnameCounts = new Map<string, number>();
  
  for (const url of imageUrls) {
    const hostname = extractHostname(url);
    if (hostname && !hostname.includes('ik.imagekit.io') && !hostname.includes('placeholder')) {
      hostnameCounts.set(hostname, (hostnameCounts.get(hostname) || 0) + 1);
    }
  }
  
  for (const [hostname, count] of hostnameCounts) {
    try {
      await db
        .insert(allowedImageHosts)
        .values({
          hostname,
          source: 'feed_import',
          feedConfigId: options.feedConfigId || null,
          dealerId: options.dealerId || null,
          imageCount: count,
          notes: `Auto-discovered during feed import (${count} images)`,
        })
        .onConflictDoUpdate({
          target: allowedImageHosts.hostname,
          set: {
            imageCount: sql`${allowedImageHosts.imageCount} + ${count}`,
            updatedAt: sql`NOW()`,
          },
        });
      
      hostnameCache.set(hostname, true);
      discovered.add(hostname);
    } catch (error) {
      console.error('[image-host-service] Failed to add host:', hostname, error);
      failed++;
    }
  }
  
  return { discovered, failed };
}

export async function getAllowedHosts(): Promise<Array<{
  id: string;
  hostname: string;
  source: string;
  imageCount: number;
  isActive: boolean;
  createdAt: Date;
}>> {
  return db
    .select({
      id: allowedImageHosts.id,
      hostname: allowedImageHosts.hostname,
      source: allowedImageHosts.source,
      imageCount: allowedImageHosts.imageCount,
      isActive: allowedImageHosts.isActive,
      createdAt: allowedImageHosts.createdAt,
    })
    .from(allowedImageHosts)
    .orderBy(sql`${allowedImageHosts.imageCount} DESC`);
}

export async function toggleHostActive(id: string, isActive: boolean): Promise<void> {
  await db
    .update(allowedImageHosts)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(allowedImageHosts.id, id));
  
  await refreshHostCache();
}

export async function addHost(params: {
  hostname: string;
  source?: string;
  notes?: string;
  isActive?: boolean;
  dealerId?: string;
  feedConfigId?: string;
}): Promise<void> {
  await db
    .insert(allowedImageHosts)
    .values({
      hostname: params.hostname,
      source: params.source || 'manual',
      notes: params.notes,
      isActive: params.isActive ?? true,
      dealerId: params.dealerId,
      feedConfigId: params.feedConfigId,
    })
    .onConflictDoNothing();
  
  await refreshHostCache();
}

export async function updateHost(
  id: string,
  updates: Partial<{
    isActive: boolean;
    notes: string;
  }>
): Promise<void> {
  await db
    .update(allowedImageHosts)
    .set({ ...updates, updatedAt: new Date() })
    .where(eq(allowedImageHosts.id, id));
  
  await refreshHostCache();
}

export async function deleteHost(id: string): Promise<void> {
  await db
    .delete(allowedImageHosts)
    .where(eq(allowedImageHosts.id, id));
  
  await refreshHostCache();
}

export async function discoverHostsFromImportedVehicles(
  options: {
    limit?: number;
    feedConfigId?: string;
    dealerId?: string;
  } = {}
): Promise<{ discovered: Set<string>; total: number }> {
  const { limit = 1000 } = options;
  const discovered = new Set<string>();
  
  try {
    const { vehicles } = await import("@/lib/db/schema");
    
    const recentVehicles = await db
      .select({ imageUrls: vehicles.imageUrls })
      .from(vehicles)
      .where(sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) > 0`)
      .orderBy(sql`${vehicles.updatedAt} DESC`)
      .limit(limit);
    
    const hostnameCounts = new Map<string, number>();
    
    for (const vehicle of recentVehicles) {
      if (!vehicle.imageUrls) continue;
      
      for (const url of vehicle.imageUrls) {
        const hostname = extractHostname(url);
        if (hostname && !hostname.includes('ik.imagekit.io') && !hostname.includes('placeholder')) {
          hostnameCounts.set(hostname, (hostnameCounts.get(hostname) || 0) + 1);
        }
      }
    }
    
    for (const [hostname, count] of hostnameCounts) {
      try {
        await db
          .insert(allowedImageHosts)
          .values({
            hostname,
            source: 'feed_import',
            feedConfigId: options.feedConfigId || null,
            dealerId: options.dealerId || null,
            imageCount: count,
            notes: `Auto-discovered from imported vehicles (${count} images)`,
          })
          .onConflictDoUpdate({
            target: allowedImageHosts.hostname,
            set: {
              imageCount: sql`${allowedImageHosts.imageCount} + ${count}`,
              updatedAt: sql`NOW()`,
            },
          });
        
        hostnameCache.set(hostname, true);
        discovered.add(hostname);
      } catch (error) {
        // Hostname already exists or other error - skip silently
      }
    }
    
    console.log(`[image-host-service] Discovered ${discovered.size} new image hosts from ${recentVehicles.length} vehicles`);
    return { discovered, total: recentVehicles.length };
  } catch (error) {
    console.error('[image-host-service] Failed to discover hosts from vehicles:', error);
    return { discovered, total: 0 };
  }
}
