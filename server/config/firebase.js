import 'dotenv/config';
import admin from 'firebase-admin';
import fs from 'fs';

if (!admin.apps.length) {
  let credential;
  const p = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

  if (p && fs.existsSync(p)) {
    const serviceAccount = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (process.env.FIREBASE_PROJECT_ID && serviceAccount.project_id !== process.env.FIREBASE_PROJECT_ID) {
      throw new Error('Firebase project mismatch: FIREBASE_PROJECT_ID does not match the service account project_id.');
    }
    credential = admin.credential.cert(serviceAccount);
  } else if (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    credential = admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    });
  } else {
    console.warn('WARNING: Firebase Admin credentials missing. Authenticated routes will fail.');
  }

  if (credential) admin.initializeApp({ credential });
}

export default admin;
