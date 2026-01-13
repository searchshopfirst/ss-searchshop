import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { products, productCategories, productVerticalAssignments } from "@/lib/db/schema";
import { auth } from "@/lib/auth";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const [product] = await db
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
      .leftJoin(productCategories, eq(products.categoryId, productCategories.id))
      .where(eq(products.id, id))
      .limit(1);

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const verticalAssignments = await db
      .select()
      .from(productVerticalAssignments)
      .where(eq(productVerticalAssignments.productId, id));

    return NextResponse.json({
      product: {
        ...product,
        price: product.price ? parseFloat(product.price) : 0,
        salePrice: product.salePrice ? parseFloat(product.salePrice) : null,
        verticals: verticalAssignments.map((va) => va.vertical),
        verticalAssignments: verticalAssignments.map((va) => ({
          vertical: va.vertical,
          vehicleTypes: va.vehicleTypes || [],
        })),
      },
    });
  } catch (error) {
    console.error("Get product error:", error);
    return NextResponse.json({ error: "Failed to get product" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const { verticals, vehicleTypesByVertical, ...productData } = body;

    const updateData: any = { updatedAt: new Date() };
    if (productData.name !== undefined) updateData.name = productData.name;
    if (productData.description !== undefined) updateData.description = productData.description;
    if (productData.brand !== undefined) updateData.brand = productData.brand;
    if (productData.sku !== undefined) updateData.sku = productData.sku;
    if (productData.price !== undefined) updateData.price = productData.price.toString();
    if (productData.salePrice !== undefined) updateData.salePrice = productData.salePrice ? productData.salePrice.toString() : null;
    if (productData.externalUrl !== undefined) updateData.externalUrl = productData.externalUrl;
    if (productData.images !== undefined) updateData.images = productData.images;
    if (productData.categoryId !== undefined) updateData.categoryId = productData.categoryId;
    if (productData.accessoryCategory !== undefined) updateData.accessoryCategory = productData.accessoryCategory || null;
    if (productData.isFeatured !== undefined) updateData.isFeatured = productData.isFeatured;
    if (productData.accessoryHomeFeatured !== undefined) updateData.accessoryHomeFeatured = productData.accessoryHomeFeatured;
    if (productData.mainHomeFeatured !== undefined) updateData.mainHomeFeatured = productData.mainHomeFeatured;
    if (productData.isActive !== undefined) updateData.isActive = productData.isActive;

    const [product] = await db
      .update(products)
      .set(updateData)
      .where(eq(products.id, id))
      .returning();

    if (verticals !== undefined) {
      await db
        .delete(productVerticalAssignments)
        .where(eq(productVerticalAssignments.productId, id));

      if (verticals.length > 0) {
        await db.insert(productVerticalAssignments).values(
          verticals.map((vertical: string) => ({
            productId: id,
            vertical,
            vehicleTypes: vehicleTypesByVertical?.[vertical] || [],
          }))
        );
      }
    }

    return NextResponse.json({ product });
  } catch (error) {
    console.error("Update product error:", error);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    await db.delete(products).where(eq(products.id, id));
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete product error:", error);
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
