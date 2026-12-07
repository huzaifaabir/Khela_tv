import 'dotenv/config';
import connectDB from '../config/db.js';
import Category from '../models/Category.js';
import { makeSlug } from '../utils/slug.js';
export const DEFAULT_CATS = [
  ['সর্বশেষ', 'latest'], ['জাতীয়', 'national'], ['ক্রিকেট', 'cricket'], ['ফুটবল', 'football'],
  ['হকি', 'hockey'], ['আন্তর্জাতিক', 'international'], ['রাজনীতি', 'politics'], ['অন্যান্য', 'others'],
];
export async function ensureCategories() {
  if (await Category.countDocuments()) return;
  await Category.insertMany(DEFAULT_CATS.map(([name, slug], order) => ({ name, slug: slug || makeSlug(name), order })));
  console.log('Default categories created');
}
export { connectDB };
