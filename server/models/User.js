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
}, { timestamps: true });
export default mongoose.model('User', s);
