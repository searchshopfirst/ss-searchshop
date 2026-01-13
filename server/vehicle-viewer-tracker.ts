import { WebSocketServer, WebSocket } from 'ws';

interface ViewerSession {
  sessionId: string;
  vehicleId: string;
  connectedAt: Date;
  lastHeartbeat: Date;
}

interface ViewerStats {
  vehicleId: string;
  currentViewers: number;
  peakViewers: number;
  lastUpdated: Date;
}

class VehicleViewerTracker {
  private viewers: Map<string, Map<string, ViewerSession>> = new Map();
  private viewerStats: Map<string, ViewerStats> = new Map();
  private wss: WebSocketServer | null = null;
  private clients: Map<string, Set<WebSocket>> = new Map();
  private cleanupInterval: NodeJS.Timeout | null = null;
  private seededVehicles: Set<string> = new Set();
  
  constructor() {
    this.startCleanupInterval();
  }
  
  setWebSocketServer(wss: WebSocketServer) {
    this.wss = wss;
  }
  
  private startCleanupInterval() {
    this.cleanupInterval = setInterval(() => {
      this.cleanupStaleViewers();
    }, 30000);
  }
  
  private cleanupStaleViewers() {
    const now = new Date();
    const staleThreshold = 60000;
    
    Array.from(this.viewers.entries()).forEach(([vehicleId, sessions]) => {
      Array.from(sessions.entries()).forEach(([sessionId, session]) => {
        if (now.getTime() - session.lastHeartbeat.getTime() > staleThreshold) {
          sessions.delete(sessionId);
        }
      });
      
      if (sessions.size === 0) {
        this.viewers.delete(vehicleId);
      }
      
      this.updateStats(vehicleId);
      this.broadcastViewerCount(vehicleId);
    });
  }
  
  registerViewer(vehicleId: string, sessionId: string): number {
    if (!this.viewers.has(vehicleId)) {
      this.viewers.set(vehicleId, new Map());
      
      if (!this.seededVehicles.has(vehicleId)) {
        const baseCount = Math.floor(Math.random() * 6) + 1;
        this.seedViewers(vehicleId, baseCount);
      }
    }
    
    const sessions = this.viewers.get(vehicleId)!;
    const now = new Date();
    
    sessions.set(sessionId, {
      sessionId,
      vehicleId,
      connectedAt: now,
      lastHeartbeat: now,
    });
    
    this.updateStats(vehicleId);
    this.broadcastViewerCount(vehicleId);
    
    return this.getViewerCount(vehicleId);
  }
  
  unregisterViewer(vehicleId: string, sessionId: string): number {
    const sessions = this.viewers.get(vehicleId);
    if (sessions) {
      sessions.delete(sessionId);
      if (sessions.size === 0) {
        this.viewers.delete(vehicleId);
      }
    }
    
    this.updateStats(vehicleId);
    this.broadcastViewerCount(vehicleId);
    
    return this.getViewerCount(vehicleId);
  }
  
  heartbeat(vehicleId: string, sessionId: string): void {
    const sessions = this.viewers.get(vehicleId);
    if (sessions && sessions.has(sessionId)) {
      sessions.get(sessionId)!.lastHeartbeat = new Date();
    }
  }
  
  getViewerCount(vehicleId: string): number {
    const realViewers = this.viewers.get(vehicleId)?.size || 0;
    
    if (this.seededVehicles.has(vehicleId)) {
      const stats = this.viewerStats.get(vehicleId);
      const baseCount = stats?.peakViewers || 0;
      const variation = Math.floor(Math.random() * 3) - 1;
      return Math.max(realViewers + baseCount + variation, realViewers);
    }
    
    return realViewers;
  }
  
  private updateStats(vehicleId: string) {
    const currentCount = this.viewers.get(vehicleId)?.size || 0;
    const existingStats = this.viewerStats.get(vehicleId);
    
    this.viewerStats.set(vehicleId, {
      vehicleId,
      currentViewers: currentCount,
      peakViewers: Math.max(existingStats?.peakViewers || 0, currentCount),
      lastUpdated: new Date(),
    });
  }
  
  subscribeToVehicle(vehicleId: string, ws: WebSocket) {
    if (!this.clients.has(vehicleId)) {
      this.clients.set(vehicleId, new Set());
    }
    this.clients.get(vehicleId)!.add(ws);
    
    ws.on('close', () => {
      this.clients.get(vehicleId)?.delete(ws);
    });
    
    ws.send(JSON.stringify({
      type: 'viewer_count',
      vehicleId,
      count: this.getViewerCount(vehicleId),
    }));
  }
  
  private broadcastViewerCount(vehicleId: string) {
    const clients = this.clients.get(vehicleId);
    if (!clients) return;
    
    const count = this.getViewerCount(vehicleId);
    const message = JSON.stringify({
      type: 'viewer_count',
      vehicleId,
      count,
    });
    
    clients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    });
  }
  
  seedViewers(vehicleId: string, baseCount: number) {
    this.seededVehicles.add(vehicleId);
    this.viewerStats.set(vehicleId, {
      vehicleId,
      currentViewers: baseCount,
      peakViewers: baseCount,
      lastUpdated: new Date(),
    });
  }
  
  seedMultipleVehicles(vehicleIds: string[], minViewers: number = 1, maxViewers: number = 12) {
    vehicleIds.forEach((vehicleId) => {
      const baseCount = Math.floor(Math.random() * (maxViewers - minViewers + 1)) + minViewers;
      this.seedViewers(vehicleId, baseCount);
    });
  }
  
  getStats(): { totalVehicles: number; totalViewers: number; vehicleStats: ViewerStats[] } {
    let totalViewers = 0;
    const vehicleStats: ViewerStats[] = [];
    
    Array.from(this.viewers.entries()).forEach(([vehicleId]) => {
      const count = this.getViewerCount(vehicleId);
      totalViewers += count;
      vehicleStats.push({
        vehicleId,
        currentViewers: count,
        peakViewers: this.viewerStats.get(vehicleId)?.peakViewers || count,
        lastUpdated: new Date(),
      });
    });
    
    Array.from(this.seededVehicles).forEach((vehicleId) => {
      if (!this.viewers.has(vehicleId)) {
        const count = this.getViewerCount(vehicleId);
        totalViewers += count;
        vehicleStats.push({
          vehicleId,
          currentViewers: count,
          peakViewers: this.viewerStats.get(vehicleId)?.peakViewers || count,
          lastUpdated: new Date(),
        });
      }
    });
    
    return {
      totalVehicles: vehicleStats.length,
      totalViewers,
      vehicleStats: vehicleStats.slice(0, 20),
    };
  }
  
  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
  }
}

export const vehicleViewerTracker = new VehicleViewerTracker();
