import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { requests } = body;

    if (!requests || !Array.isArray(requests) || requests.length === 0) {
      return NextResponse.json({ error: "requests array required" }, { status: 400 });
    }

    if (requests.length > 10) {
      return NextResponse.json({ error: "Maximum 10 requests per batch" }, { status: 400 });
    }

    const validRequests = requests.filter(
      (r: { path?: string }) =>
        r.path && typeof r.path === "string" && r.path.startsWith("/api/")
    );

    const baseUrl = request.url.split("/api/batch")[0];
    const results = await Promise.all(
      validRequests.map(async (req: { path: string; id?: string }) => {
        try {
          const url = `${baseUrl}${req.path}`;
          const response = await fetch(url, {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Cookie: request.headers.get("cookie") || "",
            },
          });

          const data = await response.json();
          return {
            id: req.id || req.path,
            status: response.status,
            data,
          };
        } catch (error) {
          return {
            id: req.id || req.path,
            status: 500,
            error: "Request failed",
          };
        }
      })
    );

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Batch request error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
