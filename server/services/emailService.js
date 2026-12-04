import nodemailer from 'nodemailer';
import { publicInvoiceNumber } from './invoiceCode.js';

// Cached transporter instance
let cachedTransporter = null;
let etherealAccount = null;

/**
 * Resolves SMTP configuration from explicit parameters or process.env (supporting Gmail & App Passwords)
 */
export function resolveSmtpConfig(customConfig = null) {
  const service = (customConfig?.service || process.env.SMTP_SERVICE || '').toLowerCase().trim();
  const rawHost = customConfig?.host || process.env.SMTP_HOST || '';
  const user = (customConfig?.user || process.env.SMTP_USER || process.env.GMAIL_USER || '').trim();
  const rawPass = customConfig?.pass || process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || process.env.GMAIL_PASS || '';
  // Strip whitespace from 16-character Google App Passwords (e.g. "abcd efgh ijkl mnop" -> "abcdefghijklmnop")
  const pass = String(rawPass || '').replace(/\s+/g, '').trim();

  const isGmail = service === 'gmail' || rawHost.includes('gmail') || user.toLowerCase().endsWith('@gmail.com');
  const host = rawHost || (isGmail ? 'smtp.gmail.com' : 'smtp.ethereal.email');
  const port = Number(customConfig?.port || process.env.SMTP_PORT) || (isGmail ? 465 : 587);
  const secure = customConfig?.secure != null
    ? Boolean(customConfig.secure)
    : (process.env.SMTP_SECURE === 'true' || port === 465);

  const from = customConfig?.from || process.env.SMTP_FROM || (user ? `"StayFlow Reservations" <${user}>` : '"StayFlow Hotel CRM" <reservations@bookstayo.com>');

  return {
    service: isGmail ? 'gmail' : (service || undefined),
    host,
    port,
    secure,
    user,
    pass,
    from,
    isGmail,
    hasAuth: Boolean(user && pass)
  };
}

/**
 * Creates a transporter instance based on resolved configuration.
 */
export async function createTransporterInstance(config) {
  if (config.hasAuth) {
    if (config.isGmail) {
      // Use Nodemailer's built-in Gmail service preset for robust App Password handling
      const transport = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: config.user,
          pass: config.pass
        }
      });
      return { transport, type: 'gmail', from: config.from };
    }

    // Custom SMTP server (e.g. SendGrid, Amazon SES, Outlook, private mail server)
    const transport = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass
      },
      tls: {
        rejectUnauthorized: false
      }
    });
    return { transport, type: 'custom_smtp', from: config.from };
  }

  // Fallback to test account (Ethereal) if no real credentials provided
  try {
    if (!etherealAccount) {
      etherealAccount = await nodemailer.createTestAccount();
      console.log(`[EmailService] Generated test Ethereal account: ${etherealAccount.user}`);
    }

    const transport = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: etherealAccount.user,
        pass: etherealAccount.pass
      }
    });
    return { transport, type: 'ethereal', from: config.from };
  } catch (err) {
    console.warn('[EmailService] Failed to reach Ethereal. Using JSON mock transporter:', err.message);
    return {
      transport: nodemailer.createTransport({ jsonTransport: true }),
      type: 'mock',
      from: config.from
    };
  }
}

/**
 * Creates or retrieves the default nodemailer transporter.
 */
export async function getTransporter(customConfig = null) {
  if (customConfig && (customConfig.user || customConfig.pass || customConfig.host)) {
    const resolved = resolveSmtpConfig(customConfig);
    const { transport } = await createTransporterInstance(resolved);
    return transport;
  }

  if (cachedTransporter) {
    return cachedTransporter;
  }

  const resolved = resolveSmtpConfig();
  const { transport, type } = await createTransporterInstance(resolved);
  cachedTransporter = transport;
  console.log(`[EmailService] Initialized default email transporter (${type}${resolved.user ? `: ${resolved.user}` : ''})`);
  return cachedTransporter;
}

/**
 * Verifies SMTP connection and authentication status
 */
export async function verifySmtpConnection(customConfig = null) {
  const config = resolveSmtpConfig(customConfig);
  if (!config.hasAuth) {
    return {
      success: false,
      configured: false,
      error: 'SMTP user and password / App Password are required to verify connection.'
    };
  }

  try {
    const { transport, type } = await createTransporterInstance(config);
    await transport.verify();
    return {
      success: true,
      configured: true,
      type: config.isGmail ? 'Gmail (App Password)' : 'Custom SMTP',
      user: config.user,
      host: config.host,
      port: config.port
    };
  } catch (err) {
    let hint = '';
    if (config.isGmail && (err.message.includes('Username and Password not accepted') || err.message.includes('BadCredentials') || err.message.includes('Invalid login'))) {
      hint = 'For Gmail, make sure you generated a 16-character App Password at https://myaccount.google.com/apppasswords with 2-Step Verification turned ON. Do NOT use your regular Google account password.';
    }
    return {
      success: false,
      configured: true,
      error: err.message,
      hint: hint || undefined
    };
  }
}

