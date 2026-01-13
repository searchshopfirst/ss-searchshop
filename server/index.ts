import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import fs from "fs";
import path from "path";
import pgSession from "connect-pg-simple";
import rateLimit from "express-rate-limit";
import compression from "compression";
import { WebSocketServer } from "ws";
import { pool } from "./db";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { setWebSocketServer } from "./import-processor";
import { initializeOAuth } from "./auth/oauth";
import { performanceMonitorMiddleware } from "./performance-monitor";

const app = express();

// Enable gzip/brotli compression for all responses (critical for slow connections)
app.use(compression({
  level: 6, // Balance between compression ratio and CPU usage
  threshold: 1024, // Only compress responses > 1KB
  filter: (req, res) => {
    // Don't compress if client doesn't accept it
    if (req.headers['x-no-compression']) return false;
    // Use compression's default filter (compresses text, json, etc)
    return compression.filter(req, res);
  }
}));

// Carvana-style API caching headers - aggressive caching for performance
app.use('/api/', (req: Request, res: Response, next: NextFunction) => {
  // Skip caching for mutations and auth endpoints
  if (req.method !== 'GET' || req.path.startsWith('/api/auth/') || req.path.startsWith('/api/admin/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return next();
  }
  
  // Static data that rarely changes - cache for 1 hour
  const longCachePaths = ['/api/verticals', '/api/manufacturers', '/api/auto-types', '/api/rv-types', 
    '/api/boat-types', '/api/cycle-types', '/api/atv-types', '/api/snowmobile-types', '/api/filterable-attributes'];
  if (longCachePaths.some(p => req.path.startsWith(p))) {
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    return next();
  }
  
  // Vehicle search results - short cache with stale-while-revalidate for instant perceived performance
  if (req.path === '/api/vehicles' || req.path.startsWith('/api/filter-counts')) {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return next();
  }
  
  // Individual vehicle data - moderate cache
  if (req.path.match(/^\/api\/vehicles\/[a-f0-9-]+/)) {
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600');
    return next();
  }
  
  // Default: short cache for other API endpoints
  res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
  next();
});

// Trust proxy for Replit environment (fixes X-Forwarded-For header issues)
app.set('trust proxy', true);

// Rate limiting middleware - ONLY in production
export let apiLimiter: any;
export let authLimiter: any;

if (process.env.NODE_ENV === 'production') {
  apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
      // Skip rate limiting for admin routes - admins are trusted users
      return req.path.startsWith('/api/admin/');
    }
  });

  authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20, // Allow 20 attempts per 15 minutes - more reasonable for legitimate users
    message: 'Too many authentication attempts from this IP. Please try again in 15 minutes.',
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true, // Only count failed attempts
  });

  // Apply rate limiters in production only
  app.use('/api/', apiLimiter);
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/signup', authLimiter);
}

// WebSocket server for import progress
export let wss: WebSocketServer;

declare module 'http' {
  interface IncomingMessage {
    rawBody: unknown
  }
}

// Session configuration
if (!process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET environment variable is required for security');
}

