const KEY = 'bookstayo-guest';
let token = typeof localStorage === 'undefined' ? '' : (localStorage.getItem(KEY) || '');
const listeners = new Set();

function readSession(value) {
  if (!value) return null;
  try {
    const part = value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(part + '='.repeat((4 - (part.length % 4)) % 4)));
    if (!payload || payload.kind !== 'guest' || payload.exp * 1000 < Date.now()) return null;
    return { name: payload.name || 'Guest' };
  } catch {
    return null;
  }
}

let session = readSession(token);

export function guestToken() {
  return token;
}

export function guestSession() {
  return session;
}

export function setGuestToken(next) {
  token = next || '';
  session = readSession(token);
  if (token) localStorage.setItem(KEY, token);
  else localStorage.removeItem(KEY);
  listeners.forEach(listener => listener());
}

export function subscribeGuest(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let modalView = null;
const modalListeners = new Set();

export function accountModal() {
  return modalView;
}

export function openAccount(next) {
  modalView = next || null;
  modalListeners.forEach(listener => listener());
}

export function closeAccount() {
  if (!modalView) return;
  modalView = null;
  modalListeners.forEach(listener => listener());
}

export function subscribeAccount(listener) {
  modalListeners.add(listener);
  return () => modalListeners.delete(listener);
}

export async function accountAPI(path, body, method = body ? 'POST' : 'GET') {
  const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${base}/website/account${path}`, {
    method,
    headers,
    cache: 'no-store',
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'We couldn’t complete that request. Please try again.');
    error.code = data.code;
    error.userId = data.userId;
    throw error;
  }
  return data;
}

export async function openAccountFile(path) {
  const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${base}/website/account${path}`, { headers, cache: 'no-store' });
  if (!response.ok) throw new Error('The ID file could not be opened.');
  const url = URL.createObjectURL(await response.blob());
  window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
