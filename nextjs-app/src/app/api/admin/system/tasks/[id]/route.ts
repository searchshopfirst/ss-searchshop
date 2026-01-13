import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { devOptimizationTasks } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    
    const updateData: Record<string, any> = {
      ...body,
      updatedAt: new Date(),
    };
    
    if (body.status === "completed") {
      updateData.completedAt = new Date();
    } else if (body.status === "pending" || body.status === "in_progress") {
      updateData.completedAt = null;
    }
    
    const [task] = await db
      .update(devOptimizationTasks)
      .set(updateData)
      .where(eq(devOptimizationTasks.id, id))
      .returning();
    
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    
    return NextResponse.json(task);
  } catch (error) {
    console.error("Error updating dev task:", error);
    return NextResponse.json({ error: "Failed to update task" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const [task] = await db
      .delete(devOptimizationTasks)
      .where(eq(devOptimizationTasks.id, id))
      .returning();
    
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting dev task:", error);
    return NextResponse.json({ error: "Failed to delete task" }, { status: 500 });
  }
}
