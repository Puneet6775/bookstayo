import { buildInvoicePdf, confirmationText, contactPhone } from './bookingDocument';
import { openWhatsApp } from './contact';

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

export async function shareBookingOnWhatsApp(booking, invoice, hotel) {
  const phone = contactPhone(hotel?.phone, booking?.hotelPhone, hotel?.publishedPhone) || await publishedContactPhone();
  const resolvedHotel = { ...(hotel || {}), phone };
  const text = confirmationText(booking, invoice, resolvedHotel);
  const bytes = buildInvoicePdf(booking, invoice, resolvedHotel);
  const file = new File([bytes], `BookStayo-${booking.id || 'invoice'}.pdf`, { type: 'application/pdf' });
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text, title: `Booking ${booking.id}` });
      return 'shared';
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  openWhatsApp({ phone: booking.phone, text });
  return 'downloaded';
}
