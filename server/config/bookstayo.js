import { ENV } from './env.js';

export const BOOKSTAYO_API_BASE = ENV.BOOKSTAYO_API_BASE;
export const BOOKSTAYO_API_KEY = ENV.BOOKSTAYO_API_KEY;
export const BOOKSTAYO_SITE_ORIGIN = ENV.BOOKSTAYO_SITE_ORIGIN;
export const BOOKSTAYO_CACHE_TTL_MS = ENV.BOOKSTAYO_CACHE_TTL_MS;
export const BOOKSTAYO_FETCH_TIMEOUT_MS = ENV.BOOKSTAYO_FETCH_TIMEOUT_MS;

export function assertBookstayoConfig() {
  if (!BOOKSTAYO_API_KEY) {
    const err = new Error('BOOKSTAYO_API_KEY is not configured in server/.env');
    err.statusCode = 500;
    throw err;
  }
}
