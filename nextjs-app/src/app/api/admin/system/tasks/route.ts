import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { devOptimizationTasks, insertDevOptimizationTaskSchema } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  try {
    const tasks = await db
      .select()
      .from(devOptimizationTasks)
      .orderBy(desc(devOptimizationTasks.priority), devOptimizationTasks.createdAt);
    
    return NextResponse.json(tasks);
  } catch (error) {
    console.error("Error fetching dev tasks:", error);
    return NextResponse.json({ error: "Failed to fetch tasks" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = insertDevOptimizationTaskSchema.parse(body);
    
    const [task] = await db
      .insert(devOptimizationTasks)
      .values(validated)
      .returning();
    
    return NextResponse.json(task);
  } catch (error) {
    console.error("Error creating dev task:", error);
    return NextResponse.json({ error: "Failed to create task" }, { status: 500 });
  }
}