/**
 * Sends a generic transactional email with optional attachments
 */
export async function sendGenericEmail({ to, subject, html, text, from, attachments = [], customConfig = null }) {
  const recipient = (to || '').trim();
  if (!recipient || !recipient.includes('@')) {
    return { success: false, to: recipient, error: 'Invalid recipient email address.' };
  }

  const config = resolveSmtpConfig(customConfig);
  const { transport, from: defaultFrom } = await createTransporterInstance(config);
  const fromAddress = from || config.from || defaultFrom;

  try {
    const info = await transport.sendMail({
      from: fromAddress,
      to: recipient,
      subject,
      text: text || '',
      html: html || '',
      attachments
    });

    let previewUrl = null;
    try {
      previewUrl = nodemailer.getTestMessageUrl(info) || null;
    } catch (_) {}

    return {
      success: true,
      to: recipient,
      messageId: info.messageId,
      previewUrl,
      subject
    };
  } catch (err) {
    console.error(`[EmailService] Failed to send email to ${recipient}:`, err.message);
    let errorMsg = err.message;
    if (config.isGmail && (errorMsg.includes('Username and Password not accepted') || errorMsg.includes('Invalid login'))) {
      errorMsg += ' (Hint: Gmail requires a 16-character App Password from myaccount.google.com/apppasswords)';
    }
    return {
      success: false,
      to: recipient,
      error: errorMsg
    };
  }
}

/**
 * Builds the responsive HTML template for booking confirmation & tax invoice
 */
