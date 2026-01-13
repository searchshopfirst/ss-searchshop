import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { imagekit, isImageKitConfigured } from "@/lib/imagekit";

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
    const files = formData.getAll("files") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    const uploadedUrls: string[] = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const buffer = Buffer.from(await file.arrayBuffer());
        const base64 = buffer.toString("base64");
        
        const fileName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
        const timestamp = Date.now();
        const uniqueName = `product_${timestamp}_${fileName}`;

        const result = await imagekit.upload({
          file: base64,
          fileName: uniqueName,
          folder: "/products",
          useUniqueFileName: true,
        });

        uploadedUrls.push(result.url);
      } catch (err: any) {
        console.error(`[Upload] Failed to upload ${file.name}:`, err);
        errors.push(`${file.name}: ${err.message}`);
      }
    }

    if (uploadedUrls.length === 0 && errors.length > 0) {
      return NextResponse.json({ error: "All uploads failed", details: errors }, { status: 500 });
    }

    return NextResponse.json({ 
      urls: uploadedUrls, 
      uploaded: uploadedUrls.length,
      errors: errors.length > 0 ? errors : undefined 
    });
  } catch (error) {
    console.error("[Upload] Error:", error);
    return NextResponse.json({ error: "Failed to process upload" }, { status: 500 });
  }
}
