import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealerAvailability, appointments } from "@/lib/db/schema";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { parse, format, addMinutes, isBefore, isEqual } from "date-fns";

interface TimeSlot {
  time: string;
  available: boolean;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: dealerId } = await params;
    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get("date");

    if (!dateStr) {
      return NextResponse.json(
        { error: "Date parameter is required" },
        { status: 400 }
      );
    }

    const requestedDate = new Date(dateStr);
    const dayOfWeek = requestedDate.getDay();

    const availability = await db
      .select()
      .from(dealerAvailability)
      .where(
        and(
          eq(dealerAvailability.dealerId, dealerId),
          eq(dealerAvailability.dayOfWeek, dayOfWeek),
          eq(dealerAvailability.isActive, true)
        )
      )
      .limit(1);

    if (!availability.length) {
      const defaultSlots = generateDefaultSlots("09:00", "17:00", 30);
      return NextResponse.json({ slots: defaultSlots });
    }

    const scheduleConfig = availability[0];
    const { startTime, endTime, slotDurationMinutes } = scheduleConfig;

    const startOfDay = new Date(requestedDate);
    startOfDay.setHours(0, 0, 0, 0);
    
    const endOfDay = new Date(requestedDate);
    endOfDay.setHours(23, 59, 59, 999);

    const existingAppointments = await db
      .select({
        appointmentDate: appointments.appointmentDate,
      })
      .from(appointments)
      .where(
        and(
          eq(appointments.dealerId, dealerId),
          gte(appointments.appointmentDate, startOfDay),
          lte(appointments.appointmentDate, endOfDay),
          sql`${appointments.status} NOT IN ('cancelled')`
        )
      );

    const bookedTimes = new Set(
      existingAppointments.map((apt) =>
        format(new Date(apt.appointmentDate), "HH:mm")
      )
    );

    const slots: TimeSlot[] = [];
    let currentTime = parse(startTime, "HH:mm", requestedDate);
    const endTimeDate = parse(endTime, "HH:mm", requestedDate);

    while (isBefore(currentTime, endTimeDate) || isEqual(currentTime, endTimeDate)) {
      const timeStr = format(currentTime, "HH:mm");
      const slotEndTime = addMinutes(currentTime, slotDurationMinutes);
      
      if (isBefore(slotEndTime, endTimeDate) || isEqual(slotEndTime, endTimeDate)) {
        slots.push({
          time: timeStr,
          available: !bookedTimes.has(timeStr),
        });
      }
      
      currentTime = addMinutes(currentTime, slotDurationMinutes);
    }

    return NextResponse.json({ slots });
  } catch (error) {
    console.error("Error fetching available slots:", error);
    return NextResponse.json(
      { error: "Failed to fetch available slots" },
      { status: 500 }
    );
  }
}

function generateDefaultSlots(
  startTime: string,
  endTime: string,
  durationMinutes: number
): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const baseDate = new Date();
  let currentTime = parse(startTime, "HH:mm", baseDate);
  const endTimeDate = parse(endTime, "HH:mm", baseDate);

  while (isBefore(currentTime, endTimeDate)) {
    slots.push({
      time: format(currentTime, "HH:mm"),
      available: true,
    });
    currentTime = addMinutes(currentTime, durationMinutes);
  }

  return slots;
}
