import { Router } from 'express';
import News from '../models/News.js';
import Category from '../models/Category.js';
import Ad from '../models/Ad.js';
import { getSettings } from '../utils/settings.js';

const r = Router();
const pub = () => ({ status: 'published', deletedAt: null, publishedAt: { $lte: new Date() } });
const CARD = 'title subtitle slug excerpt media category subcategory authorName authorDesignation publishedAt views isBreaking isFeatured';
const list = (q, limit, sort = { publishedAt: -1 }, skip = 0) =>
  News.find(q).select(CARD).sort(sort).skip(skip).limit(limit).populate('category', 'name slug').lean();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const paged = async (q, page, limit) => {
  const [items, total] = await Promise.all([list(q, limit, undefined, (page - 1) * limit), News.countDocuments(q)]);
  return { items, total, page, pages: Math.ceil(total / limit) };
};

r.get('/categories', async (_q, res) => {
  const cats = await Category.find({ active: true }).sort({ order: 1 }).lean();
  cats.forEach((c) => (c.subcategories = c.subcategories.filter((s) => s.active).sort((a, b) => a.order - b.order)));
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120').json(cats);
});
r.get('/settings', async (_q, res) => {
  const s = await getSettings();
  s.social = s.social.filter((x) => x.active);
  // Photocard template settings are editable by admins and must be fresh
  // whenever the generator opens; do not let browsers/CDNs reuse stale values.
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
    .set('Pragma', 'no-cache')
    .set('Expires', '0')
    .json(s);
});
r.get('/ads', async (_q, res) => { res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120'); res.json(await Ad.find({ active: true }).lean()); });

r.get('/news/home', async (_q, res) => {
  res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
  const s = await getSettings();
  const slugs = s.site.homeSections || [];
  const cats = await Category.find({ slug: { $in: slugs }, active: true }).lean();
  const [breaking, feat, latest, popular, videos, sections] = await Promise.all([
    list({ ...pub(), isBreaking: true, breakingUntil: { $gt: new Date() } }, 10),
    list({ ...pub(), isFeatured: true }, 4),
    list(pub(), 12),
    list(pub(), 6, { views: -1, publishedAt: -1 }),
    list({ ...pub(), 'media.type': 'video' }, 6),
    Promise.all(slugs.map(async (slug) => {
      const c = cats.find((x) => x.slug === slug);
      return c ? { category: { name: c.name, slug: c.slug }, items: await list({ ...pub(), category: c._id }, 5) } : null;
    })),
  ]);
  const featured = [...feat];
  for (const n of latest) if (featured.length < 4 && !featured.some((f) => String(f._id) === String(n._id))) featured.push(n);
  res.json({ breaking, featured, latest, popular, videos, sections: sections.filter((x) => x && x.items.length) });
});

r.get('/news', async (req, res) => {
  const page = Math.max(1, +req.query.page || 1), limit = Math.min(30, +req.query.limit || 12);
  const q = pub();
  const { category, sub } = req.query;
  if (category && category !== 'latest') {
    const c = await Category.findOne({ slug: String(category) }).lean();
    if (!c) return res.json({ items: [], total: 0, page, pages: 0 });
    q.category = c._id;
    const sc = sub && c.subcategories.find((x) => x.slug === String(sub));
    if (sc) q.subcategory = sc._id;
  }
  res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60').json(await paged(q, page, limit));
});

r.get('/search/suggest', async (req, res) => {
  const t = String(req.query.q || '').trim().slice(0, 100);
  if (t.length < 2) return res.json([]);
  const rx = new RegExp(esc(t), 'i');
  res.set('Cache-Control', 'public, max-age=15, stale-while-revalidate=30').json(await News.find({ ...pub(), $or: [{ title: rx }, { keywords: rx }] }).select('title slug').sort({ publishedAt: -1 }).limit(6).lean());
});
r.get('/search', async (req, res) => {
  const t = String(req.query.q || '').trim().slice(0, 100);
  const page = Math.max(1, +req.query.page || 1);
  if (!t) return res.json({ items: [], total: 0, page, pages: 0 });
  const rx = new RegExp(esc(t), 'i');
  const cats = await Category.find({ $or: [{ name: rx }, { 'subcategories.name': rx }] }).lean();
  const catIds = cats.filter((c) => rx.test(c.name)).map((c) => c._id);
  const subIds = cats.flatMap((c) => c.subcategories.filter((s) => rx.test(s.name)).map((s) => s._id));
  const q = { ...pub(), $or: [{ title: rx }, { subtitle: rx }, { keywords: rx }, { authorName: rx }, { category: { $in: catIds } }, { subcategory: { $in: subIds } }] };
  res.set('Cache-Control', 'public, max-age=15, stale-while-revalidate=30').json(await paged(q, page, 12));
});

r.get('/news/:slug', async (req, res) => {
  const a = await News.findOneAndUpdate({ slug: req.params.slug, ...pub() }, { $inc: { views: 1 } }, { new: true }).populate('category', 'name slug subcategories').populate('author', 'imageUrl firstName lastName').lean();
  if (!a) return res.status(404).json({ message: 'খবরটি পাওয়া যায়নি' });
  const sc = a.category.subcategories?.find((s) => String(s._id) === String(a.subcategory));
  a.subcategoryName = sc?.name; a.subcategorySlug = sc?.slug;
  a.category = { _id: a.category._id, name: a.category.name, slug: a.category.slug };
  const [related, prev, next] = await Promise.all([
    list({ ...pub(), category: a.category._id, _id: { $ne: a._id } }, 4),
    News.findOne({ ...pub(), publishedAt: { $lt: a.publishedAt } }).sort({ publishedAt: -1 }).select('title slug').lean(),
    News.findOne({ status: 'published', publishedAt: { $gt: a.publishedAt, $lte: new Date() } }).sort({ publishedAt: 1 }).select('title slug').lean(),
  ]);
  res.set('Cache-Control', 'no-store').json({ article: a, related, prev, next });
});

export default r;
