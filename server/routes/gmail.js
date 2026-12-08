import { Router } from 'express';
import crypto from 'crypto';
import { google } from 'googleapis';
import User from '../models/User.js';
import { auth, superOnly } from '../middleware/auth.js';
import { createOAuthClient } from '../utils/gmail.js';

const r = Router();
const site = () => (process.env.SITE_URL || process.env.CLIENT_URL || 'https://khelatv.surge.sh').split(',')[0].trim().replace(/\/$/, '');
const hash = (v) => crypto.createHash('sha256').update(v).digest('hex');
const encrypt = (value) => {
  const key = Buffer.from(process.env.GMAIL_TOKEN_ENCRYPTION_KEY || '', 'base64');
  if (key.length !== 32) throw new Error('GMAIL_TOKEN_ENCRYPTION_KEY সেট করা নেই বা ভুল।');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return { refreshTokenEncrypted: encrypted.toString('base64'), refreshTokenIv: iv.toString('base64'), refreshTokenTag: cipher.getAuthTag().toString('base64') };
};
r.get('/status', auth, superOnly, async (req, res) => {
  const u = await User.findById(req.user._id).select('+gmailConnection.email +gmailConnection.connectedAt');
  res.json({ connected: !!u.gmailConnection?.email, email: u.gmailConnection?.email || '', connectedAt: u.gmailConnection?.connectedAt || null });
});
r.post('/connect', auth, superOnly, async (req, res) => {
  let oauth;
  try { oauth = createOAuthClient(); } catch (e) { return res.status(503).json({ message: e.message }); }
  const state = crypto.randomBytes(32).toString('hex');
  await User.updateOne({ _id: req.user._id }, { gmailOAuthStateHash: hash(state), gmailOAuthStateExpiresAt: new Date(Date.now() + 10 * 60 * 1000) });
  const url = oauth.generateAuthUrl({
    access_type: 'offline', prompt: 'consent', include_granted_scopes: true,
    scope: ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/gmail.send'],
    state,
  });
  res.json({ url });
});
r.get('/oauth/callback', async (req, res) => {
  const fail = (message) => res.redirect(site() + '/admin/users?gmail_error=' + encodeURIComponent(message));
  try {
    const { code, state, error } = req.query;
    if (error) return fail('Gmail সংযোগ বাতিল করা হয়েছে');
    if (!code || !state || typeof state !== 'string') return fail('OAuth তথ্য অসম্পূর্ণ');
    const user = await User.findOne({ gmailOAuthStateHash: hash(state), gmailOAuthStateExpiresAt: { $gt: new Date() } })
      .select('+gmailOAuthStateHash +gmailOAuthStateExpiresAt +gmailConnection.email +gmailConnection.refreshTokenEncrypted +gmailConnection.refreshTokenIv +gmailConnection.refreshTokenTag +gmailConnection.connectedAt');
    if (!user || user.role !== 'superadmin' || !user.active) return fail('অনুমোদনের অনুরোধটি মেয়াদোত্তীর্ণ বা অবৈধ');
    user.gmailOAuthStateHash = '';
    user.gmailOAuthStateExpiresAt = null;
    const oauth = createOAuthClient();
    const { tokens } = await oauth.getToken(String(code));
    oauth.setCredentials(tokens);
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth });
    const { data } = await oauth2.userinfo.get();
    const gmailEmail = String(data.email || '').toLowerCase();
    if (!data.verified_email || gmailEmail !== user.email.toLowerCase()) {
      await user.save();
      return fail('Google অ্যাকাউন্টের ইমেইল Super Admin লগইন ইমেইলের সঙ্গে মিলতে হবে');
    }
    if (tokens.refresh_token) {
      const keyData = encrypt(tokens.refresh_token);
      user.set('gmailConnection.refreshTokenEncrypted', keyData.refreshTokenEncrypted);
      user.set('gmailConnection.refreshTokenIv', keyData.refreshTokenIv);
      user.set('gmailConnection.refreshTokenTag', keyData.refreshTokenTag);
    } else if (!user.gmailConnection?.refreshTokenEncrypted) {
      await user.save();
      return fail('Google refresh token দেয়নি। আবার Connect Gmail চাপুন এবং অনুমতি দিন');
    }
    user.set('gmailConnection.email', gmailEmail);
    user.set('gmailConnection.connectedAt', new Date());
    await user.save();
    return res.redirect(site() + '/admin/users?gmail=connected');
  } catch (e) {
    console.error('[GMAIL OAUTH]', e);
    return fail('Gmail সংযোগ করা যায়নি। Render Environment ও Google OAuth সেটিংস পরীক্ষা করুন');
  }
});
export default r;
