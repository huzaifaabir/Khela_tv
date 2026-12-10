import mongoose from 'mongoose';
const sub = new mongoose.Schema({
  name: { type: String, required: true, trim: true }, slug: { type: String, required: true, trim: true },
  description: { type: String, default: '' }, order: { type: Number, default: 0 }, active: { type: Boolean, default: true },
});
const s = new mongoose.Schema({
  name: { type: String, required: true, trim: true, unique: true },
  slug: { type: String, required: true, unique: true, trim: true },
  description: { type: String, default: '' }, order: { type: Number, default: 0, index: true },
  active: { type: Boolean, default: true }, subcategories: [sub],
}, { timestamps: true });
s.index({ active: 1, order: 1 });
export default mongoose.model('Category', s);
