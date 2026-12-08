import mongoose from 'mongoose';
const s = new mongoose.Schema({
  firebaseUid: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  username: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 30 },
  firstName: { type: String, required: true, trim: true, maxlength: 60 },
  lastName: { type: String, default: '', trim: true, maxlength: 60 },
  role: { type: String, enum: ['superadmin', 'admin', 'correspondent'], default: 'admin' },
  designation: { type: String, default: '', trim: true, maxlength: 100 },
  imageUrl: { type: String, default: '' },
  active: { type: Boolean, default: true },
  gmailConnection: {
    email: { type: String, default: '', select: false },
    refreshTokenEncrypted: { type: String, default: '', select: false },
    refreshTokenIv: { type: String, default: '', select: false },
    refreshTokenTag: { type: String, default: '', select: false },
    connectedAt: { type: Date, select: false },
  },
  gmailOAuthStateHash: { type: String, default: '', select: false },
  gmailOAuthStateExpiresAt: { type: Date, select: false },
}, { timestamps: true });
export default mongoose.model('User', s);
