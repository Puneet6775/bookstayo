import nodemailer from 'nodemailer';

// Cached transporter instance
let cachedTransporter = null;
let etherealAccount = null;

/**
 * Creates or retrieves the nodemailer transporter.
 * If SMTP credentials exist in process.env, uses real SMTP.
 * Otherwise, creates an Ethereal test account with auto-preview URLs.
 */
async function getTransporter() {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASS,
    SMTP_SECURE
  } = process.env;

  // 1. If user supplied real SMTP credentials in .env
  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    cachedTransporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: SMTP_SECURE === 'true' || Number(SMTP_PORT) === 465,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS
      }
    });
    console.log(`[EmailService] Configured custom SMTP transporter (${SMTP_HOST}:${SMTP_PORT || 587})`);
    return cachedTransporter;
  }

  // 2. Fallback to Ethereal test account (for seamless testing without credentials)
  try {
    if (!etherealAccount) {
      etherealAccount = await nodemailer.createTestAccount();
      console.log(`[EmailService] Generated test Ethereal account: ${etherealAccount.user}`);
    }

    cachedTransporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: etherealAccount.user,
        pass: etherealAccount.pass
      }
    });

    return cachedTransporter;
  } catch (err) {
    console.warn('[EmailService] Failed to create Ethereal account. Using simulated transporter fallback:', err.message);
    // Simulated JSON fallback transporter if network is blocked
    cachedTransporter = nodemailer.createTransport({
      jsonTransport: true
    });
    return cachedTransporter;
  }
}

/**
 * Builds the responsive HTML template for booking confirmation & tax invoice
 */
