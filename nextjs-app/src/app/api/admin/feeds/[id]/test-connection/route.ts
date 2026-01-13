import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { feedConfigs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

interface TestResult {
  success: boolean;
  message: string;
  logs: string[];
  responsePreview?: string;
  recordCount?: number;
  responseTime?: number;
  statusCode?: number;
  headers?: Record<string, string>;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const logs: string[] = [];
  const startTime = Date.now();

  try {
    const { id } = await params;
    logs.push(`[${new Date().toISOString()}] Starting connection test for feed ${id}`);

    const [feed] = await db
      .select()
      .from(feedConfigs)
      .where(eq(feedConfigs.id, id))
      .limit(1);

    if (!feed) {
      return NextResponse.json({
        success: false,
        message: "Feed not found",
        logs: [...logs, `[${new Date().toISOString()}] ERROR: Feed with ID ${id} not found`],
      } as TestResult);
    }

    logs.push(`[${new Date().toISOString()}] Found feed: ${feed.feedType} type`);

    let connectionConfig: any = {};
    try {
      connectionConfig = typeof feed.connectionConfig === "string" 
        ? JSON.parse(feed.connectionConfig) 
        : feed.connectionConfig || {};
    } catch (parseError) {
      if (feed.feedType === "csv" || feed.feedType === "xml") {
        connectionConfig = { url: feed.connectionConfig };
      } else {
        logs.push(`[${new Date().toISOString()}] ERROR: Failed to parse connection config as JSON`);
        return NextResponse.json({
          success: false,
          message: "Invalid connection configuration - could not parse as JSON",
          logs,
        } as TestResult);
      }
    }

    logs.push(`[${new Date().toISOString()}] Connection config parsed successfully`);

    if (feed.feedType === "manual_upload") {
      logs.push(`[${new Date().toISOString()}] Manual upload feeds don't require connection testing`);
      return NextResponse.json({
        success: true,
        message: "Manual upload feeds don't require a connection test - upload a file to import",
        logs,
        responseTime: Date.now() - startTime,
      } as TestResult);
    }

    if (feed.feedType === "ftp") {
      const ftpHost = connectionConfig.host;
      const ftpUser = connectionConfig.username;
      const ftpFolder = connectionConfig.folder;

      logs.push(`[${new Date().toISOString()}] Testing FTP connection to ${ftpHost}`);
      logs.push(`[${new Date().toISOString()}] Username: ${ftpUser}`);
      logs.push(`[${new Date().toISOString()}] Folder: ${ftpFolder}`);

      return NextResponse.json({
        success: true,
        message: "FTP connection test not fully implemented yet. Configuration looks valid.",
        logs: [...logs, `[${new Date().toISOString()}] FTP testing requires runtime FTP client. Save feed and run import to test.`],
        responseTime: Date.now() - startTime,
      } as TestResult);
    }

    const url = connectionConfig.url;
    if (!url) {
      logs.push(`[${new Date().toISOString()}] ERROR: No URL found in connection config`);
      return NextResponse.json({
        success: false,
        message: "No URL configured for this feed",
        logs,
      } as TestResult);
    }

    logs.push(`[${new Date().toISOString()}] Testing URL: ${url}`);

    const method = connectionConfig.method || "GET";
    const headers: Record<string, string> = {
      "User-Agent": "SearchShop-Feed-Importer/1.0",
      ...connectionConfig.headers,
    };

    if (connectionConfig.username && connectionConfig.password) {
      const credentials = Buffer.from(`${connectionConfig.username}:${connectionConfig.password}`).toString("base64");
      headers["Authorization"] = `Basic ${credentials}`;
      logs.push(`[${new Date().toISOString()}] Using Basic Auth with username: ${connectionConfig.username}`);
    }

    logs.push(`[${new Date().toISOString()}] Making ${method} request...`);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch(url, {
        method,
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const responseTime = Date.now() - startTime;
      logs.push(`[${new Date().toISOString()}] Response received in ${responseTime}ms`);
      logs.push(`[${new Date().toISOString()}] Status: ${response.status} ${response.statusText}`);

      const responseHeaders: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });
      logs.push(`[${new Date().toISOString()}] Content-Type: ${responseHeaders["content-type"] || "unknown"}`);

      if (!response.ok) {
        const errorBody = await response.text().catch(() => "Could not read error body");
        logs.push(`[${new Date().toISOString()}] ERROR: HTTP ${response.status}`);
        logs.push(`[${new Date().toISOString()}] Response body: ${errorBody.substring(0, 500)}`);

        return NextResponse.json({
          success: false,
          message: `HTTP Error: ${response.status} ${response.statusText}`,
          logs,
          statusCode: response.status,
          responsePreview: errorBody.substring(0, 1000),
          responseTime,
          headers: responseHeaders,
        } as TestResult);
      }

      const contentType = responseHeaders["content-type"] || "";
      const body = await response.text();
      logs.push(`[${new Date().toISOString()}] Response size: ${body.length} bytes`);

      let recordCount = 0;
      let parseMessage = "";

      if (feed.feedType === "xml" || contentType.includes("xml")) {
        const matches = body.match(/<vehicle|<item|<listing|<unit|<row/gi);
        recordCount = matches ? matches.length : 0;
        parseMessage = `Found approximately ${recordCount} XML records`;
        logs.push(`[${new Date().toISOString()}] ${parseMessage}`);
      } else if (feed.feedType === "csv" || contentType.includes("csv") || contentType.includes("text")) {
        const lines = body.split("\n").filter((line) => line.trim());
        recordCount = Math.max(0, lines.length - 1);
        parseMessage = `Found approximately ${recordCount} CSV rows (excluding header)`;
        logs.push(`[${new Date().toISOString()}] ${parseMessage}`);
      } else if (feed.feedType === "api" || contentType.includes("json")) {
        try {
          const json = JSON.parse(body);
          if (Array.isArray(json)) {
            recordCount = json.length;
          } else if (json.data && Array.isArray(json.data)) {
            recordCount = json.data.length;
          } else if (json.vehicles && Array.isArray(json.vehicles)) {
            recordCount = json.vehicles.length;
          } else if (json.items && Array.isArray(json.items)) {
            recordCount = json.items.length;
          } else if (json.results && Array.isArray(json.results)) {
            recordCount = json.results.length;
          }
          parseMessage = `JSON parsed successfully. Found ${recordCount} records`;
          logs.push(`[${new Date().toISOString()}] ${parseMessage}`);
        } catch (jsonError) {
          logs.push(`[${new Date().toISOString()}] WARNING: Could not parse response as JSON`);
          parseMessage = "Response received but could not parse as JSON";
        }
      }

      logs.push(`[${new Date().toISOString()}] Connection test completed successfully`);

      return NextResponse.json({
        success: true,
        message: `Connection successful! ${parseMessage}`,
        logs,
        statusCode: response.status,
        responsePreview: body.substring(0, 2000),
        recordCount,
        responseTime,
        headers: responseHeaders,
      } as TestResult);

    } catch (fetchError: any) {
      clearTimeout(timeout);
      
      if (fetchError.name === "AbortError") {
        logs.push(`[${new Date().toISOString()}] ERROR: Request timed out after 30 seconds`);
        return NextResponse.json({
          success: false,
          message: "Connection timed out after 30 seconds",
          logs,
          responseTime: Date.now() - startTime,
        } as TestResult);
      }

      logs.push(`[${new Date().toISOString()}] ERROR: ${fetchError.message}`);
      
      return NextResponse.json({
        success: false,
        message: `Connection failed: ${fetchError.message}`,
        logs,
        responseTime: Date.now() - startTime,
      } as TestResult);
    }

  } catch (error: any) {
    logs.push(`[${new Date().toISOString()}] FATAL ERROR: ${error.message}`);
    
    return NextResponse.json({
      success: false,
      message: `Test failed: ${error.message}`,
      logs,
      responseTime: Date.now() - startTime,
    } as TestResult, { status: 500 });
  }
}
