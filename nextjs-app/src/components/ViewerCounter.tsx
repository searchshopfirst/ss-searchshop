import { useEffect, useState, useRef, useCallback } from "react";
import { Eye, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface ViewerCounterProps {
  vehicleId: string | number;
  className?: string;
  variant?: "badge" | "inline" | "compact";
  showIcon?: boolean;
}

export function ViewerCounter({
  vehicleId,
  className,
  variant = "badge",
  showIcon = true,
}: ViewerCounterProps) {
  const [viewerCount, setViewerCount] = useState<number>(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const registerViewer = useCallback(async () => {
    if (isRegistered) return;
    
    try {
      const response = await fetch(`/api/vehicles/${vehicleId}/viewers/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      
      if (response.ok) {
        const data = await response.json();
        setViewerCount(data.count);
        setSessionId(data.sessionId);
        setIsRegistered(true);
      }
    } catch (error) {
      console.error("[ViewerCounter] Failed to register:", error);
    }
  }, [vehicleId, isRegistered]);

  const unregisterViewer = useCallback(() => {
    if (!sessionId || !isRegistered) return;
    
    // Use sendBeacon for cleanup - it's fire-and-forget and works during page unload
    try {
      const success = navigator.sendBeacon(
        `/api/vehicles/${vehicleId}/viewers/unregister`,
        JSON.stringify({ sessionId })
      );
      if (!success) {
        // Fallback to fetch with keepalive if sendBeacon fails
        fetch(`/api/vehicles/${vehicleId}/viewers/unregister`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
          keepalive: true,
        }).catch(() => {
          // Silently ignore cleanup errors during unmount
        });
      }
    } catch {
      // Silently ignore cleanup errors
    }
  }, [vehicleId, sessionId, isRegistered]);

  const sendHeartbeat = useCallback(async () => {
    if (!sessionId || !isRegistered) return;
    
    try {
      const response = await fetch(`/api/vehicles/${vehicleId}/viewers/heartbeat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setViewerCount(data.count);
      }
    } catch (error) {
      console.error("[ViewerCounter] Heartbeat failed:", error);
    }
  }, [vehicleId, sessionId, isRegistered]);

  const connectWebSocket = useCallback(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws/viewers/${vehicleId}`;
    
    try {
      wsRef.current = new WebSocket(wsUrl);
      
      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === "viewer_count_update" && data.vehicleId === String(vehicleId)) {
            setViewerCount(data.count);
          }
        } catch (e) {
          console.error("[ViewerCounter] WebSocket parse error:", e);
        }
      };
      
      wsRef.current.onerror = () => {
        // WebSocket not available - silently fall back to polling
      };
      
      wsRef.current.onclose = () => {
        wsRef.current = null;
      };
    } catch {
      // WebSocket not available - silently fall back to polling
    }
  }, [vehicleId]);

  useEffect(() => {
    registerViewer();
    connectWebSocket();

    heartbeatIntervalRef.current = setInterval(() => {
      sendHeartbeat();
    }, 30000);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        unregisterViewer();
        setIsRegistered(false);
      } else if (!isRegistered) {
        registerViewer();
      }
    };

    const handleBeforeUnload = () => {
      if (sessionId) {
        navigator.sendBeacon(
          `/api/vehicles/${vehicleId}/viewers/unregister`,
          JSON.stringify({ sessionId })
        );
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
      unregisterViewer();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [vehicleId, registerViewer, unregisterViewer, sendHeartbeat, connectWebSocket, sessionId, isRegistered]);

  if (viewerCount < 1) return null;

  const Icon = viewerCount > 1 ? Users : Eye;
  const text = viewerCount === 1 ? "1 person viewing" : `${viewerCount} people viewing`;

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-1 text-xs text-muted-foreground",
          className
        )}
        data-testid="viewer-counter-compact"
      >
        {showIcon && <Icon className="h-3 w-3" />}
        <span>{viewerCount}</span>
      </div>
    );
  }

  if (variant === "inline") {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-1.5 text-sm text-muted-foreground",
          className
        )}
        data-testid="viewer-counter-inline"
      >
        {showIcon && <Icon className="h-4 w-4 text-orange-500" />}
        <span>{text}</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 px-3 py-1.5 rounded-full",
        "bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800",
        "text-orange-700 dark:text-orange-300 text-sm font-medium",
        "animate-pulse",
        className
      )}
      data-testid="viewer-counter-badge"
    >
      {showIcon && <Eye className="h-4 w-4" />}
      <span>{text}</span>
    </div>
  );
}

export function StaticViewerCount({
  count,
  className,
  variant = "compact",
}: {
  count: number;
  className?: string;
  variant?: "badge" | "inline" | "compact";
}) {
  if (count < 1) return null;

  const Icon = count > 1 ? Users : Eye;
  const text = count === 1 ? "1 viewing" : `${count} viewing`;

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-1 text-xs text-orange-600 dark:text-orange-400",
          className
        )}
        data-testid="static-viewer-count"
      >
        <Eye className="h-3 w-3" />
        <span>{count}</span>
      </div>
    );
  }

  if (variant === "inline") {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-1.5 text-sm text-orange-600 dark:text-orange-400",
          className
        )}
        data-testid="static-viewer-count"
      >
        <Icon className="h-4 w-4" />
        <span>{text}</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 px-3 py-1.5 rounded-full",
        "bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800",
        "text-orange-700 dark:text-orange-300 text-sm font-medium",
        className
      )}
      data-testid="static-viewer-count"
    >
      <Icon className="h-4 w-4" />
      <span>{text}</span>
    </div>
  );
}
