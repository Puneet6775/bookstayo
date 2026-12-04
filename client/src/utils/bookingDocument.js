export function formatStayDate(value) {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

export function formatMoney(value) {
  return `Rs ${Number(value || 0).toLocaleString('en-IN')}`;
}

export function assignedRoom(booking = {}) {
  const number = booking.roomNumber && booking.roomNumber !== 'Unassigned' ? booking.roomNumber : '';
  return [number, booking.roomType].filter(Boolean).join(' · ') || 'Unassigned';
}

const PLACEHOLDER_PHONES = new Set(['919876543210', '9876543210']);

export function contactPhone(...values) {
  for (const value of values) {
    const digits = String(value || '').replace(/\D/g, '');
    if (digits && !PLACEHOLDER_PHONES.has(digits)) return String(value).trim();
  }
  return '';
}

export function bookingFacts(booking = {}, invoice = null, hotel = null) {
  return {
    guest: booking.guest || 'Guest',
    phone: booking.phone || '',
    email: booking.email || '',
    hotel: booking.hotelName || '',
    hotelPhone: contactPhone(hotel?.phone, booking.hotelPhone, hotel?.publishedPhone),
    room: assignedRoom(booking),
    checkIn: formatStayDate(booking.checkIn),
    checkOut: formatStayDate(booking.checkOut),
    checkInTime: booking.checkInTime || '',
    checkOutTime: booking.checkOutTime || '',
    nights: Number(booking.nights) || 0,
    id: booking.id || '',
    invoiceId: invoice?.id || '',
    total: invoice?.total ?? booking.amount ?? 0,
    paid: invoice?.paidAmount ?? booking.paidAmount ?? 0,
    balance: invoice?.balance ?? booking.balance ?? 0,
    payment: booking.paymentStatus || invoice?.status || '',
    address: invoice?.guestAddress || ''
  };
}

export function confirmationText(booking, invoice, hotel) {
  const facts = bookingFacts(booking, invoice, hotel);
  const nights = facts.nights ? ` (${facts.nights} night${facts.nights === 1 ? '' : 's'})` : '';
  return [
    `Hello ${facts.guest}, we have received your booking at ${facts.hotel || 'BookStayo'}.`,
    `You are booked from ${facts.checkIn}${facts.checkInTime ? ` at ${facts.checkInTime}` : ''} to ${facts.checkOut}${facts.checkOutTime ? ` at ${facts.checkOutTime}` : ''}${nights}.`,
    `Room ${facts.room} is assigned for this stay.`,
    facts.hotelPhone ? `Hotel phone: ${facts.hotelPhone}.` : '',
    facts.phone ? `Guest phone: ${facts.phone}.` : '',
    `Booking reference: ${facts.id}.`,
    facts.invoiceId ? `Invoice ${facts.invoiceId}.` : '',
    `Total ${formatMoney(facts.total)}. Payment: ${facts.payment || 'recorded'}.`,
    'Your invoice is attached. We look forward to welcoming you.'
  ].filter(Boolean).join('\n');
}

function pdfEscape(value) {
  return String(value ?? '').replace(/[^\x20-\x7E]/g, '').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export function buildInvoicePdf(booking, invoice, hotel) {
  const lines = ['BookStayo booking confirmation', '', ...confirmationText(booking, invoice, hotel).split('\n')];
  const commands = ['BT', '/F1 12 Tf', '48 790 Td', '16 TL'];
  lines.forEach((line, index) => {
    const text = `(${pdfEscape(line)}) Tj`;
    commands.push(index === 0 ? text : `T* ${text}`);
  });
  commands.push('ET');
  const stream = commands.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj'
  ];
  let body = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object) => {
    offsets.push(body.length);
    body += `${object}\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  offsets.slice(1).forEach((offset) => {
    body += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(body);
}
