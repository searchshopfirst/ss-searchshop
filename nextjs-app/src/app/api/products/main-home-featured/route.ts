import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET() {
  try {
    const featuredProducts = await db
      .select({
        id: products.id,
        name: products.name,
        brand: products.brand,
        price: products.price,
        salePrice: products.salePrice,
        externalUrl: products.externalUrl,
        images: products.images,
        isFeatured: products.isFeatured,
      })
      .from(products)
      .where(
        and(
          eq(products.mainHomeFeatured, true),
          eq(products.isActive, true)
        )
      )
      .limit(12);

    return NextResponse.json({ products: featuredProducts });
  } catch (error) {
    console.error("Error fetching main home featured products:", error);
    return NextResponse.json({ products: [] });
  }
}
