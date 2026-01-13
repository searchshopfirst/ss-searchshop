import { NextResponse } from "next/server";

export async function POST() {
  try {
    const response = NextResponse.json({ success: true, message: "Logged out successfully" });
    
    // Delete app-session with matching options from login
    response.cookies.set('app-session', '', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
      maxAge: 0,
      expires: new Date(0),
    });
    
    // Delete NextAuth cookies
    const nextAuthCookies = [
      'next-auth.session-token',
      'next-auth.csrf-token',
      'next-auth.callback-url',
      '__Secure-next-auth.session-token',
      '__Secure-next-auth.csrf-token',
      '__Secure-next-auth.callback-url',
    ];
    
    for (const cookieName of nextAuthCookies) {
      response.cookies.set(cookieName, '', {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
        expires: new Date(0),
      });
    }
    
    return response;
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json({ success: true, message: "Logged out" });
  }
}

export async function GET() {
  return POST();
}
