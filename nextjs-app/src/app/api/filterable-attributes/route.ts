import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fieldVisibility } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical") || "rv";

    const visibilitySettings = await db.select().from(fieldVisibility).where(eq(fieldVisibility.vertical, vertical));

    const defaultAttributes = [
      { name: "make", label: "Make", type: "select", filterable: true },
      { name: "model", label: "Model", type: "select", filterable: true },
      { name: "year", label: "Year", type: "range", filterable: true },
      { name: "price", label: "Price", type: "range", filterable: true },
      { name: "mileage", label: "Mileage", type: "range", filterable: vertical !== "boat" },
      { name: "type", label: "Type", type: "select", filterable: true },
      { name: "condition", label: "Condition", type: "select", filterable: true },
      { name: "fuelType", label: "Fuel Type", type: "select", filterable: true },
    ];

    return NextResponse.json({ vertical, attributes: defaultAttributes });
  } catch (error) {
    console.error("Filterable attributes error:", error);
    return NextResponse.json({ vertical: "rv", attributes: [] });
  }
}
