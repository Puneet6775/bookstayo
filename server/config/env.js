import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env');
dotenv.config({ path: envPath });

export const ENV = {
  PORT: process.env.PORT || 5000,
  MONGODB_URI: process.env.MONGODB_URI || '',
  JWT_SECRET: process.env.JWT_SECRET || '',
  BOOKSTAYO_API_BASE: (process.env.BOOKSTAYO_API_BASE || 'https://bookstayo.com/api').replace(/\/$/, ''),
  BOOKSTAYO_API_KEY: process.env.BOOKSTAYO_API_KEY || '',
  BOOKSTAYO_SITE_ORIGIN: process.env.BOOKSTAYO_SITE_ORIGIN || 'https://bookstayo.com',
  BOOKSTAYO_CACHE_TTL_MS: Number(process.env.BOOKSTAYO_CACHE_TTL_MS || 30000),
  BOOKSTAYO_FETCH_TIMEOUT_MS: Number(process.env.BOOKSTAYO_FETCH_TIMEOUT_MS || 15000),
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || ''
};
