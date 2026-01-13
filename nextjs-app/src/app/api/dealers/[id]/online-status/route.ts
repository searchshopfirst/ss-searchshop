import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: dealerId } = await params;
  
  return NextResponse.json({
    dealerId,
    isOnline: false,
    lastSeen: null,
  });
}
