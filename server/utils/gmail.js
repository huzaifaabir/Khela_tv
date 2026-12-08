import crypto from 'crypto';
import { google } from 'googleapis';

const redirectUri = () => process.env.GMAIL_REDIRECT_URI || 'https://khela-tv.onrender.com/api/gmail/oauth/callback';
export function createOAuthClient() {
  const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET } = process.env;
  if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET) throw new Error('Gmail OAuth সেটআপ করা হয়নি। Render Environment-এ GMAIL_CLIENT_ID ও GMAIL_CLIENT_SECRET যোগ করুন।');
  return new google.auth.OAuth2(GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, redirectUri());
}
function decryptToken(connection) {
  const key = Buffer.from(process.env.GMAIL_TOKEN_ENCRYPTION_KEY || '', 'base64');
  if (key.length !== 32) throw new Error('GMAIL_TOKEN_ENCRYPTION_KEY অবশ্যই 32-byte Base64 key হতে হবে।');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(connection.refreshTokenIv, 'base64'));
  decipher.setAuthTag(Buffer.from(connection.refreshTokenTag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(connection.refreshTokenEncrypted, 'base64')), decipher.final()]).toString('utf8');
}
export async function sendGmail(user, to, subject, html) {
  const u = user.gmailConnection?.refreshTokenEncrypted ? user : await user.constructor.findById(user._id)
    .select('+gmailConnection.email +gmailConnection.refreshTokenEncrypted +gmailConnection.refreshTokenIv +gmailConnection.refreshTokenTag');
  const c = u?.gmailConnection;
  if (!c?.refreshTokenEncrypted || !c.email) throw new Error('Invitation পাঠানোর আগে নিজের Gmail সংযুক্ত করুন।');
  if (c.email.toLowerCase() !== u.email.toLowerCase()) throw new Error('সংযুক্ত Gmail ও Super Admin-এর লগইন ইমেইল এক নয়।');
  const oauth = createOAuthClient();
  oauth.setCredentials({ refresh_token: decryptToken(c) });
  const gmail = google.gmail({ version: 'v1', auth: oauth });
  const encodedSubject = '=?UTF-8?B?' + Buffer.from(subject, 'utf8').toString('base64') + '?=';
  const message = [
    'To: ' + to,
    'From: ' + c.email,
    'Subject: ' + encodedSubject,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(html, 'utf8').toString('base64'),
  ].join('\r\n');
  await gmail.users.messages.send({ userId: 'me', requestBody: { raw: Buffer.from(message).toString('base64url') } });
}
export { redirectUri };
