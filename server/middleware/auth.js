import admin from '../config/firebase.js';
import User from '../models/User.js';

export async function auth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'লগইন প্রয়োজন' });
  }

  // Fail clearly when the Admin SDK was not initialized from server credentials.
  if (!admin.apps.length) {
    console.error('[AUTH CONFIG] Firebase Admin is not initialized. Check server/config/serviceAccountKey.json and FIREBASE_SERVICE_ACCOUNT_PATH.');
    return res.status(503).json({
      message: 'সার্ভারের Firebase Admin credentials সেট করা নেই। server/config/serviceAccountKey.json পরীক্ষা করুন।',
    });
  }

  const token = header.slice(7).trim();
  if (!token || token.length > 8192 || /\\s/.test(token)) {
    return res.status(401).json({ message: 'লগইন টোকেন সঠিক নয়' });
  }

  try {
    // Check revocation and Firebase account-disabled status on every protected request.
    const decoded = await admin.auth().verifyIdToken(token, true);
    let user = await User.findOne({ firebaseUid: decoded.uid });
    const superadminEmail = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();

    // Bootstrap only the explicitly configured, verified superadmin account.
    if (!user && superadminEmail && decoded.email?.toLowerCase() === superadminEmail && decoded.email_verified) {
      user = await User.create({
        firebaseUid: decoded.uid,
        email: superadminEmail,
        username: 'superadmin',
        firstName: 'Super',
        lastName: 'Admin',
        role: 'superadmin',
        designation: 'প্রধান প্রশাসক',
      });
    }

    if (!user) {
      return res.status(403).json({ message: 'এই Firebase অ্যাকাউন্টের অ্যাডমিন প্রবেশাধিকার নেই। SUPERADMIN_EMAIL মিলিয়ে দেখুন অথবা সুপারঅ্যাডমিনের মাধ্যমে অ্যাকাউন্ট তৈরি করুন।' });
    }

    if (!user.active) {
      return res.status(403).json({ message: 'অ্যাকাউন্টটি নিষ্ক্রিয়' });
    }

    req.user = user;
    return next();
  } catch (error) {
    // Keep detailed diagnostics in the server terminal, not in the public response.
    console.error('[AUTH ERROR]', error);
    if (error?.code === 11000) {
      return res.status(403).json({
        message: 'এই ইমেইল দিয়ে আগে থেকেই একটি অ্যাকাউন্ট আছে, কিন্তু Firebase UID মেলেনি। বিদ্যমান অ্যাডমিন অ্যাকাউন্ট যাচাই করুন।',
      });
    }
    return res.status(401).json({ message: 'Firebase session যাচাই করা যায়নি। Firebase Admin service account ও project ID পরীক্ষা করুন।' });
  }
}

export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : res.status(403).json({ message: 'এই কাজের অনুমতি নেই' });

export const superOnly = requireRole('superadmin');
export const adminOnly = requireRole('superadmin', 'admin');
