import { Router } from 'express';
import crypto from 'crypto';
import admin from '../config/firebase.js';
import User from '../models/User.js';
import Invitation from '../models/Invitation.js';

const r = Router();
const hash = (v) => crypto.createHash('sha256').update(v).digest('hex');
const safe = (v, n) => String(v || '').replace(/[<>]/g, '').trim().slice(0, n);
r.get('/:token', async (req, res) => {
  const token = String(req.params.token || '');
  if (!/^[a-f0-9]{64}$/.test(token)) return res.status(404).json({ message: 'Invitation লিংকটি সঠিক নয়' });
  const invite = await Invitation.findOne({ tokenHash: hash(token), expiresAt: { $gt: new Date() } }).select('+tokenHash');
  if (!invite) return res.status(404).json({ message: 'Invitation লিংকটি মেয়াদোত্তীর্ণ বা ইতিমধ্যে ব্যবহার করা হয়েছে' });
  res.json({ email: invite.email, firstName: invite.firstName, role: invite.role, expiresAt: invite.expiresAt });
});
r.post('/accept', async (req, res) => {
  const token = String(req.body.token || '');
  const password = String(req.body.password || '');
  if (!/^[a-f0-9]{64}$/.test(token)) return res.status(400).json({ message: 'Invitation লিংকটি সঠিক নয়' });
  if (password.length < 8 || password.length > 128) return res.status(400).json({ message: 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে' });
  const invite = await Invitation.findOne({ tokenHash: hash(token), expiresAt: { $gt: new Date() } }).select('+tokenHash');
  if (!invite) return res.status(400).json({ message: 'Invitation লিংকটি মেয়াদোত্তীর্ণ বা ইতিমধ্যে ব্যবহার করা হয়েছে' });
  if (await User.exists({ $or: [{ email: invite.email }, { username: invite.username }] })) return res.status(409).json({ message: 'এই ইমেইল বা ইউজারনেম দিয়ে অ্যাকাউন্ট আগে থেকেই আছে' });
  let fb;
  let createdUser;
  try {
    fb = await admin.auth().createUser({ email: invite.email, password, displayName: (invite.firstName + ' ' + invite.lastName).trim(), emailVerified: true, disabled: false });
    createdUser = await User.create({
      firebaseUid: fb.uid, email: invite.email, username: safe(invite.username, 30),
      firstName: safe(invite.firstName, 60), lastName: safe(invite.lastName, 60),
      role: invite.role, designation: safe(invite.designation, 100), active: true,
    });
    await invite.deleteOne();
    res.status(201).json({ ok: true, message: 'অ্যাকাউন্ট সক্রিয় হয়েছে। এখন লগইন করতে পারবেন।' });
  } catch (e) {
    if (createdUser?._id) await User.deleteOne({ _id: createdUser._id }).catch(() => {});
    if (fb?.uid) await admin.auth().deleteUser(fb.uid).catch(() => {});
    if (e.code === 'auth/email-already-exists') return res.status(409).json({ message: 'এই ইমেইল দিয়ে Firebase-এ অ্যাকাউন্ট আগে থেকেই আছে' });
    console.error('[INVITATION ACCEPT]', e);
    res.status(400).json({ message: 'অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।' });
  }
});
export default r;
