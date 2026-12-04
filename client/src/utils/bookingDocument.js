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
    id: booking.code || booking.id || '',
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
    'We look forward to welcoming you.'
  ].filter(Boolean).join('\n');
}

const PLACEHOLDER_GSTIN = new Set(['27AAACB1234F1Z5']);
const PLACEHOLDER_ADDRESS = '42 Marina Boulevard, Goa / Mumbai, India';
const PLACEHOLDER_EMAIL = 'reservations@grandhorizon.com';

function pdfEscape(value) {
  return String(value ?? '').replace(/\s*·\s*/g, ' | ').replace(/[^\x20-\x7E]/g, '').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function shown(value, blocked = '') {
  const text = String(value || '').trim();
  if (!text || text === blocked) return '';
  return text;
}

function shownGstin(...values) {
  for (const value of values) {
    const text = String(value || '').trim().toUpperCase();
    if (text && !PLACEHOLDER_GSTIN.has(text) && !/^27AAACB\d+F1Z5$/.test(text)) return text;
  }
  return '';
}

function charWidth(ch) {
  if (ch === ' ' || ch === '.' || ch === ':' || ch === ',') return 278;
  if (ch >= '0' && ch <= '9') return 556;
  if (ch === '-') return 333;
  return ch === ch.toUpperCase() && ch !== ch.toLowerCase() ? 720 : 500;
}

function textWidth(value, size) {
  return [...String(value)].reduce((sum, ch) => sum + charWidth(ch), 0) * size / 1000;
}

export function invoiceFileName(booking, hotel) {
  const hotelName = String(booking?.hotelName || hotel?.name || 'Hotel').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim() || 'Hotel';
  const reference = String(booking?.code || booking?.id || 'invoice').replace(/[\\/:*?"<>|]/g, '').trim() || 'invoice';
  return `${hotelName} invoice ${reference}.pdf`;
}

function invoiceAmounts(invoice, total) {
  const subtotal = Number(invoice?.subtotal);
  const tax = Number(invoice?.tax);
  const discount = Number(invoice?.discount || 0);
  const split = Number.isFinite(subtotal) && Number.isFinite(tax) && tax > 0 && Math.abs(subtotal + tax - discount - total) < 1;
  return { subtotal, tax, discount, split };
}

function invoiceRows(facts, invoice) {
  const total = Number(facts.total || 0);
  const amounts = invoiceAmounts(invoice, total);
  const nights = facts.nights ? `${facts.nights} night${facts.nights === 1 ? '' : 's'}` : '';
  const stay = [facts.room && facts.room !== 'Unassigned' ? facts.room : 'Accommodation', nights].filter(Boolean).join(', ');
  const items = Array.isArray(invoice?.items) && invoice.items.length
    ? invoice.items.map(item => ({ label: String(item.desc || 'Accommodation'), amount: Number(item.amount || 0) }))
    : [{ label: stay, amount: amounts.split ? amounts.subtotal : total }];
  const rows = items.map(item => ({ label: item.label, amount: formatMoney(item.amount) }));
  if (amounts.split) {
    const half = Number(invoice?.taxRate) > 0 ? ` ${Number(invoice.taxRate) / 2}%` : '';
    const cgst = Math.round(amounts.tax / 2);
    rows.push({ label: `CGST${half}`, amount: formatMoney(cgst) });
    rows.push({ label: `SGST${half}`, amount: formatMoney(amounts.tax - cgst) });
    if (amounts.discount > 0) rows.push({ label: 'Discount', amount: `-${formatMoney(amounts.discount)}` });
  }
  rows.push({ label: 'Total', amount: formatMoney(total), strong: true });
  rows.push({ label: 'Paid', amount: formatMoney(facts.paid) });
  rows.push({ label: 'Balance', amount: formatMoney(facts.balance) });
  return rows;
}

export function buildInvoicePdf(booking, invoice, hotel) {
  const facts = bookingFacts(booking, invoice, hotel);
  const hotelName = facts.hotel || 'BookStayo';
  const address = shown(hotel?.address, PLACEHOLDER_ADDRESS);
  const email = shown(hotel?.email || booking?.hotelEmail, PLACEHOLDER_EMAIL);
  const gstin = shownGstin(invoice?.gstin, hotel?.gstin);
  const contact = [facts.hotelPhone ? `Phone ${facts.hotelPhone}` : '', email, gstin ? `GSTIN ${gstin}` : ''].filter(Boolean).join('   ');
  const when = [
    facts.checkIn ? `${facts.checkIn}${facts.checkInTime ? ` at ${facts.checkInTime}` : ''}` : '',
    facts.checkOut ? `${facts.checkOut}${facts.checkOutTime ? ` at ${facts.checkOutTime}` : ''}` : ''
  ].filter(Boolean).join(' to ');
  const ops = [];
  const paint = (r, g, b) => ops.push(`${r} ${g} ${b} rg`);
  const draw = (x, y, size, font, value) => {
    ops.push(`BT /${font} ${size} Tf 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${pdfEscape(value)}) Tj ET`);
  };
  const drawRight = (right, y, size, font, value) => draw(right - textWidth(value, size), y, size, font, value);
  ops.push('0.067 0.094 0.153 rg', '0 786 595 56 re f');
  paint(1, 1, 1);
  draw(40, 814, 16, 'F2', hotelName.slice(0, 42));
  drawRight(555, 814, 11, 'F2', 'TAX INVOICE');
  paint(0.12, 0.16, 0.22);
  let y = 758;
  if (address) { draw(40, y, 10, 'F1', address); y -= 16; }
  if (contact) { draw(40, y, 10, 'F1', contact); y -= 16; }
  y -= 8;
  ops.push('0.80 0.84 0.88 RG', '0.6 w', `40 ${y} m 555 ${y} l S`);
  y -= 22;
  const meta = [
    ['Invoice', facts.invoiceId || 'Included with this booking'],
    ['Invoice date', formatStayDate(invoice?.date || booking?.createdDate || booking?.checkIn)],
    ['Booking', facts.id],
    ['Payment', facts.payment || 'Recorded']
  ];
  meta.forEach(([label, value]) => {
    paint(0.39, 0.45, 0.55);
    draw(40, y, 10, 'F1', label);
    paint(0.12, 0.16, 0.22);
    draw(140, y, 10, 'F2', value);
    y -= 16;
  });
  y -= 10;
  paint(0.39, 0.45, 0.55);
  draw(40, y, 9, 'F2', 'BILLED TO');
  draw(320, y, 9, 'F2', 'STAY');
  y -= 16;
  paint(0.12, 0.16, 0.22);
  [facts.guest, facts.phone, facts.email].filter(Boolean).forEach(line => { draw(40, y, 10, 'F1', line); y -= 14; });
  let stayY = y + 14 * [facts.guest, facts.phone, facts.email].filter(Boolean).length;
  [when, facts.room && facts.room !== 'Unassigned' ? `Room ${facts.room}` : '', facts.nights ? `${facts.nights} night${facts.nights === 1 ? '' : 's'}` : ''].filter(Boolean).forEach(line => {
    draw(320, stayY, 10, 'F1', line);
    stayY -= 14;
  });
  y = Math.min(y, stayY) - 16;
  paint(0.39, 0.45, 0.55);
  draw(40, y, 9, 'F2', 'DESCRIPTION');
  drawRight(555, y, 9, 'F2', 'AMOUNT');
  y -= 8;
  ops.push('0.80 0.84 0.88 RG', `40 ${y} m 555 ${y} l S`);
  y -= 18;
  invoiceRows(facts, invoice).forEach(row => {
    paint(0.12, 0.16, 0.22);
    draw(40, y, 10, row.strong ? 'F2' : 'F1', row.label.slice(0, 72));
    drawRight(555, y, 10, row.strong ? 'F2' : 'F1', row.amount);
    y -= 16;
  });
  y -= 12;
  paint(0.39, 0.45, 0.55);
  draw(40, y, 9, 'F1', `Tax invoice issued by ${hotelName}.`);
  const stream = ops.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj'
  ];
  let body = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach(object => {
    offsets.push(body.length);
    body += `${object}\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  offsets.slice(1).forEach(offset => { body += `${String(offset).padStart(10, '0')} 00000 n \n`; });
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(body);
}
