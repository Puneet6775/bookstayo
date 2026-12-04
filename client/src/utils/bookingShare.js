import { api } from '../api/client';
import { confirmationText, contactPhone } from './bookingDocument';
import { canEmail, openEmail, openWhatsApp, toWhatsAppNumber } from './contact';

export async function publishedContactPhone() {
  try {
    const base = (import.meta.env?.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
    const response = await fetch(`${base}/website`);
    if (!response.ok) return '';
    const site = await response.json();
    return contactPhone(site?.phone);
  } catch {
    return '';
  }
}

async function resolvedHotel(booking, invoice, hotel) {
  const phone = contactPhone(hotel?.phone, booking?.hotelPhone, hotel?.publishedPhone) || await publishedContactPhone();
  return { ...(hotel || {}), phone };
}

export async function openBookingWhatsApp(booking, invoice, hotel) {
  if (!toWhatsAppNumber(booking?.phone)) throw new Error('This reservation has no guest phone.');
  const property = await resolvedHotel(booking, invoice, hotel);
  let link = { url: '', invoiceNumber: '' };
  try {
    link = await api.invoiceLink(booking.id || booking.code);
  } catch (error) {
    if (error.status !== 409) throw error;
  }
  const billed = link.invoiceNumber
    ? { ...(invoice || {}), id: link.invoiceNumber, code: link.invoiceNumber }
    : { ...(invoice || {}), id: '', code: '' };
  openWhatsApp({ phone: booking.phone, text: confirmationText(booking, billed, property, link.url) });
  return link.url;
}

export async function openBookingEmail(booking, invoice, hotel) {
  const email = String(booking?.email || '').trim();
  if (!canEmail(email)) throw new Error('This reservation has no guest email.');
  const text = confirmationText(booking, invoice, await resolvedHotel(booking, invoice, hotel));
  const subject = `Booking confirmed ${booking.code || booking.id || ''} - ${booking.hotelName || 'BookStayo'}`.replace(/\s+/g, ' ').trim();
  openEmail({ email, subject, body: text });
  return email;
}