const PgSession = pgSession(session);
app.use(
  session({
    store: new PgSession({
      pool: pool,
      tableName: "user_sessions",
      pruneSessionInterval: 60 * 60, // Prune expired sessions every hour (3600 seconds)
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true, // Extend session on each request
    cookie: {
      maxAge: process.env.NODE_ENV === "production" 
        ? 90 * 24 * 60 * 60 * 1000  // 90 days in production
        : 365 * 24 * 60 * 60 * 1000, // 1 year in development
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/", // Explicit path for clarity
    },
    name: "sessionId", // Custom session cookie name (more specific than default)
    proxy: process.env.NODE_ENV === "production", // Trust proxy in production for secure cookies
  })
);

// Initialize OAuth (Passport) - must be after session middleware
initializeOAuth(app);

app.use(express.json({
  limit: '50mb', // Allow large payloads for custom background image uploads
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));

// Performance monitoring middleware (tracks endpoint response times)
app.use(performanceMonitorMiddleware);

// Session debugging middleware - logs when authenticated sessions become unauthenticated
if (process.env.NODE_ENV === "production") {
  app.use((req, res, next) => {
    const wasAuthenticated = req.session.userId ? true : false;
    const path = req.path;
    
    // Log when we lose a session unexpectedly
    res.on('finish', () => {
      const isNowAuthenticated = req.session.userId ? true : false;
      
      // If session was lost during request (not logout)
      if (wasAuthenticated && !isNowAuthenticated && !path.includes('/logout')) {
        console.error(`[SESSION WARNING] Session lost during request: ${req.method} ${path}`);
        console.error(`[SESSION WARNING] User-Agent: ${req.get('user-agent')}`);
        console.error(`[SESSION WARNING] Referer: ${req.get('referer')}`);
      }
    });
    
    next();
  });
}

// In development, prevent aggressive caching of assets
if (process.env.NODE_ENV === "development") {
  app.use((req, res, next) => {
    // Don't cache HTML, JS, CSS in development
    if (req.path.endsWith('.html') || req.path.endsWith('.js') || req.path.endsWith('.css') || req.path === '/') {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  // Setup WebSocket server for import progress with specific path
  wss = new WebSocketServer({ noServer: true });
  
  wss.on('connection', (ws) => {
    ws.on('error', (error) => {
      console.error('[WebSocket] Error:', error);
    });
  });
  
  // Handle WebSocket upgrade only for /ws/import-progress path
  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '', `http://${request.headers.host}`).pathname;
    
    if (pathname === '/ws/import-progress') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });
  
  // Connect WebSocket to import processor
  setWebSocketServer(wss);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // Middleware to inject custom scripts into HTML (for SEO meta tags, analytics, etc.)
  // This intercepts HTML file serving and injects scripts on the server side
  app.use(async (req, res, next) => {
    // Only intercept HTML requests (root path or paths without file extensions)
    const isHtmlRequest = req.path === '/' || 
                          req.path.endsWith('.html') || 
                          (!req.path.includes('.') && !req.path.startsWith('/api'));
    
    if (!isHtmlRequest) {
      return next();
    }

    // In production, intercept before static files are served
    if (app.get('env') === 'production') {
      try {
        const fs = await import('fs');
        const path = await import('path');
        const distPath = path.resolve(import.meta.dirname, "public");
        const indexPath = path.resolve(distPath, "index.html");
        
        // Read the HTML file
        let html = await fs.promises.readFile(indexPath, 'utf-8');
        
        // Inject custom scripts
        try {
          const { db } = await import('./db');
          const { customScripts } = await import('../shared/schema');
          const { eq, desc } = await import('drizzle-orm');
          
          const activeScripts = await db
            .select()
            .from(customScripts)
            .where(eq(customScripts.isActive, true))
            .orderBy(desc(customScripts.priority));
          
          if (activeScripts && activeScripts.length > 0) {
            // Inject HEAD scripts
            const headScripts = activeScripts
              .filter(s => s.location === 'head' && s.scriptContent)
              .map(s => s.scriptContent)
              .join('\n    ');
            
            if (headScripts) {
              html = html.replace('</head>', `    ${headScripts}\n  </head>`);
            }
            
            // Inject BODY scripts
            const bodyScripts = activeScripts
              .filter(s => s.location === 'body' && s.scriptContent)
              .map(s => s.scriptContent)
              .join('\n    ');
            
            if (bodyScripts) {
              html = html.replace('</body>', `    ${bodyScripts}\n  </body>`);
            }
          }
        } catch (scriptError) {
          console.error('[Script Injection] Error:', scriptError);
        }
        
        // Send the modified HTML
        res.setHeader('Content-Type', 'text/html');
        return res.send(html);
      } catch (err) {
        // Fall through to static file handler on error
        return next();
      }
    }
    
    // In development, override res.send to inject scripts
    const originalSend = res.send;
    res.send = function (data: any): Response {
      if (typeof data === 'string' && data.includes('</head>')) {
        (async () => {
          try {
            const { db } = await import('./db');
            const { customScripts } = await import('../shared/schema');
            const { eq, desc } = await import('drizzle-orm');
            
            const activeScripts = await db
              .select()
              .from(customScripts)
              .where(eq(customScripts.isActive, true))
              .orderBy(desc(customScripts.priority));
            
            if (activeScripts && activeScripts.length > 0) {
              // Inject HEAD scripts
              const headScripts = activeScripts
                .filter(s => s.location === 'head' && s.scriptContent)
                .map(s => s.scriptContent)
                .join('\n    ');
              
              if (headScripts) {
                data = data.replace('</head>', `    ${headScripts}\n  </head>`);
              }
              
              // Inject BODY scripts
              const bodyScripts = activeScripts
                .filter(s => s.location === 'body' && s.scriptContent)
                .map(s => s.scriptContent)
                .join('\n    ');
              
              if (bodyScripts) {
                data = data.replace('</body>', `    ${bodyScripts}\n  </body>`);
              }
            }
          } catch (scriptError) {
            console.error('[Script Injection] Error:', scriptError);
          }
          
          res.setHeader('Content-Length', Buffer.byteLength(data));
          originalSend.call(res, data);
        })();
        
        return res;
      }

      return originalSend.call(res, data);
    };

    next();
  });

  // Serve public folder (for videos and other static assets)
  const publicPath = path.resolve(import.meta.dirname, "..", "public");
  if (fs.existsSync(publicPath)) {
    app.use(express.static(publicPath));
  }

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
