import { NextRequest, NextResponse } from "next/server";
import { addHost, getAllowedHosts, refreshHostCache } from "@/lib/services/image-host-service";

interface ImageKitFailure {
  originalUrl: string;
  domain: string;
  errorType: string;
  timestamp: string;
  count: number;
  lastOccurrence: string;
}

const failuresByDomain = new Map<string, ImageKitFailure>();
const MAX_FAILURES = 100;

export async function GET() {
  try {
    const failures = Array.from(failuresByDomain.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 50);
    
    const hosts = await getAllowedHosts();
    const whitelistedDomains = new Set(hosts.map((h: any) => h.hostname.toLowerCase()));
    
    const failuresWithStatus = failures.map(f => ({
      ...f,
      isWhitelisted: whitelistedDomains.has(f.domain.toLowerCase()),
    }));
    
    const totalFailures = failures.reduce((sum, f) => sum + f.count, 0);
    const uniqueDomains = failures.length;
    const unwhitelistedDomains = failuresWithStatus.filter(f => !f.isWhitelisted).length;
    
    return NextResponse.json({
      success: true,
      stats: {
        totalFailures,
        uniqueDomains,
        unwhitelistedDomains,
        lastUpdated: new Date().toISOString(),
      },
      failures: failuresWithStatus,
    });
  } catch (error: any) {
    console.error("[imagekit-failures] Error fetching failures:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, originalUrl, domain, errorType, timestamp } = body;
    
    if (action === "whitelist") {
      if (!domain) {
        return NextResponse.json(
          { success: false, error: "Domain is required" },
          { status: 400 }
        );
      }
      
      await addHost({
        hostname: domain,
        source: "imagekit_failure_alert",
        notes: `Auto-whitelisted from ImageKit failure dashboard on ${new Date().toISOString()}`,
        isActive: true,
      });
      
      failuresByDomain.delete(domain);
      
      return NextResponse.json({
        success: true,
        message: `Domain ${domain} has been whitelisted`,
      });
    }
    
    if (action === "clear") {
      failuresByDomain.clear();
      return NextResponse.json({
        success: true,
        message: "All failure records cleared",
      });
    }
    
    if (action === "dismiss") {
      if (!domain) {
        return NextResponse.json(
          { success: false, error: "Domain is required" },
          { status: 400 }
        );
      }
      failuresByDomain.delete(domain);
      return NextResponse.json({
        success: true,
        message: `Dismissed failures for ${domain}`,
      });
    }
    
    if (!domain || !originalUrl) {
      return NextResponse.json(
        { success: false, error: "Domain and originalUrl are required" },
        { status: 400 }
      );
    }
    
    const existing = failuresByDomain.get(domain);
    
    if (existing) {
      existing.count += 1;
      existing.lastOccurrence = timestamp || new Date().toISOString();
      if (!existing.originalUrl.includes(originalUrl.slice(0, 50))) {
        existing.originalUrl = originalUrl;
      }
    } else {
      if (failuresByDomain.size >= MAX_FAILURES) {
        const oldest = Array.from(failuresByDomain.entries())
          .sort(([, a], [, b]) => new Date(a.lastOccurrence).getTime() - new Date(b.lastOccurrence).getTime())[0];
        if (oldest) {
          failuresByDomain.delete(oldest[0]);
        }
      }
      
      failuresByDomain.set(domain, {
        originalUrl,
        domain,
        errorType: errorType || "unknown",
        timestamp: timestamp || new Date().toISOString(),
        count: 1,
        lastOccurrence: timestamp || new Date().toISOString(),
      });
    }
    
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("[imagekit-failures] Error processing failure:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
