import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const searchParams = request.nextUrl.searchParams;
    const limit = Math.min(parseInt(searchParams.get("limit") || "5"), 10);

    // Get just the essential vehicle info
    const vehicleResult = await db.execute(sql`
      SELECT id, vertical, type
      FROM vehicles 
      WHERE id = ${id}
      LIMIT 1
    `);

    const vehicleRows = vehicleResult.rows || [];
    if (vehicleRows.length === 0) {
      return NextResponse.json(
        { error: "Vehicle not found" },
        { status: 404 }
      );
    }

    const vehicle = vehicleRows[0] as any;
    const vertical = (vehicle.vertical || 'rv').toLowerCase();
    const vehicleType = vehicle.type || '';

    // Query templates using raw SQL
    const templatesResult = await db.execute(sql`
      SELECT id, vertical, vehicle_type, question, question_key, 
             priority, requires_field, is_active
      FROM vehicle_question_templates
      WHERE vertical = ${vertical} AND is_active = true
      ORDER BY priority DESC
      LIMIT 50
    `);

    const allTemplates = (templatesResult.rows || []) as any[];

    // Filter: include templates with no vehicleType requirement OR matching vehicleType
    // Also filter out templates that require specific fields (simplified for now)
    const templates = allTemplates.filter(t => {
      const typeMatch = !t.vehicle_type || t.vehicle_type === '' || t.vehicle_type === vehicleType;
      const noFieldRequired = !t.requires_field || t.requires_field === '';
      return typeMatch && noFieldRequired;
    });

    const selectedQuestions = templates.slice(0, limit).map(q => ({
      questionKey: q.question_key,
      question: q.question,
      priority: q.priority,
    }));

    return NextResponse.json({
      vehicleId: id,
      vertical,
      questions: selectedQuestions,
    });
  } catch (error) {
    console.error("Get vehicle questions error:", error);
    return NextResponse.json(
      { error: "Failed to get questions" },
      { status: 500 }
    );
  }
}
