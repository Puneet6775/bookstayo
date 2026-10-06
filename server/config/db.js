import mongoose from 'mongoose';
import { ENV } from './env.js';

export const connectDB = async () => {
  if (!ENV.MONGODB_URI) {
    console.error('❌ MONGODB_URI is not configured in server/.env');
    return null;
  }

  try {
    const conn = await mongoose.connect(ENV.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log(`✅ MongoDB Connected: ${conn.connection.host} / Database: ${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    return null;
  }
};
