import type { Express, Request, Response } from "express";
import { db } from "../db";
import { appointments, dealerAvailability, dealers, vehicles, users } from "@shared/schema";
import { eq, and, gte, lte, sql, desc } from "drizzle-orm";
import { z } from "zod";

function generateJitsiMeetLink(roomId: string): string {
  return `https://meet.jit.si/SearchShop-${roomId}`;
}

function generateRoomId(dealerId: string, appointmentId: string): string {
  const timestamp = Date.now().toString(36);
  return `${dealerId.slice(0, 8)}-${appointmentId.slice(0, 8)}-${timestamp}`;
}

const bookAppointmentSchema = z.object({
  dealerId: z.string(),
  vehicleId: z.string().optional(),
  customerName: z.string().min(1),
  customerEmail: z.string().email(),
  customerPhone: z.string().optional(),
  appointmentDate: z.string(),
  durationMinutes: z.number().default(30),
  timezone: z.string().default("America/New_York"),
  customerNotes: z.string().optional(),
});

export function registerAppointmentRoutes(app: Express) {
  app.get("/api/dealers/:dealerId/availability", async (req: Request, res: Response) => {
    try {
      const { dealerId } = req.params;
      
      const availability = await db
        .select()
        .from(dealerAvailability)
        .where(and(
          eq(dealerAvailability.dealerId, dealerId),
          eq(dealerAvailability.isActive, true)
        ))
        .orderBy(dealerAvailability.dayOfWeek);
      
      res.json({ availability });
    } catch (error) {
      console.error("[Appointments] Get availability error:", error);
      res.status(500).json({ error: "Failed to get availability" });
    }
  });

  app.post("/api/dealers/:dealerId/availability", async (req: Request, res: Response) => {
    try {
      const { dealerId } = req.params;
      const { dayOfWeek, startTime, endTime, slotDurationMinutes = 30 } = req.body;
      
      const [newAvailability] = await db
        .insert(dealerAvailability)
        .values({
          dealerId,
          dayOfWeek,
          startTime,
          endTime,
          slotDurationMinutes,
        })
        .returning();
      
      res.json(newAvailability);
    } catch (error) {
      console.error("[Appointments] Set availability error:", error);
      res.status(500).json({ error: "Failed to set availability" });
    }
  });

  app.get("/api/dealers/:dealerId/available-slots", async (req: Request, res: Response) => {
    try {
      const { dealerId } = req.params;
      const { date } = req.query;
      
      if (!date || typeof date !== "string") {
        return res.status(400).json({ error: "Date parameter required" });
      }
      
      const targetDate = new Date(date);
      const dayOfWeek = targetDate.getDay();
      
      const availability = await db
        .select()
        .from(dealerAvailability)
        .where(and(
          eq(dealerAvailability.dealerId, dealerId),
          eq(dealerAvailability.dayOfWeek, dayOfWeek),
          eq(dealerAvailability.isActive, true)
        ))
        .limit(1);
      
      if (availability.length === 0) {
        return res.json({ slots: [], message: "No availability on this day" });
      }
      
      const { startTime, endTime, slotDurationMinutes } = availability[0];
      
      const startOfDay = new Date(targetDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(targetDate);
      endOfDay.setHours(23, 59, 59, 999);
      
      const existingAppointments = await db
        .select()
        .from(appointments)
        .where(and(
          eq(appointments.dealerId, dealerId),
          gte(appointments.appointmentDate, startOfDay),
          lte(appointments.appointmentDate, endOfDay),
          sql`${appointments.status} NOT IN ('cancelled', 'no_show')`
        ));
      
      const bookedSlots = new Set(
        existingAppointments.map(apt => 
          new Date(apt.appointmentDate).toTimeString().slice(0, 5)
        )
      );
      
      const slots: Array<{ time: string; available: boolean }> = [];
      const [startHour, startMinute] = startTime.split(":").map(Number);
      const [endHour, endMinute] = endTime.split(":").map(Number);
      
      let currentMinutes = startHour * 60 + startMinute;
      const endMinutes = endHour * 60 + endMinute;
      
      while (currentMinutes < endMinutes) {
        const hour = Math.floor(currentMinutes / 60);
        const minute = currentMinutes % 60;
        const timeStr = `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
        
        slots.push({
          time: timeStr,
          available: !bookedSlots.has(timeStr),
        });
        
        currentMinutes += slotDurationMinutes;
      }
      
      res.json({ slots });
    } catch (error) {
      console.error("[Appointments] Get available slots error:", error);
      res.status(500).json({ error: "Failed to get available slots" });
    }
  });

  app.post("/api/appointments", async (req: Request, res: Response) => {
    try {
      const parsed = bookAppointmentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid appointment data", details: parsed.error.errors });
      }
      
      const data = parsed.data;
      const appointmentDate = new Date(data.appointmentDate);
      
      const tempId = `temp-${Date.now()}`;
      const meetingRoomId = generateRoomId(data.dealerId, tempId);
      const meetingLink = generateJitsiMeetLink(meetingRoomId);
      
      const [newAppointment] = await db
        .insert(appointments)
        .values({
          dealerId: data.dealerId,
          vehicleId: data.vehicleId,
          customerName: data.customerName,
          customerEmail: data.customerEmail,
          customerPhone: data.customerPhone,
          userId: req.session?.userId,
          appointmentDate,
          durationMinutes: data.durationMinutes,
          timezone: data.timezone,
          meetingLink,
          meetingRoomId,
          customerNotes: data.customerNotes,
          status: "pending",
        })
        .returning();
      
      const dealerInfo = await db
        .select({ name: dealers.name, email: dealers.email })
        .from(dealers)
        .where(eq(dealers.id, data.dealerId))
        .limit(1);
      
      res.json({
        appointment: newAppointment,
        meetingLink,
        dealerName: dealerInfo[0]?.name,
      });
    } catch (error) {
      console.error("[Appointments] Book appointment error:", error);
      res.status(500).json({ error: "Failed to book appointment" });
    }
  });

  app.get("/api/appointments/:id", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      const [appointment] = await db
        .select()
        .from(appointments)
        .where(eq(appointments.id, id));
      
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }
      
      res.json(appointment);
    } catch (error) {
      console.error("[Appointments] Get appointment error:", error);
      res.status(500).json({ error: "Failed to get appointment" });
    }
  });

  app.patch("/api/appointments/:id", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { status, dealerNotes } = req.body;
      
      const [updated] = await db
        .update(appointments)
        .set({
          ...(status && { status }),
          ...(dealerNotes && { dealerNotes }),
          updatedAt: new Date(),
        })
        .where(eq(appointments.id, id))
        .returning();
      
      res.json(updated);
    } catch (error) {
      console.error("[Appointments] Update appointment error:", error);
      res.status(500).json({ error: "Failed to update appointment" });
    }
  });

  app.get("/api/dealers/:dealerId/appointments", async (req: Request, res: Response) => {
    try {
      const { dealerId } = req.params;
      const { status, upcoming } = req.query;
      
      const conditions = [eq(appointments.dealerId, dealerId)];
      
      if (status && typeof status === "string") {
        conditions.push(eq(appointments.status, status as any));
      }
      
      if (upcoming === "true") {
        conditions.push(gte(appointments.appointmentDate, new Date()));
      }
      
      const results = await db
        .select()
        .from(appointments)
        .where(and(...conditions))
        .orderBy(desc(appointments.appointmentDate));
      
      res.json({ appointments: results });
    } catch (error) {
      console.error("[Appointments] Get dealer appointments error:", error);
      res.status(500).json({ error: "Failed to get appointments" });
    }
  });

  app.get("/api/user/appointments", async (req: Request, res: Response) => {
    try {
      const userId = req.session?.userId;
      const { email } = req.query;
      
      if (!userId && !email) {
        return res.status(400).json({ error: "User ID or email required" });
      }
      
      let results;
      if (userId) {
        results = await db
          .select()
          .from(appointments)
          .where(eq(appointments.userId, userId))
          .orderBy(desc(appointments.appointmentDate));
      } else if (email && typeof email === "string") {
        results = await db
          .select()
          .from(appointments)
          .where(eq(appointments.customerEmail, email))
          .orderBy(desc(appointments.appointmentDate));
      }
      
      res.json({ appointments: results || [] });
    } catch (error) {
      console.error("[Appointments] Get user appointments error:", error);
      res.status(500).json({ error: "Failed to get appointments" });
    }
  });
}
