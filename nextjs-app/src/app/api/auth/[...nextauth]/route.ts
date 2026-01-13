import NextAuth from 'next-auth';
import { authOptions } from '@/lib/auth/config';
import { NextRequest } from 'next/server';

const handler = NextAuth(authOptions);

async function wrappedPOST(req: NextRequest, context: any) {
  const response = await handler(req, context);
  return response;
}

export { handler as GET, wrappedPOST as POST };