export function buildBookingEmailHtml({ booking, invoice }) {
  const hotelName = booking.hotelName || 'StayFlow Luxury Resort & Suites';
  const bookingId = booking.code || booking.id || 'BS-PENDING';
  const invoiceId = publicInvoiceNumber(invoice) || 'Pending';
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
          ${booking.hotelPhone ? `<tr>
            <td class="details-label">Hotel phone:</td>
            <td class="details-value">${booking.hotelPhone}</td>
          </tr>` : ''}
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
          📞 24/7 Front Desk: ${booking.hotelPhone || 'the hotel front desk'} &bull; ✉️ ${booking.hotelEmail || 'info@bookstayo.com'}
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
  const bookingId = booking.code || booking.id || 'BS-PENDING';
  const invoiceId = publicInvoiceNumber(invoice) || 'Pending';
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
- Check-in: ${checkIn} (from ${booking.checkInTime || '14:00'})
- Check-out: ${checkOut} (until ${booking.checkOutTime || '11:00'})
- Stay Duration: ${nights} Night(s)

INVOICE SUMMARY (#${invoiceId}):
- Total Amount (incl. 12% GST): ₹${total.toLocaleString('en-IN')}
- Amount Paid: ₹${paid.toLocaleString('en-IN')}
- Balance Due: ₹${balance.toLocaleString('en-IN')}
- Status: ${balance <= 0 ? 'PAID IN FULL' : 'PAYMENT DUE ON ARRIVAL'}

Check-in Instructions:
Please carry a valid Govt. Photo ID proof at the time of check-in.
For any queries or airport transfers, contact us at ${booking.hotelPhone || 'the hotel front desk'} or ${booking.hotelEmail || 'info@bookstayo.com'}.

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
export async function sendBookingConfirmationEmail({ booking, invoice, customEmail, customConfig = null, attachments = [] }) {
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
  const subject = `Booking Confirmed #${booking.code || booking.id} - ${hotelName} (Tax Invoice #${invoice?.id || 'Folio'})`;
  const html = buildBookingEmailHtml({ booking, invoice });
  const text = buildBookingEmailPlainText({ booking, invoice });

  try {
    const config = resolveSmtpConfig(customConfig);
    const { transport, from: defaultFrom } = await createTransporterInstance(config);
    const fromAddress = customConfig?.from || process.env.SMTP_FROM || defaultFrom;

    const info = await transport.sendMail({
      from: fromAddress,
      to: recipient,
      subject,
      text,
      html,
      attachments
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

/**
 * Builds responsive HTML template for Quotation Proposal
 */
export function buildQuotationEmailHtml({ quotation, publicUrl = '' }) {
  const hotelName = quotation.hotelName || 'Grand Hotel & Suites';
  const clientName = quotation.clientName || 'Valued Guest';
  const currency = quotation.currency || '₹';
  const items = quotation.items || [];

  const itemsRows = items.map((it, idx) => `
    <tr>
      <td style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; font-size: 13px; color: #1e293b;">${idx + 1}. ${it.desc || 'Service Item'}</td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; font-size: 12px; color: #64748b; text-align: center;">${it.sac || '996311'}</td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; font-size: 13px; color: #1e293b; text-align: center;">${it.qty || 1}</td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; font-size: 13px; color: #1e293b; text-align: right;">${currency}${Number(it.rate || 0).toLocaleString('en-IN')}</td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; font-size: 13px; font-weight: 700; color: #0f172a; text-align: right;">${currency}${Number(it.amount || 0).toLocaleString('en-IN')}</td>
    </tr>
  `).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Quotation #${quotation.id} - ${hotelName}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
    .card { max-width: 650px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
    .header { background: linear-gradient(135deg, #1e293b, #0f172a); color: #ffffff; padding: 32px 28px; }
    .badge { display: inline-block; background: #84cc16; color: #1e293b; font-size: 11px; font-weight: 800; text-transform: uppercase; padding: 4px 10px; border-radius: 20px; letter-spacing: 0.5px; }
    .content { padding: 28px; }
    .grid { display: table; width: 100%; margin-bottom: 24px; }
    .col { display: table-cell; width: 50%; vertical-align: top; }
    .table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    .table th { background: #f8fafc; padding: 10px 12px; font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; text-align: left; border-bottom: 2px solid #e2e8f0; }
    .btn { display: inline-block; background: #65a30d; color: #ffffff !important; padding: 14px 28px; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 14px; text-align: center; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-top: 20px; font-size: 13px; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <span class="badge">Official Hotel Proposal</span>
      <h1 style="margin: 12px 0 4px; font-size: 24px; font-weight: 800;">${hotelName}</h1>
      <p style="margin: 0; font-size: 14px; opacity: 0.85;">Quotation Ref: <strong>#${quotation.id}</strong> • Date: ${quotation.date || new Date().toISOString().split('T')[0]}</p>
    </div>

    <div class="content">
      <p style="font-size: 15px; margin-top: 0;">Dear <strong>${clientName}</strong>,</p>
      <p style="font-size: 13.5px; color: #475569; line-height: 1.6;">
        Thank you for choosing ${hotelName}. We are delighted to share our exclusive accommodation proposal for your upcoming stay.
      </p>

      <div class="grid">
        <div class="col" style="padding-right: 12px;">
          <h4 style="margin: 0 0 6px; font-size: 12px; text-transform: uppercase; color: #64748b;">Stay Details</h4>
          <p style="margin: 0; font-size: 13px; line-height: 1.5;">
            <strong>Check-in:</strong> ${quotation.checkIn || 'TBD'}<br>
            <strong>Check-out:</strong> ${quotation.checkOut || 'TBD'}<br>
            <strong>Duration:</strong> ${quotation.nights || 1} Night(s)<br>
            <strong>Room Type:</strong> ${quotation.roomType || 'Deluxe Room'} (${quotation.roomsCount || 1} Room(s))<br>
            <strong>Meal Plan:</strong> ${quotation.mealPlan || 'EP'}
          </p>
        </div>
        <div class="col" style="padding-left: 12px;">
          <h4 style="margin: 0 0 6px; font-size: 12px; text-transform: uppercase; color: #64748b;">Client & Validity</h4>
          <p style="margin: 0; font-size: 13px; line-height: 1.5;">
            <strong>Guest:</strong> ${clientName}<br>
            ${quotation.clientCompany ? `<strong>Company:</strong> ${quotation.clientCompany}<br>` : ''}
            <strong>Valid Until:</strong> <span style="color: #b91c1c; font-weight: 700;">${quotation.validUntil || '7 Days from Issue'}</span><br>
            <strong>Status:</strong> ${quotation.status || 'Active'}
          </p>
        </div>
      </div>

      <h4 style="margin: 20px 0 8px; font-size: 13px; text-transform: uppercase; color: #475569;">Price Breakdown</h4>
      <table class="table">
        <thead>
          <tr>
            <th>Description</th>
            <th style="text-align: center;">SAC</th>
            <th style="text-align: center;">Qty</th>
            <th style="text-align: right;">Rate</th>
            <th style="text-align: right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows}
        </tbody>
      </table>

      <!-- Totals -->
      <div style="margin-top: 16px; margin-left: auto; width: 280px; font-size: 13px;">
        <div style="display: flex; justify-content: space-between; padding: 4px 0; color: #64748b;">
          <span>Subtotal:</span>
          <span>${currency}${Number(quotation.subtotal || 0).toLocaleString('en-IN')}</span>
        </div>
        ${quotation.discount ? `
        <div style="display: flex; justify-content: space-between; padding: 4px 0; color: #16a34a;">
          <span>Special Discount:</span>
          <span>-${currency}${Number(quotation.discount).toLocaleString('en-IN')}</span>
        </div>` : ''}
        <div style="display: flex; justify-content: space-between; padding: 4px 0; color: #64748b;">
          <span>GST (${quotation.taxRate || 12}%):</span>
          <span>${currency}${Number(quotation.tax || 0).toLocaleString('en-IN')}</span>
        </div>
        <div style="display: flex; justify-content: space-between; padding: 8px 0; border-top: 2px solid #0f172a; font-size: 16px; font-weight: 800; color: #0f172a;">
          <span>Grand Total:</span>
          <span>${currency}${Number(quotation.total || 0).toLocaleString('en-IN')}</span>
        </div>
        ${quotation.advanceRequired ? `
        <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 12px; color: #ea580c; font-weight: 700;">
          <span>Advance to Guarantee:</span>
          <span>${currency}${Number(quotation.advanceRequired).toLocaleString('en-IN')}</span>
        </div>` : ''}
      </div>

      ${publicUrl ? `
      <div style="text-align: center; margin: 32px 0 16px;">
        <a href="${publicUrl}" target="_blank" class="btn">View & Accept Quotation Online →</a>
      </div>
      ` : ''}

      ${quotation.inclusions ? `
      <div class="box">
        <strong style="color: #0f172a;">Complimentary Inclusions:</strong><br>
        <div style="white-space: pre-line; color: #334155; margin-top: 4px;">${quotation.inclusions}</div>
      </div>` : ''}

      ${quotation.terms ? `
      <div class="box" style="margin-top: 12px;">
        <strong style="color: #0f172a;">Terms & Policies:</strong><br>
        <div style="white-space: pre-line; color: #475569; margin-top: 4px; font-size: 12px;">${quotation.terms}</div>
      </div>` : ''}

      ${quotation.bankDetails?.accountNumber ? `
      <div class="box" style="margin-top: 12px; background: #f0fdf4; border-color: #bbf7d0;">
        <strong style="color: #166534;">Direct Payment / Bank Transfer:</strong><br>
        <span style="font-size: 12px; color: #14532d;">
          Bank: ${quotation.bankDetails.bankName || 'HDFC Bank'} • Account: ${quotation.bankDetails.accountNumber} • IFSC: ${quotation.bankDetails.ifsc || 'HDFC0001234'}<br>
          Account Name: ${quotation.bankDetails.accountName || hotelName} • UPI ID: ${quotation.bankDetails.upiId || 'hotel@bank'}
        </span>
      </div>` : ''}

      <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; text-align: center;">
        <p style="margin: 0;">This is an official computer-generated quotation issued by <strong>${hotelName}</strong>.</p>
        <p style="margin: 4px 0 0;">Questions? Contact our reservations team at ${quotation.hotelContact?.phone || '+91 98765 43210'} or ${quotation.hotelContact?.email || 'reservations@bookstayo.com'}</p>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Sends quotation proposal email to guest / client
 */
export async function sendQuotationEmail({ quotation, customEmail, publicUrl, customConfig = null }) {
  const recipient = (customEmail || quotation.clientEmail || '').trim();

  if (!recipient || !recipient.includes('@')) {
    return {
      success: false,
      to: recipient,
      error: 'No valid recipient email address provided.'
    };
  }

  const hotelName = quotation.hotelName || 'StayFlow Hotel';
  const subject = `Hotel Accommodation Proposal #${quotation.id} - ${hotelName}`;
  const html = buildQuotationEmailHtml({ quotation, publicUrl });
  const text = `Dear ${quotation.clientName || 'Guest'},\n\nThank you for choosing ${hotelName}. Here is your accommodation quotation #${quotation.id}.\nTotal Amount: ${quotation.currency || '₹'}${quotation.total}\nValid Until: ${quotation.validUntil || '7 days'}\n\nView online: ${publicUrl || 'Contact Hotel'}\n\nBest regards,\n${hotelName}`;

  try {
    const config = resolveSmtpConfig(customConfig);
    const { transport, from: defaultFrom } = await createTransporterInstance(config);
    const fromAddress = customConfig?.from || process.env.SMTP_FROM || defaultFrom;

    const info = await transport.sendMail({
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

    return {
      success: true,
      to: recipient,
      messageId: info.messageId,
      previewUrl,
      subject
    };
  } catch (err) {
    console.error(`[EmailService] Failed to send quotation email to ${recipient}:`, err.message);
    let errorMsg = err.message;
    if (err.message.includes('Username and Password not accepted') || err.message.includes('Invalid login')) {
      errorMsg += ' (Hint: Gmail requires a 16-character App Password generated at myaccount.google.com/apppasswords)';
    }
    return {
      success: false,
      to: recipient,
      error: errorMsg
    };
  }
}

