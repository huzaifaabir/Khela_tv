// Creates clearly-labelled DEMO articles (isDemo: true). Remove with: npm run remove:demo
import User from '../models/User.js';
import Category from '../models/Category.js';
import News from '../models/News.js';
import { connectDB, ensureCategories } from './_common.js';
import { makeSlug } from '../utils/slug.js';

await connectDB();
await ensureCategories();
const su = await User.findOne({ role: 'superadmin' });
if (!su) throw new Error('Run `npm run seed:superadmin` first');
const cats = Object.fromEntries((await Category.find().lean()).map((c) => [c.slug, c]));
const body = (t) => `<p><strong>[ডেমো কনটেন্ট]</strong> ${t}</p><p>এটি Khela.tv এর লেআউট দেখানোর জন্য তৈরি নমুনা লেখা। এখানে কোনো বাস্তব সংবাদ, ব্যক্তি বা ফলাফল নেই। অ্যাডমিন প্যানেল থেকে আসল খবর প্রকাশ করার পর এই ডেমো খবর মুছে ফেলুন।</p><h2>উপশিরোনামের উদাহরণ</h2><ul><li>প্রথম পয়েন্ট</li><li>দ্বিতীয় পয়েন্ট</li></ul><blockquote>এটি একটি উদ্ধৃতির নমুনা।</blockquote><p>নমুনা অনুচ্ছেদ শেষ।</p>`;
const items = [
  ['cricket', 'ডেমো: ক্রিকেট বিভাগের প্রধান খবরের নমুনা শিরোনাম', true, true], ['cricket', 'ডেমো: ক্রিকেট বিশ্লেষণের নমুনা প্রতিবেদন'], ['cricket', 'ডেমো: ঘরোয়া ক্রিকেটের সংক্ষিপ্ত নমুনা খবর'],
  ['football', 'ডেমো: ফুটবল বিভাগের নমুনা শিরোনাম', true], ['football', 'ডেমো: লিগ ফুটবলের নমুনা প্রতিবেদন'],
  ['hockey', 'ডেমো: হকি বিভাগের নমুনা শিরোনাম', true], ['hockey', 'ডেমো: হকি টুর্নামেন্টের নমুনা খবর'],
  ['national', 'ডেমো: জাতীয় বিভাগের নমুনা শিরোনাম', false, true], ['national', 'ডেমো: জাতীয় ক্রীড়া সংস্থার নমুনা খবর'],
  ['international', 'ডেমো: আন্তর্জাতিক বিভাগের নমুনা শিরোনাম'], ['politics', 'ডেমো: রাজনীতি বিভাগের নমুনা শিরোনাম'], ['others', 'ডেমো: অন্যান্য খেলার নমুনা শিরোনাম'],
];
let i = 0;
for (const [c, title, feat, brk] of items) {
  const publishedAt = new Date(Date.now() - i++ * 3600 * 1000);
  await News.create({ title, subtitle: 'এটি একটি ডেমো খবর', slug: makeSlug(title) + '-' + i, content: body(title), excerpt: 'ডেমো কনটেন্ট — বাস্তব খবর নয়।', category: cats[c]._id,
    keywords: ['ডেমো'], author: su._id, authorName: `${su.firstName} ${su.lastName}`, authorDesignation: su.designation, status: 'published', publishedAt, views: Math.floor(Math.random() * 500), isFeatured: !!feat, isBreaking: !!brk, isDemo: true });
}
console.log(`Created ${items.length} demo articles.`);
process.exit(0);
