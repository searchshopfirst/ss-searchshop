// Real-time vehicle viewer tracking (in-memory for performance)
// This runs server-side and tracks active viewers per vehicle

interface ViewerSession {
  sessionId: string;
  joinedAt: Date;
  lastHeartbeat: Date;
  userAgent?: string;
  city?: string;
  state?: string;
}

interface VehicleViewers {
  vehicleId: string;
  viewers: Map<string, ViewerSession>;
}

// In-memory store for active viewers
const vehicleViewers = new Map<string, VehicleViewers>();

// Cleanup interval - remove stale sessions
const HEARTBEAT_TIMEOUT = 60000; // 60 seconds
const CLEANUP_INTERVAL = 30000; // 30 seconds

let cleanupTimer: NodeJS.Timeout | null = null;

function startCleanup() {
  if (cleanupTimer) return;
  
  cleanupTimer = setInterval(() => {
    const now = Date.now();
    
    for (const [vehicleId, data] of vehicleViewers.entries()) {
      for (const [sessionId, viewer] of data.viewers.entries()) {
        if (now - viewer.lastHeartbeat.getTime() > HEARTBEAT_TIMEOUT) {
          data.viewers.delete(sessionId);
        }
      }
      
      if (data.viewers.size === 0) {
        vehicleViewers.delete(vehicleId);
      }
    }
  }, CLEANUP_INTERVAL);
}

export function registerViewer(
  vehicleId: string,
  sessionId: string,
  metadata?: { userAgent?: string; city?: string; state?: string }
): number {
  startCleanup();
  
  let vehicleData = vehicleViewers.get(vehicleId);
  
  if (!vehicleData) {
    vehicleData = { vehicleId, viewers: new Map() };
    vehicleViewers.set(vehicleId, vehicleData);
  }
  
  vehicleData.viewers.set(sessionId, {
    sessionId,
    joinedAt: new Date(),
    lastHeartbeat: new Date(),
    ...metadata,
  });
  
  return vehicleData.viewers.size;
}

export function unregisterViewer(vehicleId: string, sessionId: string): number {
  const vehicleData = vehicleViewers.get(vehicleId);
  
  if (!vehicleData) return 0;
  
  vehicleData.viewers.delete(sessionId);
  
  if (vehicleData.viewers.size === 0) {
    vehicleViewers.delete(vehicleId);
    return 0;
  }
  
  return vehicleData.viewers.size;
}

export function heartbeat(vehicleId: string, sessionId: string): boolean {
  const vehicleData = vehicleViewers.get(vehicleId);
  
  if (!vehicleData) return false;
  
  const viewer = vehicleData.viewers.get(sessionId);
  
  if (!viewer) return false;
  
  viewer.lastHeartbeat = new Date();
  return true;
}

export function getViewerCount(vehicleId: string): number {
  const vehicleData = vehicleViewers.get(vehicleId);
  return vehicleData?.viewers.size || 0;
}

export function getViewers(vehicleId: string): ViewerSession[] {
  const vehicleData = vehicleViewers.get(vehicleId);
  return vehicleData ? Array.from(vehicleData.viewers.values()) : [];
}

export function getAllStats(): {
  totalVehicles: number;
  totalViewers: number;
  vehicleStats: { vehicleId: string; viewerCount: number }[];
} {
  let totalViewers = 0;
  const vehicleStats: { vehicleId: string; viewerCount: number }[] = [];
  
  for (const [vehicleId, data] of vehicleViewers.entries()) {
    const count = data.viewers.size;
    totalViewers += count;
    vehicleStats.push({ vehicleId, viewerCount: count });
  }
  
  vehicleStats.sort((a, b) => b.viewerCount - a.viewerCount);
  
  return {
    totalVehicles: vehicleViewers.size,
    totalViewers,
    vehicleStats: vehicleStats.slice(0, 50),
  };
}

export function seedTestViewers(count: number = 50): void {
  const vehicleIds = [
    'test-vehicle-1', 'test-vehicle-2', 'test-vehicle-3',
    'test-vehicle-4', 'test-vehicle-5'
  ];
  
  const cities = ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix'];
  const states = ['NY', 'CA', 'IL', 'TX', 'AZ'];
  
  for (let i = 0; i < count; i++) {
    const vehicleId = vehicleIds[Math.floor(Math.random() * vehicleIds.length)];
    const cityIndex = Math.floor(Math.random() * cities.length);
    
    registerViewer(vehicleId, `test-session-${i}`, {
      city: cities[cityIndex],
      state: states[cityIndex],
    });
  }
}
