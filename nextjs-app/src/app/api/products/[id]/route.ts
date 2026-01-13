import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { products, productCategories, productVerticalAssignments, siteSettings } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

function isAmazonUrl(url: string): boolean {
  if (!url) return false;
  const lowerUrl = url.toLowerCase();
  return lowerUrl.includes('amazon.com') || 
         lowerUrl.includes('amzn.to') || 
         lowerUrl.includes('amzn.com');
}

function buildAmazonAffiliateUrl(url: string, affiliateTag: string | null): string {
  if (!url || !affiliateTag) return url;
  
  try {
    const urlObj = new URL(url);
    urlObj.searchParams.set('tag', affiliateTag);
    return urlObj.toString();
  } catch {
    if (url.includes('?')) {
      return `${url}&tag=${affiliateTag}`;
    }
    return `${url}?tag=${affiliateTag}`;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const product = await db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        brand: products.brand,
        sku: products.sku,
        price: products.price,
        salePrice: products.salePrice,
        externalUrl: products.externalUrl,
        images: products.images,
        categoryId: products.categoryId,
        categoryName: productCategories.name,
        isFeatured: products.isFeatured,
        isActive: products.isActive,
        clickCount: products.clickCount,
        customerExperienceSummary: products.customerExperienceSummary,
        specifications: products.specifications,
        features: products.features,
        buyingOptions: products.buyingOptions,
        buyingOptionsGeneratedAt: products.buyingOptionsGeneratedAt,
        createdAt: products.createdAt,
      })
      .from(products)
      .leftJoin(productCategories, eq(products.categoryId, productCategories.id))
      .where(eq(products.id, id))
      .limit(1);

    if (product.length === 0) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Get vertical assignments
    const verticals = await db
      .select({ vertical: productVerticalAssignments.vertical })
      .from(productVerticalAssignments)
      .where(eq(productVerticalAssignments.productId, id));

    // Increment click count
    await db
      .update(products)
      .set({ clickCount: sql`${products.clickCount} + 1` })
      .where(eq(products.id, id));

    const productData = product[0];
    const isAmazon = isAmazonUrl(productData.externalUrl);
    
    let affiliateUrl = productData.externalUrl;
    if (isAmazon) {
      const [settings] = await db.select().from(siteSettings).limit(1);
      const affiliateTag = settings?.amazonAffiliateTag || null;
      affiliateUrl = buildAmazonAffiliateUrl(productData.externalUrl, affiliateTag);
    }

    return NextResponse.json({
      product: {
        ...productData,
        verticals: verticals.map((v) => v.vertical),
        isAmazon,
        affiliateUrl,
      },
    });
  } catch (error) {
    console.error("Error fetching product:", error);
    return NextResponse.json(
      { error: "Failed to fetch product" },
      { status: 500 }
    );
  }
}
