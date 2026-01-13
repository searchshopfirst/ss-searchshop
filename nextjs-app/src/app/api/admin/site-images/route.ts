import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { siteImages } from "@/lib/db/schema";
import { eq, desc, asc, sql, ilike, and } from "drizzle-orm";
import { auth } from "@/lib/auth/config";
import ImageKit from "imagekit";

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY || "",
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY || "",
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || "",
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const category = searchParams.get("category");
    const search = searchParams.get("search");
    const unusedOnly = searchParams.get("unusedOnly") === "true";
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortOrder = searchParams.get("sortOrder") || "desc";

    const conditions = [];
    
    if (category && category !== "all") {
      conditions.push(eq(siteImages.category, category));
    }
    
    if (search) {
      conditions.push(
        sql`(${ilike(siteImages.fileName, `%${search}%`)} OR ${ilike(siteImages.altText, `%${search}%`)} OR ${ilike(siteImages.title, `%${search}%`)})`
      );
    }
    
    if (unusedOnly) {
      conditions.push(eq(siteImages.referenceCount, 0));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const orderByColumn = sortBy === "fileName" ? siteImages.fileName :
                         sortBy === "fileSize" ? siteImages.fileSize :
                         sortBy === "referenceCount" ? siteImages.referenceCount :
                         siteImages.createdAt;

    const orderBy = sortOrder === "asc" ? asc(orderByColumn) : desc(orderByColumn);

    const [images, countResult] = await Promise.all([
      db
        .select()
        .from(siteImages)
        .where(whereClause)
        .orderBy(orderBy)
        .limit(limit)
        .offset((page - 1) * limit),
      db
        .select({ count: sql<number>`count(*)` })
        .from(siteImages)
        .where(whereClause),
    ]);

    const total = Number(countResult[0]?.count || 0);

    const categoryCounts = await db
      .select({
        category: siteImages.category,
        count: sql<number>`count(*)`,
      })
      .from(siteImages)
      .groupBy(siteImages.category);

    const unusedCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(siteImages)
      .where(eq(siteImages.referenceCount, 0));

    return NextResponse.json({
      images,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      stats: {
        total,
        unused: Number(unusedCount[0]?.count || 0),
        byCategory: categoryCounts.reduce((acc, { category, count }) => {
          acc[category] = Number(count);
          return acc;
        }, {} as Record<string, number>),
      },
    });
  } catch (error) {
    console.error("Error fetching site images:", error);
    return NextResponse.json(
      { error: "Failed to fetch images" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;
    const category = formData.get("category") as string || "general";
    const altText = formData.get("altText") as string || "";
    const title = formData.get("title") as string || "";
    const vertical = formData.get("vertical") as string || null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileName = file.name.replace(/[^a-zA-Z0-9.-]/g, "-").toLowerCase();
    const folder = vertical ? `/site/${vertical}/${category}` : `/site/${category}`;

    const uploadResponse = await imagekit.upload({
      file: buffer,
      fileName,
      folder,
      useUniqueFileName: true,
    });

    const [newImage] = await db.insert(siteImages).values({
      fileId: uploadResponse.fileId,
      fileName: uploadResponse.name,
      filePath: uploadResponse.filePath,
      fileUrl: uploadResponse.url,
      altText,
      title,
      fileSize: uploadResponse.size,
      width: uploadResponse.width,
      height: uploadResponse.height,
      mimeType: file.type,
      category,
      vertical,
      uploadedBy: session.user.id,
    }).returning();

    return NextResponse.json(newImage);
  } catch (error) {
    console.error("Error uploading image:", error);
    return NextResponse.json(
      { error: "Failed to upload image" },
      { status: 500 }
    );
  }
}
