import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import sharp from 'sharp';
import crypto from 'crypto';
import path from 'path';
import mongoose from 'mongoose';
import admin from '../config/firebase.js';
import User from '../models/User.js';
import News from '../models/News.js';
import Category from '../models/Category.js';
import Setting from '../models/Setting.js';
import Ad from '../models/Ad.js';
import ActivityLog from '../models/ActivityLog.js';
import { auth, adminOnly, superOnly } from '../middleware/auth.js';
import { cleanHtml, plain } from '../utils/sanitize.js';
import { makeSlug, uniqueSlug } from '../utils/slug.js';
import { getSettings, invalidateSettingsCache } from '../utils/settings.js';

async function uploadToImageKit(buffer, fileName, folder = '/khela-tv') {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) throw Object.assign(new Error('ImageKit সেটআপ করা হয়নি। Render Environment-এ IMAGEKIT_PRIVATE_KEY যোগ করুন।'), { status: 503 });
  const form = new FormData();
  form.append('file', new Blob([buffer]), fileName);
  form.append('fileName', fileName);
  form.append('folder', folder);
  form.append('useUniqueFileName', 'true');
  const authHeader = Buffer.from(`${privateKey}:`).toString('base64');
  const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
    method: 'POST',
    headers: { Authorization: `Basic ${authHeader}` },
    body: form,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.url) {
    console.error('ImageKit upload failed:', response.status, result);
    throw Object.assign(new Error(result.message || 'ImageKit-এ ফাইল আপলোড করা যায়নি'), { status: 502 });
  }
  return result.url;
}

const r = Router();
r.use(auth);
r.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
const isSuper = (u) => u.role === 'superadmin';
const isAdmin = (u) => ['superadmin', 'admin'].includes(u.role);
const fullName = (u) => `${u.firstName} ${u.lastName}`.trim();
const log = (u, action, target = '') => ActivityLog.create({ user: u._id, userName: fullName(u), action, target }).catch(() => {});
const oid = (v) => (mongoose.isValidObjectId(v) ? v : null);
const safeUrl = (u = '') => /^(\/uploads\/|https?:\/\/)/.test(u) ? u : '';
const bad = (res, m, c = 400) => res.status(c).json({ message: m });

/* ---------- Profile ---------- */
r.get('/me', (req, res) => res.json(req.user));
r.put('/me', async (req, res) => {
  const { firstName, lastName, designation, imageUrl } = req.body;
  if (firstName) req.user.firstName = plain(firstName, 60);
  req.user.lastName = plain(lastName ?? req.user.lastName, 60);
  req.user.designation = plain(designation ?? req.user.designation, 100);
  if (imageUrl !== undefined) req.user.imageUrl = safeUrl(imageUrl);
  await req.user.save();
  res.json(req.user);
});

/* ---------- Upload (ImageKit persistent storage) ---------- */
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024, files: 1, fields: 10, parts: 12 },
  fileFilter: (_q, f, cb) => {
    const ext = path.extname(f.originalname || '').toLowerCase();
    const font = ext === '.ttf' && ['font/ttf', 'application/x-font-ttf', 'application/octet-stream'].includes(f.mimetype);
    // Android gallery providers may label JPEG as image/jpg or omit MIME metadata.
    // Accept known image extensions here; Sharp below verifies the actual file format.
    const imageExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.heif'].includes(ext);
    const imageMime = /^image\/(jpeg|jpg|png|webp|gif|heic|heif)$/.test(f.mimetype) || f.mimetype === 'application/octet-stream';
    const image = imageExt && imageMime;
    const video = ['.mp4', '.webm'].includes(ext) && /^video\/(mp4|webm)$/.test(f.mimetype);
    if (!font && !image && !video) return cb(Object.assign(new Error('এই ধরনের ফাইল আপলোড করা যাবে না'), { status: 400 }));
    cb(null, true);
  } });
const uploadLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { message: 'আপলোডের সীমা অতিক্রম হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' } });
r.post('/upload', uploadLimiter, upload.single('file'), async (req, res) => {
  const f = req.file;
  if (!f) return bad(res, 'ফাইল পাওয়া যায়নি');
  const id = crypto.randomBytes(10).toString('hex');
  const ext = path.extname(f.originalname || '').toLowerCase();
  if (ext === '.ttf') {
    if (!isSuper(req.user)) return bad(res, 'কাস্টম ফন্ট আপলোডের অনুমতি শুধু সুপারঅ্যাডমিনের আছে', 403);
    if (f.size > 5 * 1024 * 1024) return bad(res, 'ফন্ট ফাইল ৫MB এর বেশি হতে পারবে না');
    const signature = f.buffer.subarray(0, 4);
    const validTtf = signature.equals(Buffer.from([0x00, 0x01, 0x00, 0x00])) || signature.toString('ascii') === 'true';
    if (!validTtf) return bad(res, 'ফন্ট ফাইলটি বৈধ TrueType ফন্ট নয়');
    const url = await uploadToImageKit(f.buffer, `${id}.ttf`, '/khela-tv/fonts');
    return res.json({ type: 'font', url });
  }
  if (f.mimetype.startsWith('video/')) {
    if (f.size > 50 * 1024 * 1024) return bad(res, 'ভিডিও ৫০MB এর বেশি হতে পারবে না');
    const isWebm = f.mimetype === 'video/webm';
    const validVideo = isWebm
      ? f.buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
      : f.buffer.length >= 12 && f.buffer.toString('ascii', 4, 8) === 'ftyp';
    if (!validVideo) return bad(res, 'ভিডিও ফাইলের প্রকৃত ফরম্যাট সঠিক নয়');
    const name = `${id}.${isWebm ? 'webm' : 'mp4'}`;
    const url = await uploadToImageKit(f.buffer, name, '/khela-tv/videos');
    return res.json({ type: 'video', url, thumbUrl: '' });
  }
  if (f.size > 10 * 1024 * 1024) return bad(res, 'ছবি ১০MB এর বেশি হতে পারবে না');
  // Preserve animated GIF frames by uploading the original file without Sharp re-encoding.
  if (ext === '.gif') {
    const metadata = await sharp(f.buffer, { animated: true, limitInputPixels: 40_000_000 }).metadata();
    if (metadata.format !== 'gif') return bad(res, 'GIF ফাইলের ফরম্যাট সঠিক নয়');
    const url = await uploadToImageKit(f.buffer, `${id}.gif`, '/khela-tv/ads');
    return res.json({ type: 'image', url, thumbUrl: url, format: 'gif' });
  }
  const img = sharp(f.buffer, { animated: false, limitInputPixels: 40_000_000 }).rotate();
  const metadata = await img.metadata();
  if (!['jpeg', 'png', 'webp'].includes(metadata.format || '')) return bad(res, 'শুধু JPG, PNG, WebP অথবা GIF ছবি আপলোড করুন');
  const [optimized, thumbnail] = await Promise.all([
    img.clone().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(),
    img.clone().resize({ width: 480, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer(),
  ]);
  const [url, thumbUrl] = await Promise.all([
    uploadToImageKit(optimized, `${id}.webp`, '/khela-tv/images'),
    uploadToImageKit(thumbnail, `${id}-thumb.webp`, '/khela-tv/thumbnails'),
  ]);
  res.json({ type: 'image', url, thumbUrl });
});

/* ---------- Categories (read: all admins, write: superadmin) ---------- */
r.get('/categories', async (_q, res) => res.json(await Category.find().sort({ order: 1 }).lean()));
r.post('/categories/reorder', adminOnly, async (req, res) => {
  const ids = (req.body.ids || []).filter(oid);
  await Category.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { order: i } } })));
  res.json({ ok: true });
});
r.post('/categories', adminOnly, async (req, res) => {
  const name = plain(req.body.name, 60);
  if (!name) return bad(res, 'নাম আবশ্যক');
  const last = await Category.findOne().sort({ order: -1 });
  const c = await Category.create({ name, slug: makeSlug(req.body.slug || name), description: plain(req.body.description, 300), active: req.body.active !== false, order: (last?.order ?? -1) + 1 });
  log(req.user, 'ক্যাটাগরি যোগ', name);
  res.status(201).json(c);
});
r.put('/categories/:id', adminOnly, async (req, res) => {
  const c = await Category.findById(oid(req.params.id));
  if (!c) return bad(res, 'পাওয়া যায়নি', 404);
  if (req.body.name) c.name = plain(req.body.name, 60);
  if (req.body.slug) c.slug = makeSlug(req.body.slug);
  if (req.body.description !== undefined) c.description = plain(req.body.description, 300);
  if (req.body.active !== undefined) c.active = !!req.body.active;
  await c.save();
  log(req.user, 'ক্যাটাগরি সম্পাদনা', c.name);
  res.json(c);
});
r.delete('/categories/:id', adminOnly, async (req, res) => {
  const c = await Category.findById(oid(req.params.id));
  if (!c) return bad(res, 'পাওয়া যায়নি', 404);
  const count = await News.countDocuments({ category: c._id });
  if (count) {
    const to = oid(req.query.reassignTo);
    if (!to || String(to) === String(c._id) || !(await Category.exists({ _id: to })))
      return res.status(409).json({ message: `এই ক্যাটাগরিতে ${count}টি খবর আছে। অন্য ক্যাটাগরি নির্বাচন করুন।`, count });
    await News.updateMany({ category: c._id }, { category: to, subcategory: null });
  }
  await c.deleteOne();
  log(req.user, 'ক্যাটাগরি মুছেছেন', c.name);
  res.json({ ok: true });
});
r.post('/categories/:id/subs', adminOnly, async (req, res) => {
  const c = await Category.findById(oid(req.params.id));
  if (!c) return bad(res, 'পাওয়া যায়নি', 404);
  const name = plain(req.body.name, 60);
  if (!name) return bad(res, 'নাম আবশ্যক');
  const slug = makeSlug(req.body.slug || name);
  if (c.subcategories.some((s) => s.slug === slug)) return bad(res, 'স্লাগ ইতিমধ্যে আছে', 409);
  c.subcategories.push({ name, slug, description: plain(req.body.description, 300), order: c.subcategories.length, active: req.body.active !== false });
  await c.save();
  res.status(201).json(c);
});
r.put('/categories/:id/subs/:subId', adminOnly, async (req, res) => {
  const c = await Category.findById(oid(req.params.id));
  const s = c?.subcategories.id(req.params.subId);
  if (!s) return bad(res, 'পাওয়া যায়নি', 404);
  if (req.body.name) s.name = plain(req.body.name, 60);
  if (req.body.slug) s.slug = makeSlug(req.body.slug);
  if (req.body.description !== undefined) s.description = plain(req.body.description, 300);
  if (req.body.active !== undefined) s.active = !!req.body.active;
  await c.save();
  res.json(c);
});
r.delete('/categories/:id/subs/:subId', adminOnly, async (req, res) => {
  const c = await Category.findById(oid(req.params.id));
  if (!c) return bad(res, 'পাওয়া যায়নি', 404);
  await News.updateMany({ subcategory: req.params.subId }, { subcategory: null });
  c.subcategories.pull(req.params.subId);
  await c.save();
  res.json(c);
});

