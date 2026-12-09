import mongoose from 'mongoose';

const articleSchema = new mongoose.Schema({
  newsId: { type: mongoose.Schema.Types.ObjectId, ref: 'News' },
  title: { type: String, required: true },
  slug: { type: String, required: true },
  image: { type: String, default: '' },
  category: { type: String, default: '' },
  excerpt: { type: String, default: '' },
  columnSpan: { type: Number, min: 1, max: 8, default: 2 },
  publishedAt: { type: Date, default: null },
}, { _id: false });

const pageSchema = new mongoose.Schema({
  pageNumber: { type: Number, required: true },
  articles: { type: [articleSchema], default: [] },
}, { _id: false });

const epaperSchema = new mongoose.Schema({
  date: { type: String, required: true, unique: true, index: true },
  title: { type: String, default: 'Khela.tv E-Paper' },
  status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
  pages: { type: [pageSchema], default: [] },
  generatedAt: { type: Date, default: Date.now },
  publishedAt: { type: Date, default: null },
  generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

export default mongoose.model('Epaper', epaperSchema);
