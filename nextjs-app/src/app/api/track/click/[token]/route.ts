import { NextResponse } from "next/server";

// Email click tracking - stub implementation
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    
    console.log("Email click tracked:", token);

    return NextResponse.redirect(new URL("/", request.url));
  } catch (error) {
    console.error("Click tracking error:", error);
    return NextResponse.redirect(new URL("/", request.url));
  }
}
