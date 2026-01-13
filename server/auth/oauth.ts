import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
// @ts-ignore - passport-apple doesn't have types
import { Strategy as AppleStrategy } from "passport-apple";
import { storage } from "../storage";
import type { Express } from "express";

// Configure Passport serialization
passport.serializeUser((user: any, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id: string, done) => {
  try {
    const user = await storage.getUser(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// Google OAuth Strategy
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: "/api/auth/google/callback",
        scope: ["profile", "email"],
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value;
          
          if (!email) {
            return done(new Error("No email found from Google"), undefined);
          }

          // Check if user exists by email or Google ID
          let user = await storage.getUserByEmail(email);
          
          if (user) {
            // User exists - link Google ID if not already linked
            if (!user.googleId) {
              user = await storage.updateUser(user.id, {
                googleId: profile.id,
                firstName: user.firstName || profile.name?.givenName || null,
                lastName: user.lastName || profile.name?.familyName || null,
                profileImageUrl: user.profileImageUrl || profile.photos?.[0]?.value || null,
              });
            }
          } else {
            // New user - create account with Google
            const username = email.split('@')[0] + '_' + Math.random().toString(36).substring(7);
            user = await storage.createUser({
              username,
              email,
              password: null, // No password for OAuth users
              googleId: profile.id,
              firstName: profile.name?.givenName || null,
              lastName: profile.name?.familyName || null,
              profileImageUrl: profile.photos?.[0]?.value || null,
            });
          }

          // Update last login
          await storage.updateUser(user.id, { lastLoginAt: new Date() });
          
          return done(null, user);
        } catch (error) {
          return done(error as Error, undefined);
        }
      }
    )
  );
}

// Apple OAuth Strategy
if (process.env.APPLE_CLIENT_ID && process.env.APPLE_TEAM_ID && process.env.APPLE_KEY_ID && process.env.APPLE_PRIVATE_KEY) {
  passport.use(
    new AppleStrategy(
      {
        clientID: process.env.APPLE_CLIENT_ID,
        teamID: process.env.APPLE_TEAM_ID,
        keyID: process.env.APPLE_KEY_ID,
        privateKeyString: process.env.APPLE_PRIVATE_KEY,
        callbackURL: "/api/auth/apple/callback",
        scope: ["email", "name"],
      },
      async (accessToken: string, refreshToken: string, idToken: any, profile: any, done: any) => {
        try {
          const email = profile.email;
          
          if (!email) {
            return done(new Error("No email found from Apple"), undefined);
          }

          // Check if user exists by email or Apple ID
          let user = await storage.getUserByEmail(email);
          
          if (user) {
            // User exists - link Apple ID if not already linked
            if (!user.appleId) {
              user = await storage.updateUser(user.id, {
                appleId: profile.sub,
                firstName: user.firstName || profile.name?.firstName || null,
                lastName: user.lastName || profile.name?.lastName || null,
              });
            }
          } else {
            // New user - create account with Apple
            const username = email.split('@')[0] + '_' + Math.random().toString(36).substring(7);
            user = await storage.createUser({
              username,
              email,
              password: null, // No password for OAuth users
              appleId: profile.sub,
              firstName: profile.name?.firstName || null,
              lastName: profile.name?.lastName || null,
            });
          }

          // Update last login
          await storage.updateUser(user.id, { lastLoginAt: new Date() });
          
          return done(null, user);
        } catch (error) {
          return done(error as Error, undefined);
        }
      }
    )
  );
}

// Initialize Passport middleware
export function initializeOAuth(app: Express) {
  app.use(passport.initialize());
  app.use(passport.session());
}

// OAuth route handlers
export function registerOAuthRoutes(app: Express) {
  // Google OAuth routes
  app.get(
    "/api/auth/google",
    passport.authenticate("google", { scope: ["profile", "email"] })
  );

  app.get(
    "/api/auth/google/callback",
    passport.authenticate("google", { failureRedirect: "/?auth=failed" }),
    (req, res) => {
      res.redirect("/?auth=success");
    }
  );

  // Apple OAuth routes
  app.get(
    "/api/auth/apple",
    passport.authenticate("apple", { scope: ["email", "name"] })
  );

  app.get(
    "/api/auth/apple/callback",
    passport.authenticate("apple", { failureRedirect: "/?auth=failed" }),
    (req, res) => {
      res.redirect("/?auth=success");
    }
  );
}
