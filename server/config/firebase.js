import admin from 'firebase-admin';
import fs from 'fs';
if (!admin.apps.length) {
  let credential;
  const p = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (p && fs.existsSync(p)) credential = admin.credential.cert(JSON.parse(fs.readFileSync(p, 'utf8')));
  else if (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY)
    credential = admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    });
  else console.warn('WARNING: Firebase Admin credentials missing. Authenticated routes will fail.');
  if (credential) admin.initializeApp({ credential });
}
export default admin;