/* ---------- News ---------- */
const own = (u) => (u.role === 'correspondent' ? { author: u._id } : {});
async function payload(body, user, isNew) {
  const title = plain(body.title, 300);
  if (!title) throw Object.assign(new Error('শিরোনাম আবশ্যক'), { status: 400 });
  const cat = await Category.findById(oid(body.category));
  if (!cat) throw Object.assign(new Error('বৈধ ক্যাটাগরি নির্বাচন করুন'), { status: 400 });
  const sub = body.subcategory && cat.subcategories.id(body.subcategory) ? body.subcategory : null;
  const content = cleanHtml(body.content);
  const p = {
    title, subtitle: plain(body.subtitle, 400), content, excerpt: plain(content, 180),
    category: cat._id, subcategory: sub,
    keywords: [...new Set((body.keywords || []).map((k) => plain(k, 40)).filter(Boolean))].slice(0, 20),
    status: isAdmin(user) ? (body.status === 'published' ? 'published' : 'draft') : (body.status === 'draft' ? 'draft' : 'pending'),
    publishedAt: null,
  };
  if (p.status === 'published') {
    const requested = body.scheduledAt ? new Date(body.scheduledAt) : null;
    p.publishedAt = requested && Number.isFinite(requested.getTime()) && requested.getTime() > Date.now() ? requested : new Date();
  }
  p.media = safeUrl(body.media?.url)
    ? { type: body.media.type === 'video' ? 'video' : 'image', url: body.media.url, thumbUrl: safeUrl(body.media.thumbUrl), caption: plain(body.media.caption, 300) }
    : undefined;
  if (isAdmin(user)) { p.isFeatured = !!body.isFeatured; p.isBreaking = !!body.isBreaking; }
  if (isNew) { p.author = user._id; p.authorName = fullName(user); p.authorDesignation = plain(body.authorDesignation, 100) || user.designation; }
  else if (body.authorDesignation !== undefined) p.authorDesignation = plain(body.authorDesignation, 100);
  return p;
}
r.get('/news', async (req, res) => {
  const page = Math.max(1, +req.query.page || 1), limit = 15;
  const baseQ = { deletedAt: null, ...(req.user.role === 'correspondent' ? { $or: [{ status: 'published' }, { author: req.user._id }] } : {}) };
  if (req.query.trash === 'true') {
    if (!isAdmin(req.user)) return bad(res, 'ট্র্যাশ দেখার অনুমতি নেই', 403);
    const tq = { deletedAt: { $ne: null } };
    // Trash search is intentionally omitted; the regular news search remains available outside Trash.
    const [items, total] = await Promise.all([News.find(tq).select('-content').sort({ deletedAt: -1 }).skip((page - 1) * limit).limit(limit).populate('category', 'name').lean(), News.countDocuments(tq)]);
    return res.json({ items, total, allTotal: total, page, pages: Math.ceil(total / limit) });
  }
  const q = { ...baseQ };
  if (['draft', 'pending', 'published'].includes(req.query.status)) q.status = req.query.status; // 'all' intentionally leaves status unfiltered.
  if (req.query.author && isAdmin(req.user) && oid(req.query.author)) q.author = req.query.author;
  if (req.query.status === 'published') q.publishedAt = { $lte: new Date() };
  if (oid(req.query.category)) q.category = req.query.category;
  if (req.query.q) q.title = new RegExp(String(req.query.q).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [items, total, allTotal] = await Promise.all([
    News.find(q).select('-content').sort(req.query.status === 'published' ? { publishedAt: -1, createdAt: -1 } : { updatedAt: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('category', 'name').lean(),
    News.countDocuments(q),
    News.countDocuments(baseQ),
  ]);
  res.json({ items, total, allTotal, page, pages: Math.ceil(total / limit) });
});
r.get('/news/:id', async (req, res) => {
  const n = await News.findOne({ _id: oid(req.params.id), ...own(req.user) }).populate('category', 'name slug subcategories').lean();
  if (!n || (req.user.role === 'correspondent' && n.status === 'published')) return bad(res, 'পাওয়া যায়নি বা সম্পাদনার অনুমতি নেই', 404);
  res.json(n);
});
// Lightweight autosave for incomplete stories. These records remain drafts until
// an editor explicitly publishes or submits them through the normal workflow.
r.post('/news/autosave', async (req, res) => {
  const id = oid(req.body.id);
  let n = id ? await News.findOne({ _id: id, ...own(req.user) }) : null;
  if (id && !n) return bad(res, 'ড্রাফটটি পাওয়া যায়নি বা অনুমতি নেই', 404);
  if (n?.status === 'published') return bad(res, 'প্রকাশিত নিউজের পরিবর্তন Publish না করা পর্যন্ত স্বয়ংক্রিয়ভাবে সংরক্ষণ করা হবে না।', 409);
  const title = plain(req.body.title, 300) || 'অসম্পূর্ণ খসড়া';
  const content = cleanHtml(req.body.content || '');
  const category = oid(req.body.category);
  const validCategory = category && await Category.exists({ _id: category });
  const media = safeUrl(req.body.media?.url)
    ? { type: req.body.media.type === 'video' ? 'video' : 'image', url: req.body.media.url, thumbUrl: safeUrl(req.body.media.thumbUrl), caption: plain(req.body.media.caption, 300) }
    : undefined;
  if (!n) {
    n = new News({
      title, slug: await uniqueSlug(News, makeSlug(title)),
      author: req.user._id, authorName: fullName(req.user),
      authorDesignation: plain(req.body.authorDesignation, 100) || req.user.designation,
      status: 'draft', publishedAt: null,
    });
  } else if (title !== n.title) {
    n.slug = await uniqueSlug(News, makeSlug(title), n._id);
  }
  n.title = title;
  n.content = content;
  n.excerpt = plain(content, 180);
  n.subtitle = plain(req.body.subtitle, 400);
  n.category = validCategory ? category : null;
  n.subcategory = null;
  n.keywords = [...new Set((Array.isArray(req.body.keywords) ? req.body.keywords : []).map((k) => plain(k, 40)).filter(Boolean))].slice(0, 20);
  n.media = media;
  n.status = 'draft';
  n.publishedAt = null;
  if (req.body.authorDesignation !== undefined) n.authorDesignation = plain(req.body.authorDesignation, 100);
  await n.save();
  res.set('Cache-Control', 'no-store').json(n);
});
r.post('/news', async (req, res) => {
  const p = await payload(req.body, req.user, true);
  p.slug = await uniqueSlug(News, makeSlug(req.body.slug || p.title));
  if (p.isBreaking && p.status === 'published') p.breakingUntil = new Date(p.publishedAt.getTime() + 12 * 60 * 60 * 1000);
  const n = await News.create(p);
  log(req.user, p.status === 'published' ? 'খবর প্রকাশ' : 'ড্রাফট সংরক্ষণ', p.title);
  res.status(201).json(n);
});
r.put('/news/:id', async (req, res) => {
  const n = await News.findOne({ _id: oid(req.params.id), ...own(req.user) });
  if (!n) return bad(res, 'পাওয়া যায়নি বা অনুমতি নেই', 404);
  if (req.user.role === 'correspondent' && n.status === 'published') return bad(res, 'প্রকাশিত সংবাদ প্রতিনিধি সম্পাদনা করতে পারবেন না।', 403);
  const p = await payload(req.body, req.user, false);
  if (p.status === 'published') {
    if (req.body.scheduledAt) {
      const requested = new Date(req.body.scheduledAt);
      p.publishedAt = Number.isFinite(requested.getTime()) && requested.getTime() > Date.now() ? requested : new Date();
    } else p.publishedAt = n.status === 'published' && n.publishedAt && n.publishedAt <= new Date() ? n.publishedAt : new Date();
  } else p.publishedAt = null;
  if (req.body.slug && makeSlug(req.body.slug) !== n.slug) p.slug = await uniqueSlug(News, makeSlug(req.body.slug), n._id);
  if (!isAdmin(req.user)) { p.isFeatured = n.isFeatured; p.isBreaking = n.isBreaking; }
  if (p.isBreaking && p.status === 'published') {
    const existingExpiry = n.breakingUntil ? new Date(n.breakingUntil) : null;
    p.breakingUntil = n.isBreaking && existingExpiry && existingExpiry > new Date()
      ? existingExpiry
      : new Date(p.publishedAt.getTime() + 12 * 60 * 60 * 1000);
  } else {
    p.breakingUntil = null;
  }
  n.set(p);
  if (!p.media) n.media = undefined;
  await n.save();
  log(req.user, 'খবর সম্পাদনা', n.title);
  res.json(n);
});
r.put('/news/:id/photocard', adminOnly, async (req, res) => {
  const n = await News.findById(oid(req.params.id));
  if (!n) return bad(res, 'নিউজটি পাওয়া যায়নি', 404);
  const headline = plain(req.body.headline, 300);
  const fontSize = Number(req.body.fontSize);
  if (!headline) return bad(res, 'ফটোকার্ডের হেডলাইন আবশ্যক');
  if (!Number.isFinite(fontSize) || fontSize < 16 || fontSize > 180) return bad(res, 'ফন্ট সাইজ ১৬ থেকে ১৮০ px-এর মধ্যে হতে হবে');
  n.photoCard = {
    headline,
    fontSize: Math.round(fontSize),
    bold: req.body.bold !== false,
    updatedAt: new Date(),
  };
  await n.save();
  log(req.user, 'ফটোকার্ড সংরক্ষণ', n.title);
  res.set('Cache-Control', 'no-store').json({ photoCard: n.photoCard });
});
r.post('/news/bulk', async (req, res) => {
  const action = req.body.action;
  const ids = [...new Set((Array.isArray(req.body.ids) ? req.body.ids : []).filter((id) => oid(id)))].slice(0, 100);
  if (!ids.length) return bad(res, 'অন্তত একটি নিউজ নির্বাচন করুন');
  if (!['publish', 'delete'].includes(action)) return bad(res, 'অবৈধ অ্যাকশন');
  if (action === 'publish' && !isAdmin(req.user)) return bad(res, 'নিউজ প্রকাশের অনুমতি নেই', 403);

  const filter = { _id: { $in: ids }, deletedAt: null, ...own(req.user), ...(action === 'delete' && req.user.role === 'correspondent' ? { status: { $ne: 'published' } } : {}) };
  const items = await News.find(filter);
  if (action === 'delete') {
    if (!items.length) return bad(res, 'নির্বাচিত নিউজ পাওয়া যায়নি', 404);
    await News.updateMany({ _id: { $in: items.map((n) => n._id) } }, { $set: { deletedAt: new Date(), isBreaking: false, breakingUntil: null } });
    log(req.user, 'একাধিক খবর ট্র্যাশে পাঠিয়েছেন', `${items.length}টি নিউজ`);
    return res.json({ ok: true, affected: items.length, skipped: ids.length - items.length });
  }

  let affected = 0;
  let skipped = 0;
  for (const n of items) {
    if (n.status === 'published' || !n.title?.trim() || n.title === 'অসম্পূর্ণ খসড়া' || !n.category || !(await Category.exists({ _id: n.category }))) {
      skipped += 1;
      continue;
    }
    n.status = 'published';
    n.publishedAt = new Date();
    if (n.isBreaking) n.breakingUntil = new Date(Date.now() + 12 * 60 * 60 * 1000);
    await n.save();
    affected += 1;
  }
  skipped += ids.length - items.length;
  log(req.user, 'একাধিক খবর প্রকাশ', `${affected}টি নিউজ`);
  res.json({ ok: true, affected, skipped });
});

r.patch('/news/:id/status', adminOnly, async (req, res) => {
  const n = await News.findOne({ _id: oid(req.params.id), ...own(req.user) });
  if (!n) return bad(res, 'পাওয়া যায়নি', 404);
  const nextStatus = req.body.status === 'published' ? 'published' : 'draft';
  if (nextStatus === 'published' && n.status !== 'published') {
    n.publishedAt = new Date();
    if (n.isBreaking) n.breakingUntil = new Date(Date.now() + 12 * 60 * 60 * 1000);
  }
  if (nextStatus === 'draft') { n.publishedAt = null; n.breakingUntil = null; }
  n.status = nextStatus;
  await n.save();
  log(req.user, n.status === 'published' ? 'খবর প্রকাশ' : 'খবর আনপাবলিশ', n.title);
  res.json(n);
});
r.delete('/news/:id', async (req, res) => {
  const n = await News.findOne({ _id: oid(req.params.id), deletedAt: null, ...own(req.user), ...(req.user.role === 'correspondent' ? { status: { $ne: 'published' } } : {}) });
  if (!n) return bad(res, 'প্রকাশিত নিউজ শুধু অ্যাডমিন বা সুপারঅ্যাডমিন মুছতে পারবেন।', 403);
  n.deletedAt = new Date();
  n.isBreaking = false; n.breakingUntil = null;
  await n.save();
  log(req.user, 'খবর ট্র্যাশে পাঠিয়েছেন', n.title);
  res.json({ ok: true });
});
r.patch('/news/:id/restore', adminOnly, async (req, res) => {
  const n = await News.findOne({ _id: oid(req.params.id), deletedAt: { $ne: null } });
  if (!n) return bad(res, 'ট্র্যাশে নিউজটি পাওয়া যায়নি', 404);
  n.deletedAt = null; await n.save();
  log(req.user, 'ট্র্যাশ থেকে নিউজ ফিরিয়েছেন', n.title);
  res.json({ ok: true });
});
r.delete('/news/:id/permanent', adminOnly, async (req, res) => {
  const n = await News.findOneAndDelete({ _id: oid(req.params.id), deletedAt: { $ne: null } });
  if (!n) return bad(res, 'ট্র্যাশে নিউজটি পাওয়া যায়নি', 404);
  log(req.user, 'নিউজ স্থায়ীভাবে মুছেছেন', n.title);
  res.json({ ok: true });
});

/* ---------- Stats ---------- */
r.get('/stats', async (req, res) => {
  const o = own(req.user), now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 6 * 86400000);
  const thirtyDaysAgo = new Date(now.getTime() - 29 * 86400000);
  const [published, draft, pending, categories, users, views, recent, top, activity, totalNews, dailyStats, reporterPerformance] = await Promise.all([
    News.countDocuments({ ...o, deletedAt: null, status: 'published' }), News.countDocuments({ ...o, deletedAt: null, status: 'draft' }), News.countDocuments({ ...o, deletedAt: null, status: 'pending' }),
    Category.countDocuments(), isSuper(req.user) ? User.countDocuments() : 0,
    News.aggregate([{ $match: o.author ? { author: o.author } : {} }, { $group: { _id: null, v: { $sum: '$views' } } }]),
    News.find(o).select('title status publishedAt views authorName').sort({ updatedAt: -1 }).limit(8).lean(),
    News.find({ ...o, status: 'published', publishedAt: { $lte: now } }).select('title views').sort({ views: -1 }).limit(5).lean(),
    isAdmin(req.user) ? ActivityLog.find().sort({ createdAt: -1 }).limit(10).lean() : ActivityLog.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(10).lean(),
    News.countDocuments({ ...o, deletedAt: null }),
    News.aggregate([
      { $match: { ...o, status: 'published', publishedAt: { $gte: sevenDaysAgo, $lte: now } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$publishedAt', timezone: 'Asia/Dhaka' } }, posts: { $sum: 1 }, views: { $sum: '$views' } } },
      { $sort: { _id: 1 } },
    ]),
    isAdmin(req.user) ? News.aggregate([
      { $match: { status: 'published', publishedAt: { $gte: thirtyDaysAgo, $lte: now }, author: { $ne: null } } },
      { $group: { _id: '$author', name: { $first: '$authorName' }, posts: { $sum: 1 }, views: { $sum: '$views' } } },
      { $sort: { posts: -1, views: -1 } }, { $limit: 10 },
    ]) : Promise.resolve([]),
  ]);
  res.json({ published, draft, pending, categories, users, totalNews, totalViews: views[0]?.v || 0, recent, top, activity, dailyStats, reporterPerformance });
});
r.get('/calendar', adminOnly, async (req, res) => {
  const month = /^\d{4}-\d{2}$/.test(String(req.query.month || '')) ? String(req.query.month) : new Date().toISOString().slice(0, 7);
  const [year, mon] = month.split('-').map(Number);
  const start = new Date(Date.UTC(year, mon - 1, 1) - 6 * 60 * 60 * 1000);
  const end = new Date(Date.UTC(year, mon, 1) - 6 * 60 * 60 * 1000);
  const items = await News.find({ status: 'published', publishedAt: { $gte: start, $lt: end } })
    .select('title slug status publishedAt authorName views').sort({ publishedAt: 1 }).lean();
  res.json({ month, items });
});

/* ---------- Correspondent statistics (admin) ---------- */
r.get('/reporters', adminOnly, async (_q, res) => {
  const counts = await News.aggregate([{ $match: { author: { $ne: null } } }, { $group: { _id: '$author', totalPosts: { $sum: 1 } } }]);
  const users = await User.find({ role: 'correspondent' }).select('firstName lastName designation active').sort({ firstName: 1 }).lean();
  const byId = new Map(counts.map((x) => [String(x._id), x.totalPosts]));
  res.json(users.map((u) => ({ ...u, totalPosts: byId.get(String(u._id)) || 0 })));
});

/* ---------- Direct Firebase users (superadmin) ---------- */
r.get('/users', superOnly, async (_q, res) => res.json(await User.find().sort({ createdAt: -1 }).lean()));
r.post('/users', superOnly, async (req, res) => {
  const { role, username, firstName, lastName, email, designation, password } = req.body;
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedUsername = plain(username, 30);
  const cleanFirstName = plain(firstName, 60);
  const cleanLastName = plain(lastName, 60);
  const cleanDesignation = plain(designation, 100);
  if (!['admin', 'superadmin', 'correspondent'].includes(role)) return bad(res, 'অবৈধ অ্যাক্সেস টাইপ');
  if (!normalizedUsername || normalizedUsername.length < 3 || !cleanFirstName || !/^\S+@\S+\.\S+$/.test(normalizedEmail)) return bad(res, 'সব আবশ্যক তথ্য সঠিকভাবে দিন');
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) return bad(res, 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষর এবং সর্বোচ্চ ১২৮ অক্ষরের হতে হবে');
  if (await User.exists({ $or: [{ email: normalizedEmail }, { username: normalizedUsername }] })) return bad(res, 'ইমেইল বা ইউজারনেম ইতিমধ্যে ব্যবহৃত হচ্ছে', 409);
  let firebaseUser;
  try {
    firebaseUser = await admin.auth().createUser({
      email: normalizedEmail, password,
      displayName: [cleanFirstName, cleanLastName].filter(Boolean).join(' '),
      emailVerified: false, disabled: false,
    });
    const user = await User.create({
      firebaseUid: firebaseUser.uid, email: normalizedEmail, username: normalizedUsername,
      firstName: cleanFirstName, lastName: cleanLastName, role, designation: cleanDesignation, active: true,
    });
    log(req.user, 'ইউজার তৈরি', normalizedEmail);
    return res.status(201).json({ ok: true, message: 'ইউজার অ্যাকাউন্ট তৈরি হয়েছে', user });
  } catch (e) {
    if (firebaseUser?.uid) await admin.auth().deleteUser(firebaseUser.uid).catch(() => {});
    if (e.code === 'auth/email-already-exists') return bad(res, 'এই ইমেইল Firebase Authentication-এ আগে থেকেই আছে', 409);
    if (e.code === 'auth/invalid-password') return bad(res, 'পাসওয়ার্ড Firebase-এর শর্ত পূরণ করছে না');
    if (e.code === 11000) return bad(res, 'ইমেইল বা ইউজারনেম ইতিমধ্যে ব্যবহৃত হচ্ছে', 409);
    console.error('[ADMIN CREATE USER]', e);
    return bad(res, 'অ্যাকাউন্ট তৈরি করা যায়নি। Firebase Admin credentials ও server logs পরীক্ষা করুন', 500);
  }
});
r.put('/users/:id', superOnly, async (req, res) => {
  const u = await User.findById(oid(req.params.id));
  if (!u) return bad(res, 'পাওয়া যায়নি', 404);
  const self = String(u._id) === String(req.user._id);
  const { role, active, firstName, lastName, designation } = req.body;
  if (role && ['admin', 'superadmin', 'correspondent'].includes(role)) {
    if (self && role !== u.role) return bad(res, 'নিজের রোল পরিবর্তন করা যাবে না');
    if (u.role === 'superadmin' && u.active && role !== 'superadmin' && await User.countDocuments({ role: 'superadmin', active: true }) <= 1) return bad(res, 'অন্তত একজন সক্রিয় সুপারঅ্যাডমিন থাকতে হবে');
    u.role = role;
  }
  if (active !== undefined) {
    if (self && !active) return bad(res, 'নিজের অ্যাকাউন্ট নিষ্ক্রিয় করা যাবে না');
    if (u.role === 'superadmin' && u.active && !active && await User.countDocuments({ role: 'superadmin', active: true }) <= 1) return bad(res, 'অন্তত একজন সক্রিয় সুপারঅ্যাডমিন থাকতে হবে');
    u.active = !!active;
    await admin.auth().updateUser(u.firebaseUid, { disabled: !u.active });
  }
  if (firstName) u.firstName = plain(firstName, 60);
  if (lastName !== undefined) u.lastName = plain(lastName, 60);
  if (designation !== undefined) u.designation = plain(designation, 100);
  await u.save();
  log(req.user, 'ইউজার আপডেট', u.email);
  res.json(u);
});
r.delete('/users/:id', superOnly, async (req, res) => {
  const u = await User.findById(oid(req.params.id));
  if (!u) return bad(res, 'পাওয়া যায়নি', 404);
  if (String(u._id) === String(req.user._id)) return bad(res, 'নিজের অ্যাকাউন্ট মুছে ফেলা যাবে না');
  if (u.role === 'superadmin' && u.active && await User.countDocuments({ role: 'superadmin', active: true }) <= 1) return bad(res, 'অন্তত একজন সক্রিয় সুপারঅ্যাডমিন থাকতে হবে');
  await admin.auth().deleteUser(u.firebaseUid);
  await u.deleteOne();
  log(req.user, 'ইউজার মুছেছেন', u.email);
  res.json({ ok: true });
});

/* ---------- Settings (superadmin) ---------- */
const url = (v = '') => (/^(https?:\/\/|mailto:)/.test(v) ? String(v).slice(0, 500) : '');
const clean = {
  site: (v) => ({ siteName: plain(v.siteName, 60), tagline: plain(v.tagline, 120), description: plain(v.description, 300), logoUrl: safeUrl(v.logoUrl), ogImage: safeUrl(v.ogImage), showTicker: !!v.showTicker,
    homeSections: (v.homeSections || []).map((s) => makeSlug(String(s))).slice(0, 12) }),
  footer: (v) => ({ description: plain(v.description, 400), copyright: plain(v.copyright, 200), email: plain(v.email, 100), phone: plain(v.phone, 40), address: plain(v.address, 200),
    importantCategories: (v.importantCategories || []).map((s) => makeSlug(String(s))).slice(0, 12) }),
  social: (v) => (Array.isArray(v) ? v : []).slice(0, 20).map((s) => ({ platform: plain(s.platform, 40), url: url(s.url), icon: /^[a-z0-9 -]{3,60}$/i.test(s.icon || '') ? s.icon : 'fa-solid fa-link', active: !!s.active })).filter((s) => s.platform && s.url),
  editorial: (v) => (Array.isArray(v) ? v : []).slice(0, 20).map((e) => ({ title: plain(e.title, 60), name: plain(e.name, 80), designation: plain(e.designation, 100) })).filter((e) => e.title),
  photocard: (v) => ({
    backgroundUrl: safeUrl(v.backgroundUrl), logoUrl: safeUrl(v.logoUrl), fontUrl: safeUrl(v.fontUrl),
    width: Math.min(4000, Math.max(300, Math.round(Number(v.width) || 1080))),
    height: Math.min(4000, Math.max(300, Math.round(Number(v.height) || 1080))),
    dateX: Math.min(100, Math.max(0, Number(v.dateX ?? 50))), dateY: Math.min(100, Math.max(0, Number(v.dateY ?? 5))),
    logoX: Math.min(100, Math.max(0, Number(v.logoX ?? 82))), logoY: Math.min(100, Math.max(0, Number(v.logoY ?? 13))),
    logoSize: Math.min(400, Math.max(40, Number(v.logoSize) || 100)),
    dateFontSize: Math.min(100, Math.max(10, Number(v.dateFontSize) || 18)),
    logoStrokeColor: /^#[0-9a-f]{6}$/i.test(v.logoStrokeColor || '') ? v.logoStrokeColor : '#ffffff',
    logoStrokeWidth: Math.min(30, Math.max(0, Number(v.logoStrokeWidth) || 0)),
    headlineFontSize: Math.min(180, Math.max(16, Number(v.headlineFontSize) || 58)),
    headlineBold: v.headlineBold !== false,
    headlineColor: /^#[0-9a-f]{6}$/i.test(v.headlineColor || '') ? v.headlineColor : '#ffffff',
    dateColor: /^#[0-9a-f]{6}$/i.test(v.dateColor || '') ? v.dateColor : '#ffffff',
    imageStrokeColor: /^#[0-9a-f]{6}$/i.test(v.imageStrokeColor || '') ? v.imageStrokeColor : '#e11d48',
    imageStrokeSize: Math.min(40, Math.max(0, Number(v.imageStrokeSize ?? 5) || 0)),
  }),
};
r.get('/settings', adminOnly, async (_q, res) => res.json(await getSettings()));
r.put('/settings/:key', adminOnly, async (req, res) => {
  if (req.params.key === 'photocard' && !isSuper(req.user)) return bad(res, 'ফটোকার্ড টেমপ্লেট পরিবর্তনের অনুমতি শুধু সুপারঅ্যাডমিনের আছে', 403);
  const fn = clean[req.params.key];
  if (!fn) return bad(res, 'অবৈধ সেটিংস', 404);
  const value = fn(req.body.value ?? {});
  await Setting.findOneAndUpdate({ key: req.params.key }, { value }, { upsert: true });
  invalidateSettingsCache();
  log(req.user, 'সেটিংস আপডেট', req.params.key);
  res.json(value);
});

/* ---------- Ads (superadmin) ---------- */
r.get('/ads', superOnly, async (_q, res) => res.json(await Ad.find().sort({ createdAt: -1 }).lean()));
r.post('/ads', superOnly, async (req, res) => {
  const { title, imageUrl, link, position, active } = req.body;
  if (!title || !safeUrl(imageUrl)) return bad(res, 'শিরোনাম ও ছবি আবশ্যক');
  res.status(201).json(await Ad.create({ title: plain(title, 100), imageUrl: safeUrl(imageUrl), link: url(link), position: ['sidebar', 'header', 'inline', 'article-inline'].includes(position) ? position : 'sidebar', active: active !== false }));
});
r.put('/ads/:id', superOnly, async (req, res) => {
  const a = await Ad.findByIdAndUpdate(oid(req.params.id), { active: !!req.body.active }, { new: true });
  a ? res.json(a) : bad(res, 'পাওয়া যায়নি', 404);
});
r.delete('/ads/:id', superOnly, async (req, res) => { await Ad.findByIdAndDelete(oid(req.params.id)); res.json({ ok: true }); });

export default r;
