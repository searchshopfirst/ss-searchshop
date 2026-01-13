import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { products, productCategories, productVerticalAssignments } from "@/lib/db/schema";
import { auth } from "@/lib/auth";
import { desc, eq, ilike, and, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search");
    const categoryId = searchParams.get("categoryId");
    const vertical = searchParams.get("vertical");
    const isActive = searchParams.get("isActive");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 200);
    const offset = parseInt(searchParams.get("offset") || "0");

    const conditions = [];
    if (search) {
      conditions.push(ilike(products.name, `%${search}%`));
    }
    if (categoryId) {
      conditions.push(eq(products.categoryId, categoryId));
    }
    if (isActive !== null && isActive !== undefined) {
      conditions.push(eq(products.isActive, isActive === "true"));
    }

    let baseQuery = db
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
        accessoryCategory: products.accessoryCategory,
        isFeatured: products.isFeatured,
        accessoryHomeFeatured: products.accessoryHomeFeatured,
        mainHomeFeatured: products.mainHomeFeatured,
        isActive: products.isActive,
        clickCount: products.clickCount,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .leftJoin(productCategories, eq(products.categoryId, productCategories.id));

    if (conditions.length > 0) {
      baseQuery = baseQuery.where(and(...conditions)) as any;
    }

    const productList = await baseQuery
      .orderBy(desc(products.createdAt))
      .limit(limit)
      .offset(offset);

    const productIds = productList.map((p) => p.id);
    const verticalAssignments = productIds.length > 0
      ? await db
          .select()
          .from(productVerticalAssignments)
          .where(sql`${productVerticalAssignments.productId} = ANY(ARRAY[${sql.join(productIds.map(id => sql`${id}`), sql`, `)}]::text[])`)
      : [];

    const productsWithVerticals = productList.map((product) => {
      const productAssignments = verticalAssignments.filter((va) => va.productId === product.id);
      return {
        ...product,
        price: product.price ? parseFloat(product.price) : 0,
        salePrice: product.salePrice ? parseFloat(product.salePrice) : null,
        verticals: productAssignments.map((va) => va.vertical),
        verticalAssignments: productAssignments.map((va) => ({
          vertical: va.vertical,
          vehicleTypes: va.vehicleTypes || [],
        })),
      };
    });

    if (vertical) {
      const filtered = productsWithVerticals.filter((p) =>
        p.verticals.includes(vertical)
      );
      return NextResponse.json({ products: filtered, total: filtered.length });
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return NextResponse.json({
      products: productsWithVerticals,
      total: countResult?.count || 0,
    });
  } catch (error) {
    console.error("Get products error:", error);
    return NextResponse.json({ products: [], total: 0 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      name,
      description,
      brand,
      sku,
      price,
      salePrice,
      externalUrl,
      images,
      categoryId,
      accessoryCategory,
      isFeatured,
      accessoryHomeFeatured,
      isActive,
      verticals,
      vehicleTypesByVertical,
    } = body;

    const [product] = await db
      .insert(products)
      .values({
        name,
        description,
        brand,
        sku,
        price: price.toString(),
        salePrice: salePrice ? salePrice.toString() : null,
        externalUrl,
        images: images || [],
        categoryId,
        accessoryCategory: accessoryCategory || null,
        isFeatured: isFeatured || false,
        accessoryHomeFeatured: accessoryHomeFeatured || false,
        isActive: isActive !== false,
      })
      .returning();

    if (verticals && verticals.length > 0) {
      await db.insert(productVerticalAssignments).values(
        verticals.map((vertical: string) => ({
          productId: product.id,
          vertical,
          vehicleTypes: vehicleTypesByVertical?.[vertical] || [],
        }))
      );
    }

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("Create product error:", error);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}
