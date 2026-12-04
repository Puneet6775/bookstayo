import { buildInvoicePdf, confirmationText, contactPhone, invoiceFileName } from './bookingDocument';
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

function saveInvoicePdf(bytes, name) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function openBookingWhatsApp(booking, invoice, hotel) {
  if (!toWhatsAppNumber(booking?.phone)) throw new Error('This reservation has no guest phone.');
  const property = await resolvedHotel(booking, invoice, hotel);
  const name = invoiceFileName(booking, property);
  saveInvoicePdf(buildInvoicePdf(booking, invoice, property), name);
  openWhatsApp({ phone: booking.phone, text: confirmationText(booking, invoice, property) });
  return name;
}

export async function openBookingEmail(booking, invoice, hotel) {
  const email = String(booking?.email || '').trim();
  if (!canEmail(email)) throw new Error('This reservation has no guest email.');
  const text = confirmationText(booking, invoice, await resolvedHotel(booking, invoice, hotel));
  const subject = `Booking confirmed ${booking.code || booking.id || ''} - ${booking.hotelName || 'BookStayo'}`.replace(/\s+/g, ' ').trim();
  openEmail({ email, subject, body: text });
  return email;
}
