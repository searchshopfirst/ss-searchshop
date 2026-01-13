# OAuth Setup Instructions

This application supports hybrid authentication with Google OAuth and Apple OAuth alongside traditional username/password authentication. This guide will help you set up the OAuth integrations.

## Features

- **Auto-Account Linking**: When users sign in with Google or Apple using the same email as their existing username/password account, the accounts are automatically merged
- **Flexible Sign-In**: Users can sign in using any linked method (username/password, Google, or Apple)
- **Profile Enrichment**: OAuth providers automatically populate user profiles with first name, last name, and profile images
- **Secure Session Management**: All authentication methods use the same secure session system

## Required Environment Variables

Add these environment variables to your Replit Secrets:

### For Google OAuth:
- `GOOGLE_CLIENT_ID` - Your Google OAuth Client ID
- `GOOGLE_CLIENT_SECRET` - Your Google OAuth Client Secret

### For Apple OAuth:
- `APPLE_CLIENT_ID` - Your Apple Service ID (e.g., com.yourapp.signin)
- `APPLE_TEAM_ID` - Your Apple Team ID (10 characters)
- `APPLE_KEY_ID` - Your Apple Key ID (10 characters)
- `APPLE_PRIVATE_KEY` - Your Apple Private Key (entire .p8 file contents)

## Google OAuth Setup

1. **Go to Google Cloud Console**: https://console.cloud.google.com/

2. **Create a New Project** (or select an existing one):
   - Click "Select a project" → "New Project"
   - Enter project name (e.g., "Searchshop OAuth")
   - Click "Create"

3. **Enable Google+ API**:
   - Navigate to "APIs & Services" → "Library"
   - Search for "Google+ API"
   - Click "Enable"

4. **Configure OAuth Consent Screen**:
   - Go to "APIs & Services" → "OAuth consent screen"
   - Select "External" user type
   - Fill in required fields:
     - App name: "Searchshop"
     - User support email: your email
     - Developer contact: your email
   - Add scopes: `email`, `profile`
   - Click "Save and Continue"

5. **Create OAuth Credentials**:
   - Go to "APIs & Services" → "Credentials"
   - Click "Create Credentials" → "OAuth client ID"
   - Application type: "Web application"
   - Name: "Searchshop Web Client"
   - Authorized redirect URIs:
     - For development: `http://localhost:5000/api/auth/google/callback`
     - For production: `https://your-repl-name.replit.app/api/auth/google/callback`
   - Click "Create"
   - Copy your **Client ID** and **Client Secret**

6. **Add to Replit Secrets**:
   - In your Repl, go to Tools → Secrets
   - Add secret: `GOOGLE_CLIENT_ID` = `<your-client-id>`
   - Add secret: `GOOGLE_CLIENT_SECRET` = `<your-client-secret>`

## Apple OAuth Setup

⚠️ **Note**: Apple OAuth requires an Apple Developer account ($99/year)

1. **Enroll in Apple Developer Program**: https://developer.apple.com/programs/

2. **Register an App ID**:
   - Go to: https://developer.apple.com/account/resources/identifiers/list
   - Click the "+" button to create a new identifier
   - Select "App IDs" → Continue
   - Select type "App" → Continue
   - Fill in:
     - Description: "Searchshop App"
     - Bundle ID: `com.yourcompany.searchshop` (use your own domain)
     - Capabilities: Enable "Sign In with Apple"
   - Click "Continue" → "Register"

3. **Create a Services ID**:
   - Go to: https://developer.apple.com/account/resources/identifiers/list/serviceId
   - Click the "+" button
   - Select "Services IDs" → Continue
   - Fill in:
     - Description: "Searchshop Web Authentication"
     - Identifier: `com.yourcompany.searchshop.signin`
   - Click "Continue" → "Register"
   - Click on your new Services ID to configure it
   - Enable "Sign In with Apple"
   - Click "Configure"
   - Primary App ID: Select your App ID from step 2
   - Domains and Subdomains: `your-repl-name.replit.app` (or your custom domain)
   - Return URLs:
     - For development: `http://localhost:5000/api/auth/apple/callback`
     - For production: `https://your-repl-name.replit.app/api/auth/apple/callback`
   - Click "Done" → "Continue" → "Save"

