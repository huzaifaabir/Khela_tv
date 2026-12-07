import News from '../models/News.js';
import { connectDB } from './_common.js';
await connectDB();
const r = await News.deleteMany({ isDemo: true });
console.log(`Removed ${r.deletedCount} demo articles.`);
process.exit(0);
