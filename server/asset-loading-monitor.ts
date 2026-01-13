interface Asset404Event {
  path: string;
  type: 'image' | 'css' | 'js' | 'vite-chunk' | 'component' | 'other';
  referrer?: string;
  timestamp: Date;
}

interface AssetLoadingMetrics {
  total404Count: number;
  by404Type: Record<string, number>;
  topMissingAssets: Array<{
    path: string;
    type: string;
    count: number;
    firstSeen: Date;
    lastSeen: Date;
  }>;
  viteChunkErrors: number;
  imageErrors: number;
  cssErrors: number;
  componentErrors: number;
  recentErrors: Array<{
    path: string;
    type: string;
    timestamp: Date;
  }>;
}

// In-memory tracking
const asset404Events: Asset404Event[] = [];
const MAX_ASSET_EVENTS = 1000;

export function trackAsset404(path: string, referrer?: string) {
  // Determine asset type
  let type: Asset404Event['type'] = 'other';
  
  if (path.includes('/attached_assets/') || path.includes('/images/') || /\.(png|jpg|jpeg|gif|webp|svg)/.test(path)) {
    type = 'image';
  } else if (path.includes('.css')) {
    type = 'css';
  } else if (path.includes('chunk-') || path.includes('/deps/')) {
    type = 'vite-chunk';
  } else if (path.includes('/src/') && /\.(tsx|ts|jsx|js)/.test(path)) {
    type = 'component';
  } else if (/\.(js|mjs)/.test(path)) {
    type = 'js';
  }

  const event: Asset404Event = {
    path,
    type,
    referrer,
    timestamp: new Date()
  };

  asset404Events.push(event);

  // Keep only recent events
  if (asset404Events.length > MAX_ASSET_EVENTS) {
    asset404Events.shift();
  }

  // Log for debugging (only in development)
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[404 Error] ${path}${referrer ? ` (referrer: ${referrer})` : ''}`);
  }
}

export function getAssetLoadingMetrics(timeRange: 'hour' | 'day' | 'week' = 'day'): AssetLoadingMetrics {
  const now = new Date();
  const cutoffs = {
    hour: new Date(now.getTime() - 60 * 60 * 1000),
    day: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    week: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  };

  const recentEvents = asset404Events.filter(e => e.timestamp >= cutoffs[timeRange]);

  // Count by type
  const by404Type: Record<string, number> = {
    image: 0,
    css: 0,
    js: 0,
    'vite-chunk': 0,
    component: 0,
    other: 0
  };

  for (const event of recentEvents) {
    by404Type[event.type]++;
  }

  // Group by path to find most common missing assets
  const pathGroups = new Map<string, { events: Asset404Event[]; firstSeen: Date; lastSeen: Date }>();

  for (const event of recentEvents) {
    if (!pathGroups.has(event.path)) {
      pathGroups.set(event.path, { events: [], firstSeen: event.timestamp, lastSeen: event.timestamp });
    }
    const group = pathGroups.get(event.path)!;
    group.events.push(event);
    if (event.timestamp < group.firstSeen) group.firstSeen = event.timestamp;
    if (event.timestamp > group.lastSeen) group.lastSeen = event.timestamp;
  }

  const topMissingAssets = Array.from(pathGroups.entries())
    .map(([path, group]) => ({
      path: path.length > 100 ? path.substring(0, 97) + '...' : path,
      type: group.events[0].type,
      count: group.events.length,
      firstSeen: group.firstSeen,
      lastSeen: group.lastSeen
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  // Recent errors (last 50)
  const recentErrors = recentEvents
    .slice(-50)
    .reverse()
    .map(e => ({
      path: e.path.length > 100 ? e.path.substring(0, 97) + '...' : e.path,
      type: e.type,
      timestamp: e.timestamp
    }));

  return {
    total404Count: recentEvents.length,
    by404Type,
    topMissingAssets,
    viteChunkErrors: by404Type['vite-chunk'],
    imageErrors: by404Type.image,
    cssErrors: by404Type.css,
    componentErrors: by404Type.component,
    recentErrors
  };
}

export function clearAsset404History() {
  asset404Events.length = 0;
  console.log('[Asset Loading Monitor] History cleared');
}
