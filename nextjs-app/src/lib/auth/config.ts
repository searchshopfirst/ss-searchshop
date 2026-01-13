import { getServerSession } from 'next-auth';
import type { NextAuthOptions, Session } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import { headers, cookies } from 'next/headers';
import { jwtVerify } from 'jose';

// Validate NEXTAUTH_SECRET is set - required for JWT verification
const secretValue = process.env.NEXTAUTH_SECRET;
if (!secretValue && process.env.NODE_ENV === 'production') {
  throw new Error('NEXTAUTH_SECRET environment variable is required in production');
}
const SECRET = new TextEncoder().encode(
  secretValue || 'dev-only-secret-not-for-production'
);

// Debug Google OAuth configuration
console.log('[Auth Config] GOOGLE_CLIENT_ID exists:', !!process.env.GOOGLE_CLIENT_ID);
console.log('[Auth Config] GOOGLE_CLIENT_SECRET exists:', !!process.env.GOOGLE_CLIENT_SECRET);
console.log('[Auth Config] GOOGLE_CLIENT_ID length:', process.env.GOOGLE_CLIENT_ID?.length);
console.log('[Auth Config] NEXTAUTH_URL:', process.env.NEXTAUTH_URL);

export const authOptions: NextAuthOptions = {
  debug: true,
  providers: [
    CredentialsProvider({
      id: 'credentials',
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        console.log('[Auth] =========== AUTHORIZE CALLED ===========');
        console.log('[Auth] authorize called with email:', credentials?.email);
        if (!credentials?.email || !credentials?.password) {
          console.log('[Auth] Missing credentials');
          return null;
        }

        try {
          const { db } = await import('@/lib/db');
          const { users } = await import('@/lib/db/schema');
          const { eq } = await import('drizzle-orm');
          const bcrypt = await import('bcrypt');

          const { ilike } = await import('drizzle-orm');
          const user = await db.query.users.findFirst({
            where: ilike(users.email, credentials.email as string),
          });

          console.log('[Auth] User found:', user ? user.email : 'null');

          if (!user || !user.password) {
            console.log('[Auth] No user or no password');
            return null;
          }

          const isValid = await bcrypt.compare(
            credentials.password as string,
            user.password
          );
          console.log('[Auth] Password valid:', isValid);
          
          if (!isValid) {
            return null;
          }

          const result = {
            id: user.id,
            email: user.email,
            name: user.username || user.displayName || user.firstName,
            role: user.role,
            dealerId: user.dealerId,
          };
          console.log('[Auth] Returning user:', result.email, 'role:', result.role);
          return result;
        } catch (error) {
          console.error('[Auth] Error:', error);
          return null;
        }
      },
    }),
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
  ],
  pages: {
    signIn: '/',
    error: '/',
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60,
  },
  cookies: {
    sessionToken: {
      name: process.env.NODE_ENV === 'production' 
        ? '__Secure-next-auth.session-token'
        : 'next-auth.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
    callbackUrl: {
      name: process.env.NODE_ENV === 'production'
        ? '__Secure-next-auth.callback-url'
        : 'next-auth.callback-url',
      options: {
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
    csrfToken: {
      name: process.env.NODE_ENV === 'production'
        ? '__Host-next-auth.csrf-token'
        : 'next-auth.csrf-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.dealerId = (user as any).dealerId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        (session.user as any).role = token.role;
        (session.user as any).dealerId = token.dealerId;
      }
      return session;
    },
    async signIn({ user, account }) {
      if (account?.provider === 'google') {
        try {
          const { db } = await import('@/lib/db');
          const { users } = await import('@/lib/db/schema');
          const { eq } = await import('drizzle-orm');

          const existingUser = await db.query.users.findFirst({
            where: eq(users.email, user.email!),
          });

          if (!existingUser) {
            await db.insert(users).values({
              email: user.email!,
              googleId: user.id,
              firstName: user.name?.split(' ')[0],
              lastName: user.name?.split(' ').slice(1).join(' '),
              profileImageUrl: user.image,
              role: 'consumer',
            });
          } else if (!existingUser.googleId) {
            await db
              .update(users)
              .set({ googleId: user.id })
              .where(eq(users.id, existingUser.id));
          }
        } catch (error) {
          console.error('Google auth DB error:', error);
        }
      }
      return true;
    },
  },
};

export async function auth(): Promise<Session | null> {
  // First try NextAuth session
  const session = await getServerSession(authOptions);
  if (session?.user) {
    console.log('[auth] Found NextAuth session for:', (session.user as any).email);
    return session;
  }
  
  // Fall back to app-session cookie or Authorization header
  try {
    // Check app-session cookie first
    const cookieStore = await cookies();
    const appSessionCookie = cookieStore.get('app-session');
    
    console.log('[auth] No NextAuth session, checking app-session cookie:', !!appSessionCookie?.value);
    
    if (appSessionCookie?.value) {
      const { payload } = await jwtVerify(appSessionCookie.value, SECRET);
      
      if (payload && payload.id) {
        console.log('[auth] Valid app-session cookie for:', payload.email, 'role:', payload.role);
        return {
          user: {
            id: payload.id as string,
            email: payload.email as string,
            name: payload.name as string,
            role: payload.role as string,
            dealerId: payload.dealerId as string | null,
          },
          expires: new Date((payload.exp || 0) * 1000).toISOString(),
        } as Session;
      }
    }
    
    // Then check Authorization header
    const headersList = await headers();
    const authHeader = headersList.get('authorization');
    
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      
      const { payload } = await jwtVerify(token, SECRET);
      
      if (payload && payload.id) {
        console.log('[auth] Valid Bearer token for:', payload.email, 'role:', payload.role);
        return {
          user: {
            id: payload.id as string,
            email: payload.email as string,
            name: payload.name as string,
            role: payload.role as string,
            dealerId: payload.dealerId as string | null,
          },
          expires: new Date((payload.exp || 0) * 1000).toISOString(),
        } as Session;
      }
    }
    
    console.log('[auth] No valid session found');
  } catch (error) {
    // JWT verification failed, return null
    console.log('[auth] JWT verification failed:', error);
  }
  
  return null;
}

export async function requireAuth() {
  const session = await auth();
  if (!session?.user) {
    throw new Error('Not authenticated');
  }
  return session;
}
