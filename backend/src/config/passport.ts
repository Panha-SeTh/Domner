import dotenv from 'dotenv';
dotenv.config();

import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import User from '../models/User';
import { notifyNewUser } from '../utils/telegram';
import { sendPremiumWelcomeEmail } from '../utils/email';
import { background } from '../utils/background';
import { FRONTEND_URL } from './urls';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
// The address this API is reached on. Google sends the user back here, so it
// must match a redirect URI registered in the Google Cloud Console.
const GOOGLE_CALLBACK_URL = process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/auth/google/callback';

if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        callbackURL: GOOGLE_CALLBACK_URL,
        scope: ['profile', 'email'],
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const googleId = profile.id;
          const email = profile.emails?.[0]?.value;
          const name = profile.displayName;
          const avatarUrl = profile.photos?.[0]?.value || null;

          if (!email) {
            return done(new Error('No email found from Google profile'), undefined);
          }

          // Check if user already linked via Google ID
          let user = await User.findByGoogleId(googleId);
          if (user) {
            if (!user.is_verified) {
              await User.markAsVerified(user.id);
              user.is_verified = true;
            }
            return done(null, user as any);
          }

          // Check if user exists with same email (link Google to existing account)
          user = await User.findByEmail(email);
          if (user) {
            // Google proves ownership of this email → link and auto-verify
            await User.linkGoogleId(user.id, googleId);
            if (!user.is_verified) {
              await User.markAsVerified(user.id);
            }
            user.is_verified = true;
            return done(null, user as any);
          }

          // Create new OAuth user
          const newUser = await User.createOAuthUser({
            name,
            email,
            googleId,
            avatarUrl: avatarUrl || undefined,
          });
          background('telegram notify new user', notifyNewUser(newUser.id, newUser.created_at, newUser.premium_until!));
          
          if (newUser.premium_until) {
            background('premium welcome email', sendPremiumWelcomeEmail(newUser.email, newUser.name));
          }
          
          return done(null, newUser as any);
        } catch (err) {
          return done(err as Error, undefined);
        }
      }
    )
  );
} else {
  console.warn('⚠️  [Passport] GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is missing in .env. Google OAuth is disabled.');
}

// Serialize user ID into session
passport.serializeUser((user: any, done) => {
  done(null, user.id);
});

// Deserialize user from session
passport.deserializeUser(async (id: number, done) => {
  try {
    const user = await User.findById(id);
    if (!user) {
      return done(new Error('User not found'), null);
    }
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

export default passport;
