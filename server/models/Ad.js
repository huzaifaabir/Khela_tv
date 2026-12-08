import mongoose from 'mongoose';
export default mongoose.model('Ad', new mongoose.Schema({
  title: { type: String, required: true }, imageUrl: { type: String, required: true }, link: { type: String, default: '' },
  position: { type: String, enum: ['sidebar', 'header', 'inline', 'article-inline'], default: 'sidebar' }, active: { type: Boolean, default: true },
}, { timestamps: true }));
