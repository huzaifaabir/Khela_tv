import mongoose from 'mongoose';
export default async function connectDB() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
  mongoose.set('strictQuery', true);
  await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB || 'khela_tv' });
  console.log('MongoDB connected');
}
