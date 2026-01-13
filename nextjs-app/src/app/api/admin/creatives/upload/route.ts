import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { imagekit, isImageKitConfigured } from "@/lib/imagekit";
import { db } from "@/lib/db";
import { creatives } from "@/lib/db/schema";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isImageKitConfigured()) {
    return NextResponse.json({ error: "ImageKit not configured" }, { status: 500 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const lineItemId = formData.get("lineItemId") as string;
    const width = parseInt(formData.get("width") as string) || 728;
    const height = parseInt(formData.get("height") as string) || 90;
    const clickUrl = formData.get("clickUrl") as string || "#";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!lineItemId) {
      return NextResponse.json({ error: "lineItemId is required" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");
    
    const timestamp = Date.now();
    const uniqueName = `${width}_x_${height}-${timestamp}`;

    const result = await imagekit.upload({
      file: base64,
      fileName: uniqueName,
      folder: "/ad-banners",
      useUniqueFileName: true,
    });

    const [creative] = await db
      .insert(creatives)
      .values({
        name: `Banner - ${width} x ${height}`,
        lineItemId,
        type: "image",
        width,
        height,
        fileUrl: result.url,
        clickUrl,
        auditStatus: "approved",
      })
      .returning();

    return NextResponse.json({ 
      creative, 
      url: result.url 
    }, { status: 201 });
  } catch (error) {
    console.error("[Creative Upload] Error:", error);
    return NextResponse.json({ error: "Failed to upload creative" }, { status: 500 });
  }
}
