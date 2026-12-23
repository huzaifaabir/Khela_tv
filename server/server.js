import 'dotenv/config';
import 'express-async-errors';
import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import connectDB from './config/db.js';
import './config/firebase.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';
import News from './models/News.js';
import Category from './models/Category.js';
import { getSettings } from './utils/settings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const prod = process.env.NODE_ENV === 'production';
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  next();
});
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://apis.google.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://fonts.maateen.me'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://fonts.maateen.me', 'https://ik.imagekit.io', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      mediaSrc: ["'self'", 'blob:', 'https:'],
      frameSrc: ['https://www.youtube.com', 'https://www.youtube-nocookie.com', 'https://www.facebook.com', 'https://web.facebook.com', 'https://accounts.google.com', 'https://*.firebaseapp.com'],
      connectSrc: ["'self'", 'https://*.googleapis.com', 'https://*.firebaseapp.com', 'https://ik.imagekit.io'],
      objectSrc: ["'none'"],
    },
  },
}));
app.use(cors({ origin: (process.env.CLIENT_URL || '').split(',').map((s) => s.trim()).filter(Boolean), credentials: false }));
app.use(compression());
if (!prod) app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false, message: { message: 'অনেক বেশি অনুরোধ করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' } }));
app.use('/api/admin', rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false, message: { message: 'Admin API-তে অনুরোধের সীমা অতিক্রম হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' } }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { maxAge: '30d', immutable: true }));

app.get('/health', (_req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({ status: databaseReady ? 'ok' : 'degraded', database: databaseReady ? 'connected' : 'disconnected' });
});


const connectorLoginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
app.post('/api/connector/session', connectorLoginLimiter, async (req, res) => {
  const apiKey = process.env.VITE_FIREBASE_API_KEY;
  const email = String(req.body.email || '').trim();
  const password = String(req.body.password || '');
  if (!apiKey) return res.status(503).json({ message: 'Firebase Web API key server environment-এ সেট করা নেই।' });
  if (!email || !password) return res.status(400).json({ message: 'Email ও password আবশ্যক।' });
  try {
    const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.idToken) {
      const code = String(data.error?.message || 'UNKNOWN');
      const messages = {
        EMAIL_NOT_FOUND: 'এই email দিয়ে Firebase account পাওয়া যায়নি।',
        INVALID_PASSWORD: 'Firebase password সঠিক নয়।',
        USER_DISABLED: 'এই Firebase account নিষ্ক্রিয়।',
        INVALID_LOGIN_CREDENTIALS: 'Email অথবা password সঠিক নয়।',
        API_KEY_INVALID: 'Khela.tv Render-এ Firebase Web API key ভুল বা মেয়াদোত্তীর্ণ।',
        OPERATION_NOT_ALLOWED: 'Firebase Email/Password sign-in চালু নেই।',
        TOO_MANY_ATTEMPTS_TRY_LATER: 'অনেকবার login চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
        PROJECT_NOT_FOUND: 'Firebase project পাওয়া যায়নি।'
      };
      const status = code === 'API_KEY_INVALID' || code === 'PROJECT_NOT_FOUND' ? 503 : 401;
      return res.status(status).json({ message: messages[code] || ('Firebase authentication failed: ' + code), code });
    }
    res.set('Cache-Control', 'no-store').json({ idToken: data.idToken, email: data.email, expiresIn: data.expiresIn });
  } catch (error) {
    res.status(503).json({ message: 'Firebase login service-এ সংযোগ করা যায়নি।' });
  }
});

