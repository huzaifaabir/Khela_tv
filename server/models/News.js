import mongoose from 'mongoose';
const s = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 300 },
  subtitle: { type: String, default: '', trim: true, maxlength: 400 },
  slug: { type: String, required: true, unique: true },
  content: { type: String, default: '' }, excerpt: { type: String, default: '' },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
  subcategory: { type: mongoose.Schema.Types.ObjectId, default: null },
  keywords: [{ type: String, trim: true }],
  media: { type: { type: String, enum: ['image', 'video'] }, url: String, thumbUrl: String, caption: { type: String, default: '' } },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  authorName: { type: String, default: '' }, authorDesignation: { type: String, default: '' },
  status: { type: String, enum: ['draft', 'pending', 'published'], default: 'draft', index: true },
  publishedAt: { type: Date, default: null }, // UTC. A future value = scheduled.
  deletedAt: { type: Date, default: null, index: true },
  views: { type: Number, default: 0 },
  isFeatured: { type: Boolean, default: false }, isBreaking: { type: Boolean, default: false },
  breakingUntil: { type: Date, default: null, index: true },
  isDemo: { type: Boolean, default: false, index: true },
  photoCard: {
    headline: { type: String, trim: true, maxlength: 300 },
    fontSize: { type: Number, min: 16, max: 180 },
    bold: { type: Boolean, default: true },
    updatedAt: { type: Date, default: null },
  },
}, { timestamps: true });
s.index({ status: 1, publishedAt: -1 });
s.index({ keywords: 1 });
s.index({ category: 1, status: 1, publishedAt: -1 });
s.index({ status: 1, views: -1, publishedAt: -1 });
// Match the public homepage's filtered, newest-first lists without scanning all published news.
s.index({ status: 1, isBreaking: 1, publishedAt: -1 });
s.index({ status: 1, isFeatured: 1, publishedAt: -1 });
s.index({ status: 1, 'media.type': 1, publishedAt: -1 });
export default mongoose.model('News', s);
