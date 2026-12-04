export function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '');
}

export function extractPhone(value) {
  const digits = digitsOnly(value);
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

export function toWhatsAppNumber(phone) {
  let digits = digitsOnly(phone);
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return digits;
}

export function canMessage(phone) {
  return toWhatsAppNumber(phone).length >= 11;
}

export function canEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function stayMessage({
  name,
  hotelName,
  checkIn,
  checkOut,
  bookingId,
  roomType
} = {}) {
  const guest = name || 'Guest';
  const stayBits = [
    hotelName,
    roomType,
    checkIn && checkOut ? `${checkIn} to ${checkOut}` : (checkIn || '')
  ].filter(Boolean).join(' • ');
  const bookingBit = bookingId ? ` (Booking ${bookingId})` : '';
  return stayBits
    ? `Hi ${guest}, this is BookStayo regarding your stay at ${stayBits}${bookingBit}. How can we help you today?`
    : `Hi ${guest}, this is BookStayo${bookingBit}. How can we help you today?`;
}

export function whatsAppUrl({ phone, text } = {}) {
  const number = toWhatsAppNumber(phone);
  const params = new URLSearchParams();
  if (text) params.set('text', text);
  const query = params.toString();
  return number
    ? `https://wa.me/${number}${query ? `?${query}` : ''}`
    : `https://wa.me/${query ? `?${query}` : ''}`;
}

export function openWhatsApp({ phone, text } = {}) {
  window.open(whatsAppUrl({ phone, text }), '_blank', 'noopener,noreferrer');
}

export function openEmail({ email, subject, body } = {}) {
  if (!canEmail(email)) return;
  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  const query = params.toString().replace(/\+/g, '%20');
  window.open(`mailto:${email}${query ? `?${query}` : ''}`, '_blank', 'noopener,noreferrer');
}

export function openCall(phone) {
  const number = toWhatsAppNumber(phone);
  if (!number) return;
  window.location.href = `tel:+${number}`;
}

export function openSms({ phone, text } = {}) {
  const number = toWhatsAppNumber(phone);
  if (!number) return;
  const body = text ? `?body=${encodeURIComponent(text)}` : '';
  window.location.href = `sms:+${number}${body}`;
}
