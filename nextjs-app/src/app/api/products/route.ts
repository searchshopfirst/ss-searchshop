import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { products, productCategories, productVerticalAssignments } from "@/lib/db/schema";
import { eq, and, sql, inArray } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");
    const categoryId = searchParams.get("categoryId");
    const accessoryCategory = searchParams.get("accessoryCategory");
    const featured = searchParams.get("featured");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);
    const offset = parseInt(searchParams.get("offset") || "0");

    const conditions = [eq(products.isActive, true)];

    if (categoryId) {
      conditions.push(eq(products.categoryId, categoryId));
    }

    if (accessoryCategory) {
      conditions.push(eq(products.accessoryCategory, accessoryCategory));
    }

    if (featured === "true") {
      conditions.push(eq(products.isFeatured, true));
    }

    let productList;
    let totalCount = 0;

    if (vertical) {
      const productIdsForVertical = await db
        .select({ productId: productVerticalAssignments.productId })
        .from(productVerticalAssignments)
        .where(eq(productVerticalAssignments.vertical, vertical));

      const productIds = productIdsForVertical.map((p) => p.productId);

      if (productIds.length === 0) {
        return NextResponse.json({ products: [], total: 0 });
      }

      conditions.push(inArray(products.id, productIds));

      productList = await db
        .select({
          id: products.id,
          name: products.name,
          description: products.description,
          brand: products.brand,
          price: products.price,
          salePrice: products.salePrice,
          externalUrl: products.externalUrl,
          images: products.images,
          categoryId: products.categoryId,
          accessoryCategory: products.accessoryCategory,
          categoryName: productCategories.name,
          isFeatured: products.isFeatured,
        })
        .from(products)
        .leftJoin(productCategories, eq(products.categoryId, productCategories.id))
        .where(and(...conditions))
        .orderBy(sql`${products.isFeatured} DESC, ${products.clickCount} DESC`)
        .limit(limit)
        .offset(offset);

      const countResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(products)
        .where(and(...conditions));
      totalCount = countResult[0]?.count || 0;
    } else {
      productList = await db
        .select({
          id: products.id,
          name: products.name,
          description: products.description,
          brand: products.brand,
          price: products.price,
          salePrice: products.salePrice,
          externalUrl: products.externalUrl,
          images: products.images,
          categoryId: products.categoryId,
          accessoryCategory: products.accessoryCategory,
          categoryName: productCategories.name,
          isFeatured: products.isFeatured,
        })
        .from(products)
        .leftJoin(productCategories, eq(products.categoryId, productCategories.id))
        .where(and(...conditions))
        .orderBy(sql`${products.isFeatured} DESC, ${products.clickCount} DESC`)
        .limit(limit)
        .offset(offset);

      const countResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(products)
        .where(and(...conditions));
      totalCount = countResult[0]?.count || 0;
    }

    return NextResponse.json({
      products: productList.map((p: any) => ({
        ...p,
        price: p.price ? parseFloat(p.price) : 0,
        salePrice: p.salePrice ? parseFloat(p.salePrice) : null,
        image: p.images?.[0] || null,
      })),
      total: totalCount,
    });
  } catch (error) {
    console.error("Get products for vertical error:", error);
    return NextResponse.json({ products: [], total: 0 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { productId } = body;

    if (!productId) {
      return NextResponse.json({ error: "Product ID required" }, { status: 400 });
    }

    await db
      .update(products)
      .set({ clickCount: sql`${products.clickCount} + 1` })
      .where(eq(products.id, productId));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Track product click error:", error);
    return NextResponse.json({ error: "Failed to track click" }, { status: 500 });
  }
}
