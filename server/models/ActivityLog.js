import mongoose from 'mongoose';
export default mongoose.model('ActivityLog', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, userName: String, action: String, target: String,
}, { timestamps: true }));
