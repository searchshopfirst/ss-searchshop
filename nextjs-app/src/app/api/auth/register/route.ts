import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcrypt";
import { sendWelcomeEmail } from "@/lib/services/email";

export async function POST(request: NextRequest) {
  try {
    const { name, email, password } = await request.json();

    // Validate input
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    // Check if user already exists
    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existingUser.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 400 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user with "consumer" role (valid role from schema)
    const newUser = await db
      .insert(users)
      .values({
        username: name || null,
        email,
        password: hashedPassword,
        role: "consumer",
      })
      .returning({ id: users.id, email: users.email, username: users.username });

    // Send welcome email (non-blocking)
    const userName = name || email.split("@")[0];
    sendWelcomeEmail(email, userName).catch((err) => {
      console.error("Failed to send welcome email:", err);
    });

    return NextResponse.json({
      message: "Account created successfully",
      user: { id: newUser[0].id, email: newUser[0].email },
    });
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 }
    );
  }
}
