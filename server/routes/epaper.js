import { Router } from 'express';
import News from '../models/News.js';
import Epaper from '../models/Epaper.js';
import { auth, adminOnly } from '../middleware/auth.js';

const publicRouter = Router();
const adminRouter = Router();
const TZ = 'Asia/Dhaka';
const dateInDhaka = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const bounds = (date) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const start = new Date(date + 'T00:00:00+06:00');
  if (Number.isNaN(start.getTime())) return null;
  return { $gte: start, $lt: new Date(start.getTime() + 86400000) };
};
const plainText = (html = '') => String(html)
  .replace(/<\/(p|div|h[1-6]|li|br)>/gi, ' ')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"')
  .replace(/&#39;/g, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
  .replace(/\s+/g, ' ').trim();

async function buildIssue(date, userId) {
  const range = bounds(date);
  if (!range) throw Object.assign(new Error('তারিখ সঠিক নয়'), { status: 400 });
  const news = await News.find({ status: 'published', publishedAt: range })
    .select('title slug content excerpt media publishedAt isBreaking isFeatured')
    .sort({ isBreaking: -1, isFeatured: -1, publishedAt: -1 })
    .populate('category', 'name').lean();

  const articles = news.map((n, index) => ({
    newsId: n._id, title: n.title, slug: n.slug,
    image: n.media?.type === 'image' ? (n.media.thumbUrl || n.media.url || '') : '',
    category: n.category?.name || '',
    excerpt: plainText(n.content || n.excerpt || '').slice(0, 900),
    publishedAt: n.publishedAt,
    weight: Math.max(1, Math.ceil(plainText(n.content || n.excerpt || '').length / 420)) + (n.media?.type === 'image' ? 1 : 0),
    columnSpan: index === 0 ? (n.isBreaking ? 8 : n.isFeatured ? 6 : 4) : Math.max(1, Math.min(4, Math.ceil(plainText(n.content || n.excerpt || '').length / 280))),
  }));

  const pages = [];
  const totalWeight = articles.reduce((sum, item) => sum + Math.min(4, item.weight), 0);
  const pageCapacity = Math.max(8, Math.ceil(totalWeight / 6));
  let current = [], weight = 0;
  for (const item of articles) {
    const itemWeight = Math.min(4, item.weight);
    if (current.length && weight + itemWeight > pageCapacity && pages.length < 5) {
      pages.push({ pageNumber: pages.length + 1, articles: current });
      current = []; weight = 0;
    }
    const { weight: _weight, ...snapshot } = item;
    current.push(snapshot); weight += itemWeight;
  }
  if (current.length) pages.push({ pageNumber: pages.length + 1, articles: current });
  if (!pages.length) pages.push({ pageNumber: 1, articles: [] });

  const issue = await Epaper.findOneAndUpdate(
    { date },
    { $set: { title: 'Khela.tv E-Paper', pages: pages.slice(0, 6), status: 'draft', generatedAt: new Date(), publishedAt: null, generatedBy: userId || null } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  return issue;
}

publicRouter.get('/archive', async (_req, res) => {
  const issues = await Epaper.find({ status: 'published' }).select('date title pages.pageNumber publishedAt').sort({ date: -1 }).limit(90).lean();
  res.set('Cache-Control', 'public, max-age=60').json(issues.map((x) => ({ ...x, pageCount: x.pages?.length || 0, pages: undefined })));
});
publicRouter.get('/:date/:page', async (req, res) => {
  const page = Math.max(1, Number(req.params.page) || 1);
  const issue = await Epaper.findOne({ date: req.params.date, status: 'published' }).lean();
  if (!issue) return res.status(404).json({ message: 'এই তারিখের E-Paper প্রকাশিত হয়নি' });
  const selected = issue.pages.find((p) => p.pageNumber === page);
  if (!selected) return res.status(404).json({ message: 'পৃষ্ঠা পাওয়া যায়নি' });
  res.set('Cache-Control', 'public, max-age=60').json({ date: issue.date, title: issue.title, pageCount: issue.pages.length, page: selected });
});

adminRouter.use(auth, adminOnly);
adminRouter.get('/', async (_req, res) => {
  const issues = await Epaper.find().select('date title status pages.pageNumber generatedAt publishedAt').sort({ date: -1 }).limit(90).lean();
  res.json(issues.map((x) => ({ ...x, pageCount: x.pages?.length || 0, pages: undefined })));
});
adminRouter.post('/generate', async (req, res) => {
  const date = String(req.body.date || dateInDhaka(new Date(Date.now() - 86400000)));
  const issue = await buildIssue(date, req.user._id);
  res.json({ issue, message: issue.pages.reduce((n, p) => n + p.articles.length, 0) ? 'E-Paper তৈরি হয়েছে। দেখে Publish করুন।' : 'এই তারিখে কোনো প্রকাশিত সংবাদ পাওয়া যায়নি।' });
});
adminRouter.get('/:date', async (req, res) => {
  const issue = await Epaper.findOne({ date: req.params.date }).lean();
  if (!issue) return res.status(404).json({ message: 'E-Paper পাওয়া যায়নি' });
  res.json(issue);
});
adminRouter.patch('/:date/publish', async (req, res) => {
  const issue = await Epaper.findOne({ date: req.params.date });
  if (!issue) return res.status(404).json({ message: 'E-Paper পাওয়া যায়নি' });
  if (!issue.pages.some((p) => p.articles.length)) return res.status(400).json({ message: 'খবর ছাড়া E-Paper প্রকাশ করা যাবে না' });
  issue.status = 'published'; issue.publishedAt = new Date();
  await issue.save();
  res.json({ message: 'E-Paper প্রকাশিত হয়েছে', issue });
});
adminRouter.delete('/:date', async (req, res) => {
  await Epaper.deleteOne({ date: req.params.date });
  res.json({ ok: true });
});

export { publicRouter as epaperPublicRoutes, adminRouter as epaperAdminRoutes };