app.use('/api', publicRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', (_q, res) => res.status(404).json({ message: 'API পাওয়া যায়নি' }));

app.get('/robots.txt', (req, res) => { const site = `${req.protocol}://${req.get('host')}`; res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /login\nSitemap: ${site}/sitemap.xml\n`); });
app.get('/sitemap.xml', async (req, res) => {
  const site = `${req.protocol}://${req.get('host')}`;
  const [news, cats] = await Promise.all([
    News.find({ status: 'published', publishedAt: { $lte: new Date() } }).select('slug updatedAt').sort({ publishedAt: -1 }).limit(5000).lean(),
    Category.find({ active: true }).select('slug').lean(),
  ]);
  const u = (loc, d) => `<url><loc>${esc(loc)}</loc>${d ? `<lastmod>${new Date(d).toISOString()}</lastmod>` : ''}</url>`;
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${u(site + '/')}${cats.map((c) => u(`${site}/category/${encodeURIComponent(c.slug)}`)).join('')}${news.map((n) => u(`${site}/news/${encodeURIComponent(n.slug)}`, n.updatedAt)).join('')}</urlset>`);
});

// Production: serve React build + inject SEO/OG tags for article URLs (crawlers don't run JS).
const dist = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(path.join(dist, 'index.html'))) {
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  app.use(express.static(dist, {
    index: false,
    maxAge: '7d',
    setHeaders(res, filePath) {
      const relativePath = path.relative(dist, filePath);
      const isHashedAsset = relativePath.split(path.sep)[0] === 'assets';
      if (isHashedAsset) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (path.extname(filePath) === '.html') {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=604800');
      }
    },
  }));
  app.get('/news/:slug', async (req, res, next) => {
    try {
      const n = await News.findOne({ slug: req.params.slug, status: 'published', publishedAt: { $lte: new Date() } }).select('title subtitle excerpt media slug publishedAt authorName').lean();
      if (!n) return res.set('Cache-Control', 'no-cache, must-revalidate').type('html').send(html.replace('<!--SEO_TAGS-->', ''));
      const s = await getSettings();
      const pageOrigin = `${req.protocol}://${req.get('host')}`;
      const absoluteUrl = (value) => {
        try { return new URL(value || '/logo.png', pageOrigin).toString(); }
        catch { return `${pageOrigin}/logo.png`; }
      };
      const image = n.media?.type === 'image' ? n.media.url : s.site.ogImage || '/logo.png';
      const img = absoluteUrl(image);
      const t = esc(n.title), d = esc(n.subtitle || n.excerpt), link = `${pageOrigin}/news/${encodeURIComponent(n.slug)}`;
      const tags = `<title>${t} | ${esc(s.site.siteName)}</title><meta name="description" content="${d}"><link rel="canonical" href="${link}"><meta property="og:type" content="article"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:image" content="${esc(img)}"><meta property="og:image:secure_url" content="${esc(img)}"><meta property="og:image:alt" content="${t}"><meta property="og:url" content="${link}"><meta property="og:site_name" content="${esc(s.site.siteName)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:image" content="${esc(img)}">`;
      res.set('Cache-Control', 'no-cache, must-revalidate').type('html').send(html.replace('<!--SEO_TAGS-->', tags));
    } catch (e) { next(e); }
  });
  app.get('*', (_q, res) => res.set('Cache-Control', 'no-cache, must-revalidate').type('html').send(html.replace('<!--SEO_TAGS-->', '')));
}

app.use((err, _req, res, _next) => {
  if (err.code === 11000) return res.status(409).json({ message: 'এই নাম/স্লাগ ইতিমধ্যে ব্যবহৃত হয়েছে' });
  if (err.name === 'MulterError' || err.status === 400) return res.status(400).json({ message: err.message });
  if (err.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(', ') });
  if (err.message?.startsWith('শুধু')) return res.status(400).json({ message: err.message });
  console.error(err);
  res.status(err.status || 500).json({ message: prod ? 'সার্ভারে সমস্যা হয়েছে' : err.message });
});

const port = process.env.PORT || 5000;
connectDB().then(() => {
  // Expire breaking labels in MongoDB, even when nobody visits the public website.
  const expireBreaking = () => News.updateMany(
    { isBreaking: true, breakingUntil: { $lte: new Date() } },
    { $set: { isBreaking: false, breakingUntil: null } },
  ).catch((e) => console.error('[BREAKING EXPIRY]', e.message));
  expireBreaking();
  const breakingExpiryTimer = setInterval(expireBreaking, 60 * 1000);
  breakingExpiryTimer.unref();
  const purgeTrash = () => News.deleteMany({ deletedAt: { $ne: null, $lte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } })
    .then((result) => { if (result.deletedCount) console.log(`[TRASH EXPIRY] Permanently deleted ${result.deletedCount} old news items`); })
    .catch((e) => console.error('[TRASH EXPIRY]', e.message));
  purgeTrash();
  const trashExpiryTimer = setInterval(purgeTrash, 60 * 60 * 1000);
  trashExpiryTimer.unref();
  app.listen(port, () => console.log(`Khela.tv server on :${port}`));
}).catch((e) => { console.error('Startup failed:', e.message); process.exit(1); });
