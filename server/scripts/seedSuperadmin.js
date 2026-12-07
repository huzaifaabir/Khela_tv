// Usage: SUPERADMIN_PASSWORD='...' npm run seed:superadmin   (or set it in .env)
import admin from '../config/firebase.js';
import User from '../models/User.js';
import { connectDB, ensureCategories } from './_common.js';

const email = process.env.SUPERADMIN_EMAIL?.toLowerCase();
const password = process.env.SUPERADMIN_PASSWORD;
if (!email) throw new Error('SUPERADMIN_EMAIL is required');
await connectDB();
let fb;
try { fb = await admin.auth().getUserByEmail(email); console.log('Firebase user exists'); }
catch {
  if (!password || password.length < 8) throw new Error('SUPERADMIN_PASSWORD (min 8 chars) is required to create the Firebase user');
  fb = await admin.auth().createUser({ email, password, emailVerified: true, displayName: 'Super Admin' });
  console.log('Firebase user created');
}
if (!fb.emailVerified) await admin.auth().updateUser(fb.uid, { emailVerified: true });
await User.findOneAndUpdate({ email }, { firebaseUid: fb.uid, email, username: 'superadmin', firstName: 'Super', lastName: 'Admin', role: 'superadmin', designation: 'প্রধান প্রশাসক', active: true }, { upsert: true, new: true });
await ensureCategories();
console.log('Superadmin ready:', email, '— now remove SUPERADMIN_PASSWORD from your .env');
process.exit(0);
