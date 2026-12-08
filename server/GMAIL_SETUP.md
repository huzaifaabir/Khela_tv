# Khela TV per-Super-Admin Gmail invitations

## Render environment variables

Add these values to the Render service `Khela_tv` Environment. Keep the client secret and encryption key private; never commit real values to GitHub.

- `GMAIL_CLIENT_ID`: OAuth 2.0 Client ID from Google Cloud.
- `GMAIL_CLIENT_SECRET`: matching OAuth 2.0 Client Secret.
- `GMAIL_REDIRECT_URI`: `https://khela-tv.onrender.com/api/gmail/oauth/callback`
- `GMAIL_TOKEN_ENCRYPTION_KEY`: a Base64-encoded 32-byte random key.

Generate the encryption key locally in CMD:

```cmd
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Set `SITE_URL` and `CLIENT_URL` to the active public frontend origin, e.g. `https://khelatv.surge.sh`.

## Google Cloud OAuth setup

1. Open Google Cloud Console and select/create the Khela TV project.
2. Enable **Gmail API**.
3. Configure the OAuth consent screen with the app name **Khela TV** and add the Super Admin Gmail addresses as test users while the app is in Testing.
4. Create an OAuth Client ID of type **Web application**.
5. Add this exact Authorized redirect URI:
   `https://khela-tv.onrender.com/api/gmail/oauth/callback`
6. Copy the Client ID and Client Secret into Render Environment using the variable names above.
7. Redeploy the Render service.

The app requests `gmail.send` plus basic email identity scopes. Gmail is only connected when the Google account email exactly matches the currently logged-in Super Admin email. Each Super Admin connects their own account separately from **Admin > ইউজার ও অ্যাক্সেস > নিজের Gmail সংযুক্ত করুন**.

Google may show an unverified-app warning or require OAuth verification because Gmail sending is a sensitive scope. In Testing mode, only configured test users can connect, and Google test-mode refresh tokens may expire after seven days. For reliable production use, complete Google's OAuth verification/publishing requirements. Do not ask users to share Gmail passwords or App Passwords.

## Invitation flow

- Super Admin creates an invitation; the email is sent from that Super Admin's connected Gmail.
- The recipient gets a one-time link valid for 48 hours.
- The recipient sets a password on the Khela TV site. Only then are Firebase Auth and the active MongoDB user created.
- Invitations can be resent or revoked from the Users page.
- Passwords are not editable from the admin panel. Users can use the existing Firebase password-reset flow.
- OAuth refresh tokens are encrypted in MongoDB using AES-256-GCM and the Render-only encryption key.
