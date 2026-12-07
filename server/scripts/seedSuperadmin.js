import 'dotenv/config';
import admin from '../config/firebase.js';
import User from '../models/User.js';
import { connectDB, ensureCategories } from './_common.js';

const email = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SUPERADMIN_PASSWORD;

if (!email) throw new Error('SUPERADMIN_EMAIL is required');

await connectDB();

let fb;
try {
  fb = await admin.auth().getUserByEmail(email);
  console.log('Firebase user exists');
} catch (error) {
  if (error?.code !== 'auth/user-not-found') {
    throw new Error(`Firebase lookup failed (${error?.code || 'unknown'}): ${error.message}`);
  }
  if (!password || password.length < 8) {
    throw new Error('SUPERADMIN_PASSWORD (min 8 chars) is required to create the Firebase user');
  }
  fb = await admin.auth().createUser({
    email,
    password,
    emailVerified: true,
    displayName: 'Super Admin',
  });
  console.log('Firebase user created');
}

if (!fb.emailVerified) {
  fb = await admin.auth().updateUser(fb.uid, { emailVerified: true });
  console.log('Firebase email marked verified by the trusted server-side seed operation');
}

await User.findOneAndUpdate(
  { email },
  {
    $set: {
      firebaseUid: fb.uid,
      email,
      username: 'superadmin',
      firstName: 'Super',
      lastName: 'Admin',
      role: 'superadmin',
      designation: 'প্রধান প্রশাসক',
      active: true,
    },
  },
  { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
);

await ensureCategories();
console.log('Superadmin ready:', email);
console.log('Remove SUPERADMIN_PASSWORD from server/.env after this command.');
process.exit(0);
