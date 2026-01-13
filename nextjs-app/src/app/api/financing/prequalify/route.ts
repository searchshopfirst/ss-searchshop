import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { creditScore, income, downPayment, vehiclePrice } = body;

    const approved = (creditScore || 700) >= 600;
    const maxLoan = approved ? Math.min((income || 60000) * 4, (vehiclePrice || 100000) - (downPayment || 10000)) : 0;

    return NextResponse.json({
      approved,
      maxLoanAmount: maxLoan,
      estimatedRate: approved ? (creditScore >= 750 ? 5.9 : creditScore >= 700 ? 6.9 : 8.9) : null,
      message: approved ? "Pre-qualified for financing" : "Unable to pre-qualify at this time"
    });
  } catch (error) {
    console.error("Financing prequalify error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