export function buildBookingEmailHtml({ booking, invoice }) {
  const hotelName = booking.hotelName || 'StayFlow Luxury Resort & Suites';
  const bookingId = booking.id || 'BK-PENDING';
  const invoiceId = invoice?.id || `INV-${bookingId.replace('BK-', '')}`;
  const guestName = booking.guest || 'Valued Guest';
  const guestEmail = booking.email || invoice?.guestEmail || 'guest@example.com';
  const guestPhone = booking.phone || 'N/A';
  const roomNumber = booking.roomNumber || '101';
  const roomType = booking.roomType || 'Deluxe Room';
  const checkIn = booking.checkIn || 'Today';
  const checkOut = booking.checkOut || 'N/A';
  const nights = Number(booking.nights) || 1;
  const adults = Number(booking.adults) || 2;
  const children = Number(booking.children) || 0;
  const specialRequests = booking.specialRequests || 'None specified';

  const subtotal = Number(invoice?.subtotal ?? booking.amount ?? 0);
  const tax = Number(invoice?.tax ?? Math.round(subtotal * 0.12));
  const cgst = Math.round(tax / 2);
  const sgst = tax - cgst;
  const discount = Number(invoice?.discount ?? 0);
  const total = Number(invoice?.total ?? (subtotal + tax - discount));
  const paidAmount = Number(invoice?.paidAmount ?? booking.paidAmount ?? 0);
  const balance = Number(invoice?.balance ?? Math.max(0, total - paidAmount));
  const isPaid = balance <= 0 || invoice?.status === 'Paid' || booking.paymentStatus === 'PAID';
  const paymentMethod = invoice?.paymentMethod || (paidAmount > 0 ? 'Card / UPI' : 'Pay at Check-in');
  const invoiceDate = invoice?.date || booking.createdDate || new Date().toISOString().split('T')[0];

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Booking Confirmation & Invoice #${bookingId}</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; -webkit-font-smoothing: antialiased; }
    table { border-collapse: collapse; width: 100%; }
    .email-container { max-width: 650px; margin: 30px auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
    .header { background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 32px 30px; text-align: center; color: #ffffff; }
    .brand-badge { display: inline-block; background-color: rgba(132, 204, 22, 0.2); border: 1px solid #84cc16; color: #bef264; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; padding: 4px 12px; rounded: 20px; border-radius: 20px; margin-bottom: 12px; }
    .header h1 { margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; color: #ffffff; }
    .header p { margin: 6px 0 0; font-size: 13px; color: #94a3b8; }
    
    .content { padding: 30px; }
    
    .status-banner { background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 16px 20px; margin-bottom: 24px; display: flex; align-items: center; justify-content: space-between; }
    .status-title { font-size: 14px; font-weight: 700; color: #166534; margin: 0; }
    .status-desc { font-size: 12px; color: #15803d; margin: 2px 0 0; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; }
    .badge-paid { background-color: #dcfce7; color: #15803d; border: 1px solid #86efac; }
    .badge-pending { background-color: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
    
    .section-title { font-size: 14px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.75px; color: #475569; margin: 24px 0 12px; border-bottom: 2px solid #f1f5f9; padding-bottom: 6px; }
    
    .details-table td { padding: 8px 12px; font-size: 13px; vertical-align: top; }
    .details-label { color: #64748b; font-weight: 600; width: 35%; }
    .details-value { color: #0f172a; font-weight: 700; }
    
    .grid-box { background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 20px; }
    
    /* Invoice Table */
    .invoice-table { width: 100%; margin: 12px 0 16px; font-size: 13px; }
    .invoice-table th { background-color: #f8fafc; padding: 10px 12px; text-align: left; font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; border-bottom: 2px solid #e2e8f0; }
    .invoice-table td { padding: 12px; border-bottom: 1px solid #f1f5f9; color: #1e293b; }
    .text-right { text-align: right; }
    
    .totals-row td { padding: 6px 12px; font-size: 13px; }
    .grand-total { font-size: 16px !important; font-weight: 800 !important; color: #0f172a !important; border-top: 2px solid #cbd5e1; padding-top: 10px !important; }
    
    .info-card { background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px; padding: 16px; margin-top: 24px; font-size: 12px; color: #1e40af; line-height: 1.5; }
    .info-card strong { color: #1e3a8a; }
    
    .footer { background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 24px; text-align: center; font-size: 12px; color: #64748b; }
    .footer a { color: #65a30d; text-decoration: none; font-weight: 600; }
    
    .cta-button { display: inline-block; background-color: #84cc16; color: #ffffff !important; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-size: 13px; font-weight: 700; margin: 16px 0; }
  </style>
</head>
<body>
  <div class="email-container">
    <!-- Header -->
    <div class="header">
      <div class="brand-badge">BookStayo Verified Reservation</div>
      <h1>${hotelName}</h1>
      <p>Official Booking Confirmation & Tax Folio</p>
    </div>

    <!-- Body -->
    <div class="content">
      <!-- Status Box -->
      <table style="margin-bottom: 20px;">
        <tr>
          <td>
            <div class="status-banner">
              <div>
                <p class="status-title">Reservation Confirmed</p>
                <p class="status-desc">Thank you, ${guestName}! We look forward to welcoming you.</p>
              </div>
              <div style="text-align: right;">
                <span class="badge ${isPaid ? 'badge-paid' : 'badge-pending'}">
                  ${isPaid ? 'Paid in Full' : `₹${balance.toLocaleString('en-IN')} Due`}
                </span>
              </div>
            </div>
          </td>
        </tr>
      </table>

      <!-- 1. Stay Summary -->
      <div class="section-title">Stay & Room Details</div>
      <div class="grid-box">
        <table class="details-table">
          <tr>
            <td class="details-label">Booking Reference:</td>
            <td class="details-value" style="color: #65a30d;">#${bookingId}</td>
          </tr>
          <tr>
            <td class="details-label">Property:</td>
            <td class="details-value">${hotelName}</td>
          </tr>
          <tr>
            <td class="details-label">Assigned Room:</td>
            <td class="details-value">Room ${roomNumber} (${roomType})</td>
          </tr>
          <tr>
            <td class="details-label">Check-In Date:</td>
            <td class="details-value">${checkIn} (from ${booking.checkInTime || '14:00'} hrs)</td>
          </tr>
          <tr>
            <td class="details-label">Check-Out Date:</td>
            <td class="details-value">${checkOut} (until ${booking.checkOutTime || '11:00'} hrs)</td>
          </tr>
          ${booking.assignedStaff ? `
          <tr>
            <td class="details-label">Assigned Sales / Host:</td>
            <td class="details-value">${booking.assignedStaff}</td>
          </tr>` : ''}
          <tr>
            <td class="details-label">Duration:</td>
            <td class="details-value">${nights} Night(s) &bull; ${adults} Adult(s)${children > 0 ? `, ${children} Child` : ''}</td>
          </tr>
          <tr>
            <td class="details-label">Guest Contact:</td>
            <td class="details-value">${guestName} &bull; ${guestPhone} &bull; ${guestEmail}</td>
          </tr>
          ${specialRequests && specialRequests !== 'None' ? `
          <tr>
            <td class="details-label">Special Requests:</td>
            <td class="details-value" style="font-style: italic; color: #475569;">${specialRequests}</td>
          </tr>` : ''}
        </table>
      </div>

      <!-- 2. Official Tax Invoice -->
      <div class="section-title">GST Tax Invoice #${invoiceId}</div>
      <p style="font-size: 11px; color: #64748b; margin: -4px 0 12px;">
        Invoice Date: ${invoiceDate} &bull; Place of Supply: India &bull; GSTIN: 27AAACB1234F1Z5
      </p>

      <table class="invoice-table">
        <thead>
          <tr>
            <th>Description</th>
            <th class="text-right">Rate (₹)</th>
            <th class="text-right">Qty</th>
            <th class="text-right">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <strong>${roomType} Accommodation</strong>
              <br /><span style="font-size: 11px; color: #64748b;">SAC 996311 &bull; Room ${roomNumber} (${nights} Nights)</span>
            </td>
            <td class="text-right">₹${Math.round(subtotal / Math.max(1, nights)).toLocaleString('en-IN')}</td>
            <td class="text-right">${nights}</td>
            <td class="text-right">₹${subtotal.toLocaleString('en-IN')}</td>
          </tr>
        </tbody>
      </table>

      <!-- Totals -->
      <div style="background-color: #f8fafc; border-radius: 10px; padding: 12px 16px; border: 1px solid #e2e8f0;">
        <table class="totals-row">
          <tr>
            <td style="color: #64748b;">Taxable Subtotal</td>
            <td class="text-right font-semibold">₹${subtotal.toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td style="color: #64748b;">CGST (6%)</td>
            <td class="text-right">₹${cgst.toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td style="color: #64748b;">SGST (6%)</td>
            <td class="text-right">₹${sgst.toLocaleString('en-IN')}</td>
          </tr>
          ${discount > 0 ? `
          <tr>
            <td style="color: #15803d; font-weight: 600;">Promo / Loyalty Discount</td>
            <td class="text-right" style="color: #15803d; font-weight: 600;">-₹${discount.toLocaleString('en-IN')}</td>
          </tr>` : ''}
          <tr class="grand-total">
            <td>Grand Total (Net Payable)</td>
            <td class="text-right">₹${total.toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td style="color: #15803d; font-weight: 700; padding-top: 8px;">Amount Paid</td>
            <td class="text-right" style="color: #15803d; font-weight: 700; padding-top: 8px;">₹${paidAmount.toLocaleString('en-IN')} (${paymentMethod})</td>
          </tr>
          <tr>
            <td style="color: ${balance > 0 ? '#b45309' : '#15803d'}; font-weight: 800;">Balance Due</td>
            <td class="text-right" style="color: ${balance > 0 ? '#b45309' : '#15803d'}; font-weight: 800;">
              ₹${balance.toLocaleString('en-IN')}
            </td>
          </tr>
        </table>
      </div>

      <!-- Instructions & Policies -->
      <div class="info-card">
        <strong>📌 Important Check-In Guidelines:</strong>
        <ul style="margin: 6px 0 0; padding-left: 18px;">
          <li>All Indian guests are requested to present a valid Govt. Photo ID (Aadhaar / Passport / Driving License) at check-in.</li>
          <li>Standard check-in starts at 02:00 PM; check-out is before 11:00 AM.</li>
          <li>For early check-in or airport transfer assistance, please notify front desk 24 hours prior.</li>
        </ul>
      </div>

      <div style="text-align: center; margin-top: 24px;">
        <p style="font-size: 13px; color: #64748b; margin-bottom: 8px;">Need to modify your reservation or talk to our front desk?</p>
        <p style="font-size: 14px; font-weight: 700; color: #0f172a; margin: 0;">
          📞 24/7 Front Desk: +91 98765 43210 &bull; ✉️ reservations@bookstayo.com
        </p>
      </div>
    </div>

    <!-- Footer -->
    <div class="footer">
      <p style="margin: 0 0 6px;">
        This is an official computer-generated confirmation & tax invoice issued by <strong>${hotelName}</strong>.
      </p>
      <p style="margin: 0; font-size: 11px; color: #94a3b8;">
        Powered by <a href="https://bookstayo.com" target="_blank">BookStayo PMS & Hospitality Suite</a> &bull; All Rights Reserved 2026.
      </p>
    </div>
  </div>
</body>
</html>
`;
}

/**
 * Builds a clean plaintext fallback for email clients that do not render HTML.
 */
export function buildBookingEmailPlainText({ booking, invoice }) {
  const hotelName = booking.hotelName || 'StayFlow Luxury Resort & Suites';
  const bookingId = booking.id || 'BK-PENDING';
  const invoiceId = invoice?.id || 'INV-PENDING';
  const guestName = booking.guest || 'Valued Guest';
  const roomNumber = booking.roomNumber || '101';
  const roomType = booking.roomType || 'Deluxe';
  const checkIn = booking.checkIn || 'N/A';
  const checkOut = booking.checkOut || 'N/A';
  const nights = Number(booking.nights) || 1;
  const total = Number(invoice?.total ?? booking.amount ?? 0);
  const paid = Number(invoice?.paidAmount ?? booking.paidAmount ?? 0);
  const balance = Number(invoice?.balance ?? (total - paid));

  return `
=====================================================
BOOKING CONFIRMATION & TAX INVOICE #${bookingId}
${hotelName}
=====================================================

Dear ${guestName},

Thank you for choosing ${hotelName}. Your reservation is confirmed!

STAY DETAILS:
- Booking Reference: #${bookingId}
- Assigned Room: Room ${roomNumber} (${roomType})
- Check-in: ${checkIn} (from 14:00)
- Check-out: ${checkOut} (until 11:00)
- Stay Duration: ${nights} Night(s)

INVOICE SUMMARY (#${invoiceId}):
- Total Amount (incl. 12% GST): ₹${total.toLocaleString('en-IN')}
- Amount Paid: ₹${paid.toLocaleString('en-IN')}
- Balance Due: ₹${balance.toLocaleString('en-IN')}
- Status: ${balance <= 0 ? 'PAID IN FULL' : 'PAYMENT DUE ON ARRIVAL'}

Check-in Instructions:
Please carry a valid Govt. Photo ID proof at the time of check-in.
For any queries or airport transfers, contact us at +91 98765 43210 or reservations@bookstayo.com.

Warm regards,
Front Desk & Reservations Team
${hotelName}
Powered by BookStayo
`;
}

/**
 * Main function to send booking confirmation email with itemized tax invoice.
 * @param {Object} params
 * @param {Object} params.booking - Booking document / object
 * @param {Object} params.invoice - Invoice document / object
 * @param {string} [params.customEmail] - Optional override email recipient
 * @returns {Promise<{ success: boolean, to: string, messageId?: string, previewUrl?: string, error?: string }>}
 */
export async function sendBookingConfirmationEmail({ booking, invoice, customEmail }) {
  const recipient = (customEmail || booking.email || invoice?.guestEmail || '').trim();

  if (!recipient || !recipient.includes('@')) {
    console.warn(`[EmailService] Skipping email dispatch: No valid recipient found for booking ${booking.id}`);
    return {
      success: false,
      to: recipient,
      error: 'No valid recipient email address found'
    };
  }

  const hotelName = booking.hotelName || 'StayFlow Hotel';
  const subject = `Booking Confirmed #${booking.id} - ${hotelName} (Tax Invoice #${invoice?.id || 'Folio'})`;
  const html = buildBookingEmailHtml({ booking, invoice });
  const text = buildBookingEmailPlainText({ booking, invoice });
  const fromAddress = process.env.SMTP_FROM || `"StayFlow Reservations" <reservations@bookstayo.com>`;

  try {
    const transporter = await getTransporter();

    const info = await transporter.sendMail({
      from: fromAddress,
      to: recipient,
      subject,
      text,
      html
    });

    let previewUrl = null;
    try {
      previewUrl = nodemailer.getTestMessageUrl(info) || null;
    } catch (_) {}

    console.log(`[EmailService] ✓ Email & Invoice sent successfully to ${recipient} (MessageID: ${info.messageId})`);
    if (previewUrl) {
      console.log(`[EmailService] 🔗 Preview Email Online: ${previewUrl}`);
    }

    return {
      success: true,
      to: recipient,
      messageId: info.messageId,
      previewUrl,
      subject
    };
  } catch (err) {
    console.error(`[EmailService] ✗ Failed to send email to ${recipient}:`, err.message);
    // Don't crash the server - return graceful error object
    return {
      success: false,
      to: recipient,
      error: err.message
    };
  }
}
