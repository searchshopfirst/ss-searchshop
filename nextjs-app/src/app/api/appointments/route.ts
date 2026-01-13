import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { appointments, dealers, vehicles } from "@/lib/db/schema";
import { auth } from "@/lib/auth/config";
import { eq, desc, and, gte, lte } from "drizzle-orm";
import { format } from "date-fns";

async function getServerSession() {
  return await auth();
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession();
    const body = await request.json();
    
    const customerName = body.customerName || body.name;
    const customerEmail = body.customerEmail || body.email;
    const customerPhone = body.customerPhone || body.phone;
    const customerNotes = body.customerNotes || body.notes;
    const appointmentDate = body.appointmentDate || body.date;
    const { dealerId, vehicleId, appointmentType, timeSlot } = body;

    if (!dealerId || !customerName || !customerEmail || !appointmentDate) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Verify dealer exists
    const dealer = await db
      .select({ id: dealers.id, name: dealers.name })
      .from(dealers)
      .where(eq(dealers.id, dealerId))
      .limit(1);

    if (!dealer.length) {
      return NextResponse.json(
        { error: "Dealer not found" },
        { status: 404 }
      );
    }

    const appointmentDateTime = new Date(appointmentDate);
    
    const startOfSlot = new Date(appointmentDateTime);
    const endOfSlot = new Date(appointmentDateTime);
    endOfSlot.setMinutes(endOfSlot.getMinutes() + 1);

    const existingAppointment = await db
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.dealerId, dealerId),
          gte(appointments.appointmentDate, startOfSlot),
          lte(appointments.appointmentDate, endOfSlot)
        )
      )
      .limit(1);

    if (existingAppointment.length > 0) {
      return NextResponse.json(
        { error: "This time slot is no longer available" },
        { status: 409 }
      );
    }

    const roomCode = generateRoomCode();
    const meetingLink = `https://meet.searchshop.com/room/${roomCode}`;

    const notesContent = customerNotes || (timeSlot ? `${appointmentType || 'video call'} - Time: ${timeSlot}` : 'Video call appointment');

    const [appointment] = await db
      .insert(appointments)
      .values({
        dealerId,
        vehicleId: vehicleId || null,
        userId: (session?.user as any)?.id || null,
        customerName,
        customerEmail,
        customerPhone: customerPhone || null,
        appointmentDate: appointmentDateTime,
        customerNotes: notesContent,
        meetingLink,
        status: "confirmed",
      })
      .returning();

    let vehicleInfo = null;
    if (vehicleId) {
      const vehicleResult = await db
        .select({ title: vehicles.title })
        .from(vehicles)
        .where(eq(vehicles.id, vehicleId))
        .limit(1);
      vehicleInfo = vehicleResult[0] || null;
    }

    return NextResponse.json({ 
      success: true,
      message: "Appointment booked successfully",
      appointment,
      meetingLink,
      dealer: {
        name: dealer[0].name,
      },
      vehicle: vehicleInfo,
      formattedDate: format(appointmentDateTime, "EEEE, MMMM d, yyyy"),
      formattedTime: format(appointmentDateTime, "h:mm a"),
    });
  } catch (error) {
    console.error("Appointment error:", error);
    return NextResponse.json(
      { error: "Failed to schedule appointment" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const userId = (session.user as any).id;
    
    // Get user's appointments
    const userAppointments = await db
      .select({
        id: appointments.id,
        dealerId: appointments.dealerId,
        vehicleId: appointments.vehicleId,
        appointmentDate: appointments.appointmentDate,
        status: appointments.status,
        customerNotes: appointments.customerNotes,
        createdAt: appointments.createdAt,
        dealerName: dealers.name,
        dealerCity: dealers.city,
        dealerState: dealers.state,
      })
      .from(appointments)
      .leftJoin(dealers, eq(appointments.dealerId, dealers.id))
      .where(eq(appointments.userId, userId))
      .orderBy(desc(appointments.appointmentDate))
      .limit(50);

    return NextResponse.json({ appointments: userAppointments });
  } catch (error) {
    console.error("Get appointments error:", error);
    return NextResponse.json(
      { error: "Failed to fetch appointments" },
      { status: 500 }
    );
  }
}

function generateRoomCode(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let code = "";
  for (let i = 0; i < 3; i++) {
    if (i > 0) code += "-";
    for (let j = 0; j < 4; j++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
  }
  return code;
}
