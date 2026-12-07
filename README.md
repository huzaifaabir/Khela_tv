# Khela.tv — Bangla Digital News Portal & CMS

React + Tailwind + Framer Motion (client) · Node/Express + MongoDB/Mongoose (server) · Firebase Authentication.

> **Status:** The project has not yet been verified end-to-end against the user's live MongoDB and Firebase services. Complete the first-run smoke test below before production use.

## 1. Requirements
- Node.js **18.17+** (20 LTS recommended) and npm
- A MongoDB database (Atlas works)
- A Firebase project with **Authentication → Email/Password** enabled

## 2. Install
```bash
npm run install:all
```

## 3. Configure MongoDB
1. In Atlas → *Network Access*, allow your current IP (or your server's fixed IP).
2. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` with your database user's credentials (URL-encode reserved characters in the password).
3. Keep database credentials private. If any credential was previously shared or committed, rotate it before production use.

## 4. Configure Firebase
**Client (web config):** Copy `client/.env.example` to `client/.env` and fill in the Firebase Web App values from Firebase Console → Project settings → General.

**Server (Admin SDK, private):**
1. Firebase Console → Project settings → *Service accounts* → **Generate new private key**.
2. Save the file as `server/config/serviceAccountKey.json` (git-ignored), or configure `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` in `server/.env`.
3. Set `FIREBASE_PROJECT_ID` to the same project as the service-account key and the client Firebase app.
4. Enable Authentication → Sign-in method → **Email/Password**. Disable public sign-ups if only the superadmin should create admin accounts.

## 5. Create the initial Superadmin
The current configured superadmin email is `huzaifaabir8@gmail.com`. It is set in `server/.env.example` as a starting value; confirm it is the intended Firebase Authentication email in your private `server/.env`.

If the Firebase user already exists, the seed script finds it by email and marks it verified through the trusted Admin SDK. If it does not exist, set a temporary strong password in `server/.env`:
```env
SUPERADMIN_PASSWORD=use-a-strong-temporary-password
```
Then run from the project root:
```bash
npm run seed:superadmin
```
The script provisions the Firebase account and MongoDB superadmin profile and ensures the default categories exist. Remove `SUPERADMIN_PASSWORD` from `server/.env` after the command. If the account already exists, its Firebase password is not changed by this script.

## 6. Run locally
Open two terminals from the project root:
```bash
npm run dev:server
npm run dev:client
```
- Backend: http://localhost:5000
- Frontend: http://localhost:5173
- Admin: http://localhost:5173/admin

## 7. Production build & deploy
```bash
npm run build
NODE_ENV=production npm start
```
Set production `CLIENT_URL` and `SITE_URL` to the real HTTPS domain. Put the server behind HTTPS. Uploads are stored on local disk under `server/uploads`; persist and back up this directory or mount durable storage.

## 8. Roles
| Capability | Superadmin | Admin |
|---|---:|---:|
| Create/edit/delete news | All news | Own news only |
| Mark Featured / Breaking | Yes | No |
| Manage categories, users, settings, ads | Yes | No |

A valid Firebase login alone does not grant admin access. The MongoDB user profile and role are also required. The configured superadmin is provisioned by the server-side seed script.

## 9. Features & notes
- Scheduled posts use UTC timestamps and are displayed in Asia/Dhaka.
- Image uploads are converted to WebP with a thumbnail; MP4/WEBM videos are stored as uploaded.
- Article HTML is sanitized server-side; YouTube embeds are supported.
- Search covers titles, subtitles, keywords, authors, categories and subcategories.
- Firebase Storage is not used; uploads are stored on the server disk.

## 10. First-run smoke test
1. Install dependencies and confirm the server logs **MongoDB connected**.
2. Run `npm run seed:superadmin` and sign in at `/login`.
3. Create a category and a news draft; verify both in the admin panel.
4. Publish a test article and open its public URL.
5. Create a normal admin account and confirm it cannot access superadmin-only pages.
6. Check the layout at desktop and mobile widths.
