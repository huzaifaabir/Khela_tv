# Khela.tv — Bangla Digital News Portal & CMS

React + Tailwind + Framer Motion (client) · Node/Express + MongoDB/Mongoose (server) · Firebase Authentication.

> **Honest status:** this code was written and syntax-checked (`node --check` on the server, esbuild parse on every client file) but it has **not been run end-to-end** — the build environment had no network, so dependencies could not be installed and no live MongoDB/Firebase was available. Expect to do a first-run smoke test and possibly fix small issues. Follow the checklist at the bottom.

## 1. Requirements
- Node.js **18.17+** (20 LTS recommended) and npm
- A MongoDB database (Atlas works)
- A Firebase project with **Authentication → Email/Password** enabled

## 2. Install
```bash
cd khela-tv
npm run install:all
```

## 3. Configure MongoDB
1. In Atlas → *Network Access*, allow your IP (or your server's IP).
2. `cp server/.env.example server/.env` and set `MONGODB_URI` with your DB user's password (URL-encode special characters; a `.` is fine).
3. **Security:** the Atlas password was shared in plain text in chat — rotate it in Atlas (*Database Access → Edit user*) before going live.

## 4. Configure Firebase
**Client (public web config):** `cp client/.env.example client/.env` — the web config values are already filled in for project `khela-tv-bcf1e`.

**Server (Admin SDK, private):**
1. Firebase Console → Project settings → *Service accounts* → **Generate new private key**.
2. Save the file as `server/config/serviceAccountKey.json` (git-ignored) — or put `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` in `server/.env`.
3. Firebase Console → Authentication → *Sign-in method* → enable **Email/Password**. Consider disabling public sign-ups (Authentication → Settings → User actions) so only Superadmin-created users exist.

## 5. Create the initial Superadmin
Passwords are never hard-coded. Set a strong one temporarily:
```bash
# in server/.env:  SUPERADMIN_EMAIL=odhikar.newsdesk@gmail.com   SUPERADMIN_PASSWORD=<choose-strong-password>
npm run seed:superadmin
```
This creates the Firebase user (email pre-verified), the MongoDB profile with role `superadmin`, and the 8 default categories. **Then delete `SUPERADMIN_PASSWORD` from `.env`.**

Optional demo articles (clearly labelled "ডেমো", flagged `isDemo`):
```bash
npm run seed:demo      # add
npm run remove:demo    # remove all demo articles later
```

## 6. Run (development)
```bash
npm run dev:server     # http://localhost:5000
npm run dev:client     # http://localhost:5173  (proxies /api and /uploads to :5000)
```
Admin panel: `http://localhost:5173/admin` (log in at `/login`).

## 7. Production build & deploy
```bash
npm run build          # outputs client/dist
NODE_ENV=production npm start
```
In production the Express server serves `client/dist`, injects Open Graph/Twitter/canonical tags into `/news/:slug`, and exposes `/sitemap.xml` and `/robots.txt`. Set in `server/.env`: `NODE_ENV=production`, `SITE_URL=https://khela.tv`, `CLIENT_URL=https://khela.tv`. Put it behind HTTPS (nginx/Caddy or a PaaS) and run with PM2/systemd. **Uploads are stored on local disk** (`server/uploads`) — persist/back up that folder (or mount a volume); ephemeral hosts (Heroku, etc.) will lose files.

## 8. Roles (enforced in the API, not just the UI)
| | Superadmin | Admin |
|---|---|---|
| Create/edit/delete news | all news | own news only |
| Mark Featured / Breaking | ✔ | ✘ |
| Categories, users, footer, social, editorial, site settings, ads | ✔ | ✘ |
A user whose email isn't in MongoDB gets 403 even with a valid Firebase login. Only `SUPERADMIN_EMAIL` with a *verified* Firebase email is auto-provisioned as Superadmin.

## 9. Features & notes
- Scheduling: a post with status *published* and a future `publishedAt` stays hidden until that time (no cron needed). Times stored in UTC, shown in Asia/Dhaka.
- Image upload: drag-drop, file picker, **Ctrl+V clipboard paste** (thumbnail area and inside the article editor). Images are resized to WebP (max 1600px) with a 480px thumbnail. Video: MP4/WEBM up to 100 MB (stored as-is; no poster frame is generated).
- Article HTML is sanitized server-side (`sanitize-html`; YouTube iframes only).
- Search is regex-based (works with Bengali) over title, subtitle, keywords, author, category, subcategory.
- Firebase Storage is **not** used; uploads go to the server disk.

**Known limitations:** inline article images have no per-image caption (only the thumbnail has one); Quill font-size uses small/normal/large/huge presets; no automated test suite; Firebase Analytics not wired.

## 10. First-run smoke-test checklist
1. `npm run install:all` succeeds; server logs "MongoDB connected".
2. `npm run seed:superadmin` → login at `/login`.
3. Create a category/subcategory; confirm the header nav updates.
4. Add news: paste an image with Ctrl+V, write rich text, publish, open the public URL.
5. Create an Admin user; log in as them and confirm `/admin/users` redirects and the API returns 403.
6. Toggle dark mode; check on a phone-width window.
