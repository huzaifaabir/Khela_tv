import mongoose from 'mongoose';
const s = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  username: { type: String, required: true, trim: true },
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, default: '', trim: true },
  role: { type: String, enum: ['superadmin', 'admin', 'correspondent'], required: true },
  designation: { type: String, default: '' },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  expiresAt: { type: Date, required: true, index: true },
}, { timestamps: true });
export default mongoose.model('Invitation', s);