4. **Create a Key for Sign In with Apple**:
   - Go to: https://developer.apple.com/account/resources/authkeys/list
   - Click the "+" button
   - Enter Key Name: "Searchshop Sign In Key"
   - Enable "Sign In with Apple"
   - Click "Configure"
   - Select your Primary App ID
   - Click "Save" → "Continue" → "Register"
   - **Download the .p8 key file** (you can only download it once!)
   - Note your **Key ID** (10 characters)

5. **Get Your Team ID**:
   - Go to: https://developer.apple.com/account
   - Find your **Team ID** in the upper right (10 characters)

6. **Add to Replit Secrets**:
   - In your Repl, go to Tools → Secrets
   - Add secret: `APPLE_CLIENT_ID` = `com.yourcompany.searchshop.signin` (your Services ID)
   - Add secret: `APPLE_TEAM_ID` = `<your-10-character-team-id>`
   - Add secret: `APPLE_KEY_ID` = `<your-10-character-key-id>`
   - Add secret: `APPLE_PRIVATE_KEY` = `<entire-contents-of-p8-file>`
     - Open the .p8 file in a text editor
     - Copy everything including the BEGIN and END lines
     - Paste into Replit secret value

## Testing OAuth

1. **Restart your Repl** after adding all secrets

2. **Test Google Sign-In**:
   - Open your app
   - Click the user icon in the header
   - Click "Sign in with Google"
   - You should be redirected to Google
   - After authorization, you'll be redirected back and logged in

3. **Test Apple Sign-In**:
   - Click "Sign in with Apple"
   - You should be redirected to Apple
   - After authorization, you'll be redirected back and logged in

4. **Test Account Linking**:
   - Create a traditional account with email `test@example.com`
   - Log out
   - Sign in with Google using the same email `test@example.com`
   - Your accounts should be automatically linked!
   - You can now sign in with either method

## Troubleshooting

### "Redirect URI mismatch" error (Google)
- Check that your redirect URI in Google Console exactly matches your app URL
- For Replit: `https://your-repl-name.replit.app/api/auth/google/callback`
- Make sure there are no trailing slashes

### "invalid_client" error (Apple)
- Verify all 4 Apple secrets are correctly set
- Make sure the .p8 private key includes the BEGIN and END lines
- Double-check Team ID and Key ID are exactly 10 characters

### OAuth buttons don't appear
- Check browser console for errors
- Verify all required environment variables are set
- Restart the Repl after adding secrets

### Accounts not linking
- Verify emails match exactly between traditional and OAuth accounts
- Check server logs for any database errors
- Ensure email is provided by the OAuth provider

## Security Notes

- OAuth secrets are sensitive - never commit them to version control
- Use Replit Secrets for all OAuth credentials
- The callback URLs must use HTTPS in production (Replit provides this automatically)
- Session cookies are HTTP-only and secure in production
- All passwords are bcrypt-hashed
- OAuth tokens are never stored - only user profile information

## Development vs Production

### Development (localhost:5000)
- Callback URLs use `http://localhost:5000`
- Add these to your OAuth provider configurations
- Useful for local testing

### Production (Replit)
- Callback URLs use `https://your-repl-name.replit.app`
- Update OAuth provider configurations when deploying
- Consider using a custom domain for a professional URL

## Custom Domain Setup

If you have a custom domain:

1. Update Google OAuth redirect URI to: `https://yourdomain.com/api/auth/google/callback`
2. Update Apple OAuth domain and return URL to match your domain
3. Configure your custom domain in Replit
4. Restart your Repl

## Support

For issues or questions:
- Check the browser console for client-side errors
- Check server logs for backend errors
- Verify all environment variables are set correctly
- Review OAuth provider documentation:
  - Google: https://developers.google.com/identity/protocols/oauth2
  - Apple: https://developer.apple.com/sign-in-with-apple/
