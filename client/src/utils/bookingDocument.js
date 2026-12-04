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

const INVOICE_UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function publicInvoiceNumber(invoice) {
  const code = String(invoice?.code || '').trim();
  if (code && !INVOICE_UUID.test(code) && code.length <= 20) return code;
  const id = String(invoice?.id || '').trim();
  if (!id || INVOICE_UUID.test(id) || id.length > 20) return '';
  return id;
}

export function publicBookingId(booking) {
  const code = String(booking?.code || '').trim();
  if (code) return code;
  return String(booking?.id || booking?.resId || '');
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
    id: publicBookingId(booking),
    invoiceId: publicInvoiceNumber(invoice),
    total: invoice?.total ?? booking.amount ?? 0,
    paid: invoice?.paidAmount ?? booking.paidAmount ?? 0,
    balance: invoice?.balance ?? booking.balance ?? 0,
    payment: booking.paymentStatus || invoice?.status || '',
    address: invoice?.guestAddress || ''
  };
}

export function confirmationText(booking, invoice, hotel, invoiceUrl) {
  const facts = bookingFacts(booking, invoice, hotel);
  const nights = facts.nights ? ` (${facts.nights} night${facts.nights === 1 ? '' : 's'})` : '';
  const link = String(invoiceUrl || '').trim();
  return [
    `Hello ${facts.guest}, we have received your booking at ${facts.hotel || 'BookStayo'}.`,
    `You are booked from ${facts.checkIn}${facts.checkInTime ? ` at ${facts.checkInTime}` : ''} to ${facts.checkOut}${facts.checkOutTime ? ` at ${facts.checkOutTime}` : ''}${nights}.`,
    `Room ${facts.room} is assigned for this stay.`,
    facts.hotelPhone ? `Hotel phone: ${facts.hotelPhone}.` : '',
    facts.phone ? `Guest phone: ${facts.phone}.` : '',
    `Booking reference: ${facts.id}.`,
    facts.invoiceId ? `Invoice ${facts.invoiceId}.` : '',
    `Total ${formatMoney(facts.total)}. Payment: ${facts.payment || 'recorded'}.`,
    link ? `To download your invoice, click here:\n${link}` : '',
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
  const contact = [facts.hotelPhone ? `Phone ${facts.hotelPhone}` : '', email, gstin ? `GSTIN ${gstin}` : ''].filter(Boolean).join('  |  ');
  const when = [
    facts.checkIn ? `${facts.checkIn}${facts.checkInTime ? ` ${facts.checkInTime}` : ''}` : '',
    facts.checkOut ? `${facts.checkOut}${facts.checkOutTime ? ` ${facts.checkOutTime}` : ''}` : ''
  ].filter(Boolean).join(' to ');
  const ops = [];
  const paint = (r, g, b) => ops.push(`${r} ${g} ${b} rg`);
  const box = (x, y, w, h) => ops.push(`${x} ${y} ${w} ${h} re f`);
  const draw = (x, y, size, font, value) => {
    ops.push(`BT /${font} ${size} Tf 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${pdfEscape(value)}) Tj ET`);
  };
  const drawRight = (right, y, size, font, value) => draw(right - textWidth(value, size), y, size, font, value);
  paint(0.086, 0.220, 0.169);
  box(0, 776, 595, 66);
  paint(0.62, 0.76, 0.28);
  box(0, 772, 595, 4);
  paint(1, 1, 1);
  draw(36, 808, 16, 'F2', hotelName.slice(0, 36));
  drawRight(559, 812, 8, 'F1', 'TAX INVOICE');
  drawRight(559, 796, 11, 'F2', facts.invoiceId || '');
  paint(0.29, 0.36, 0.33);
  let y = 748;
  if (address) { draw(36, y, 9, 'F1', address.slice(0, 88)); y -= 13; }
  if (contact) { draw(36, y, 9, 'F1', contact.slice(0, 96)); y -= 14; }
  y -= 8;
  const meta = [
    ['Invoice no.', facts.invoiceId || 'Pending'],
    ['Invoice date', formatStayDate(invoice?.date || booking?.createdDate || booking?.checkIn) || ''],
    ['Booking', facts.id || ''],
    ['Payment', facts.payment || 'Recorded']
  ];
  paint(0.96, 0.97, 0.95);
  box(36, y - 36, 523, 48);
  meta.forEach(([label, value], index) => {
    const x = 48 + (index % 2) * 250;
    const row = y - Math.floor(index / 2) * 18;
    paint(0.40, 0.46, 0.43);
    draw(x, row, 8, 'F1', label);
    paint(0.10, 0.16, 0.14);
    draw(x + 68, row, 9, 'F2', String(value).slice(0, 24));
  });
  y -= 58;
  paint(0.40, 0.46, 0.43);
  draw(36, y, 8, 'F2', 'BILLED TO');
  draw(320, y, 8, 'F2', 'STAY');
  y -= 16;
  paint(0.10, 0.16, 0.14);
  const billed = [facts.guest, facts.phone, facts.email].filter(Boolean);
  const stay = [when, facts.room && facts.room !== 'Unassigned' ? `Room ${facts.room}` : '', facts.nights ? `${facts.nights} night${facts.nights === 1 ? '' : 's'}` : ''].filter(Boolean);
  const lines = Math.max(billed.length, stay.length, 1);
  for (let index = 0; index < lines; index += 1) {
    if (billed[index]) draw(36, y, 10, 'F1', billed[index].slice(0, 40));
    if (stay[index]) draw(320, y, 10, 'F1', stay[index].slice(0, 42));
    y -= 14;
  }
  y -= 12;
  paint(0.086, 0.220, 0.169);
  box(36, y - 6, 523, 20);
  paint(1, 1, 1);
  draw(48, y, 8, 'F2', 'DESCRIPTION');
  drawRight(547, y, 8, 'F2', 'AMOUNT');
  y -= 24;
  invoiceRows(facts, invoice).forEach(row => {
    if (y < 78) return;
    if (row.strong) {
      paint(0.94, 0.96, 0.93);
      box(36, y - 5, 523, 18);
    }
    paint(0.10, 0.16, 0.14);
    draw(48, y, 10, row.strong ? 'F2' : 'F1', row.label.slice(0, 64));
    drawRight(547, y, 10, row.strong ? 'F2' : 'F1', row.amount);
    y -= 18;
  });
  y = Math.max(y - 16, 52);
  paint(0.40, 0.46, 0.43);
  draw(36, y, 8, 'F1', `Tax invoice issued by ${hotelName}.`.slice(0, 90));
  paint(0.086, 0.220, 0.169);
  box(0, 0, 595, 32);
  paint(1, 1, 1);
  draw(36, 13, 9, 'F1', 'Powered by BookStayo');
  drawRight(559, 13, 9, 'F2', 'bookstayo.com');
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
