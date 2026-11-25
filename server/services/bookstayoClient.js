/**
 * Internal BookStayo adapter (server-only).
 * CRM clients must use our own API: /api/bookings, /api/hotels, /api/rooms.
 *
 * External sources (api_key stays in server/.env):
 *   GET {BOOKSTAYO_API_BASE}/orders
 *   GET {BOOKSTAYO_API_BASE}/orders/:id
 *   GET {BOOKSTAYO_API_BASE}/hotels
 *   GET {BOOKSTAYO_API_BASE}/hotels/:id
 *   GET {BOOKSTAYO_API_BASE}/hotels/:id/gallery
 *   GET {BOOKSTAYO_API_BASE}/hotels/:id/availability?checkin=&checkout=
 */
import {
  BOOKSTAYO_API_BASE,
  BOOKSTAYO_API_KEY,
  BOOKSTAYO_CACHE_TTL_MS,
  BOOKSTAYO_FETCH_TIMEOUT_MS,
  assertBookstayoConfig
} from '../config/bookstayo.js';

const cache = new Map();
const inFlight = new Map();

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > BOOKSTAYO_CACHE_TTL_MS) return null;
  return hit.value;
}

function cacheGetStale(key) {
  return cache.get(key)?.value || null;
}

function cacheSet(key, value) {
  cache.set(key, { at: Date.now(), value });
  return value;
}

export function clearBookstayoCache() {
  cache.clear();
}

function bookstayoError(message, statusCode = 502, cause) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (cause) err.cause = cause;
  return err;
}

async function bookstayoFetch(pathname, options = {}) {
  const key = JSON.stringify([pathname, Object.entries(options.search || {}).sort(), Boolean(options.skipCache)]);
  if (inFlight.has(key)) return inFlight.get(key);
  const request = performBookstayoFetch(pathname, options);
  inFlight.set(key, request);
  try {
    return await request;
  } finally {
    if (inFlight.get(key) === request) inFlight.delete(key);
  }
}

async function performBookstayoFetch(pathname, { search = {}, skipCache = false } = {}) {
  assertBookstayoConfig();

  const url = new URL(`${BOOKSTAYO_API_BASE}${pathname.startsWith('/') ? pathname : `/${pathname}`}`);
  url.searchParams.set('api_key', BOOKSTAYO_API_KEY);
  Object.entries(search).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  const cacheKey = url.toString();
  if (!skipCache) {
    const cached = cacheGet(cacheKey);
    if (cached) return cached;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BOOKSTAYO_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });

    const text = await response.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      throw bookstayoError(`BookStayo returned non-JSON from ${pathname}`, 502);
    }

    if (!response.ok) {
      if (response.status === 429) {
        const stale = cacheGetStale(cacheKey);
        if (stale) return stale;
      }
      throw bookstayoError(
        payload?.message || payload?.error || `BookStayo request failed (${response.status})`,
        response.status >= 500 ? 502 : response.status
      );
    }

    if (payload && payload.status === false) {
      throw bookstayoError(payload.message || 'BookStayo API returned status=false', 502);
    }

    return cacheSet(cacheKey, payload);
  } catch (err) {
    if (err.statusCode) throw err;
    if (err.name === 'AbortError') {
      throw bookstayoError('BookStayo API timed out', 504, err);
    }
    throw bookstayoError(err.message || 'Failed to reach BookStayo API', 502, err);
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOrdersPage(page = 1) {
  return bookstayoFetch('/orders', { search: { page } });
}

export async function fetchAllOrders() {
  const first = await fetchOrdersPage(1);
  const orders = [...(first?.orders || [])];
  const lastPage = Number(first?.pagination?.last_page || 1);

  for (let page = 2; page <= lastPage; page += 1) {
    const next = await fetchOrdersPage(page);
    orders.push(...(next?.orders || []));
  }

  return {
    orders,
    pagination: first?.pagination || { current_page: 1, last_page: 1, total: orders.length }
  };
}

export async function fetchOrder(orderId) {
  const payload = await bookstayoFetch(`/orders/${orderId}`);
  return payload?.order || payload;
}

export async function fetchHotels() {
  const first = await bookstayoFetch('/hotels', { search: { page: 1 } });
  const hotels = [...(first?.hotels || [])];
  const lastPage = Number(first?.pagination?.last_page || 1);

  for (let page = 2; page <= lastPage; page += 1) {
    const next = await bookstayoFetch('/hotels', { search: { page } });
    hotels.push(...(next?.hotels || []));
  }

  return hotels;
}

export async function fetchHotel(hotelId) {
  const payload = await bookstayoFetch(`/hotels/${hotelId}`);
  return payload?.hotel || payload;
}

export async function fetchHotelGallery(hotelId) {
  return bookstayoFetch(`/hotels/${hotelId}/gallery`);
}

export async function fetchHotelAvailability(hotelId, { checkin, checkout } = {}) {
  return bookstayoFetch(`/hotels/${hotelId}/availability`, {
    search: { checkin, checkout }
  });
}
