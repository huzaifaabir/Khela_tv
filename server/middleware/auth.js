import admin from '../config/firebase.js';
import User from '../models/User.js';
export async function auth(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) return res.status(401).json({ message: 'লগইন প্রয়োজন' });
    const decoded = await admin.auth().verifyIdToken(h.slice(7));
    let user = await User.findOne({ firebaseUid: decoded.uid });
    const su = process.env.SUPERADMIN_EMAIL?.toLowerCase();
    // Bootstrap: only the env-configured email, and only with a verified Firebase email.
    if (!user && su && decoded.email?.toLowerCase() === su && decoded.email_verified) {
      user = await User.create({ firebaseUid: decoded.uid, email: su, username: 'superadmin', firstName: 'Super', lastName: 'Admin', role: 'superadmin', designation: 'প্রধান প্রশাসক' });
    }
    if (!user) return res.status(403).json({ message: 'এই অ্যাকাউন্টের প্রবেশাধিকার নেই' });
    if (!user.active) return res.status(403).json({ message: 'অ্যাকাউন্টটি নিষ্ক্রিয়' });
    req.user = user;
    next();
  } catch (e) {
    res.status(401).json({ message: 'অবৈধ বা মেয়াদোত্তীর্ণ সেশন' });
  }
}
export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : res.status(403).json({ message: 'এই কাজের অনুমতি নেই' });
export const superOnly = requireRole('superadmin');
