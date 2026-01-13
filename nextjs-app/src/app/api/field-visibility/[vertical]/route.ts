import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fieldVisibility } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;

    const visibilitySettings = await db.select().from(fieldVisibility).where(eq(fieldVisibility.vertical, vertical));

    const defaultFields = [
      { name: "make", label: "Make", visible: true, position: 1 },
      { name: "model", label: "Model", visible: true, position: 2 },
      { name: "year", label: "Year", visible: true, position: 3 },
      { name: "price", label: "Price", visible: true, position: 4 },
      { name: "mileage", label: "Mileage", visible: vertical !== "boat", position: 5 }
    ];

    if (visibilitySettings.length > 0) {
      const fields = visibilitySettings.map(s => ({
        name: s.fieldName,
        label: s.fieldName.replace(/([A-Z])/g, " $1").replace(/^./, str => str.toUpperCase()),
        visible: s.isVisible,
        position: s.displayOrder || 0
      }));
      return NextResponse.json({ vertical, fields });
    }

    return NextResponse.json({ vertical, fields: defaultFields });
  } catch (error) {
    console.error("Field visibility error:", error);
    return NextResponse.json({ vertical: (await params).vertical, fields: [] });
  }
}
