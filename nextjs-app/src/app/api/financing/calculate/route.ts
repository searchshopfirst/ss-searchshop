import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { price, downPayment, term, interestRate } = body;

    const principal = (price || 100000) - (downPayment || 10000);
    const monthlyRate = (interestRate || 6.5) / 100 / 12;
    const months = term || 120;
    const monthlyPayment = principal * (monthlyRate * Math.pow(1 + monthlyRate, months)) / (Math.pow(1 + monthlyRate, months) - 1);

    return NextResponse.json({
      price,
      downPayment,
      principal,
      term: months,
      interestRate: interestRate || 6.5,
      monthlyPayment: Math.round(monthlyPayment * 100) / 100,
      totalPayment: Math.round(monthlyPayment * months * 100) / 100,
      totalInterest: Math.round((monthlyPayment * months - principal) * 100) / 100
    });
  } catch (error) {
    console.error("Financing calculate error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
