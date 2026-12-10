import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { api } from '../../api/client';
import { publicBookingId } from '../../utils/bookingDocument';
import {
  Printer,
  Share2,
  Download,
  Building2,
  CreditCard,
  QrCode,
  ShieldCheck,
  FileText,
  CheckCircle2,
  Phone,
  Mail,
  MapPin,
  Globe,
  Send,
  Edit
} from 'lucide-react';
import { canEmail, openEmail, openWhatsApp } from '../../utils/contact';
import { numberToWords } from '../../utils/format';
import { initiateRazorpayPayment } from '../../utils/razorpay';
import confetti from 'canvas-confetti';

export function QuickFolioModal({
  isOpen,
  onClose,
  invoice,
  hotels = [],
  onEditInvoice,
  onPayBalance,
  onPaymentCompleted
}) {
  if (!isOpen || !invoice) return null;

  // Matching hotel details
  const matchingHotel = hotels.find(h =>
    (invoice.hotelId && (Number(h.hotelId) === Number(invoice.hotelId) || Number(h.id) === Number(invoice.hotelId))) ||
    (invoice.hotelName && String(h.name).toLowerCase() === String(invoice.hotelName).toLowerCase())
  ) || {};

  const hotelName = invoice.hotelName || matchingHotel.name || 'StayFlow Hotel Resort';
  const hotelAddress = matchingHotel.address || 'Mall Road, Mussoorie / North Goa, India';
  const hotelGstin = invoice.gstin || matchingHotel.gstin || `27AAACB${1000 + (invoice.hotelId || 1)}F1Z5`;
  const hotelPhone = matchingHotel.phone || '+91 98765 43210';
  const hotelEmail = matchingHotel.email || `billing@${hotelName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
  const hotelBank = invoice.bankDetails || matchingHotel.bankDetails || {
    bankName: 'HDFC Bank Ltd.',
    accountNumber: `5020008472910${invoice.hotelId || 1}`,
    accountName: `${hotelName} Hospitality Pvt Ltd`,
    ifsc: 'HDFC0001234',
    upiId: `${hotelName.toLowerCase().replace(/[^a-z0-9]/g, '')}@hdfcbank`
  };

  const handlePrint = () => {
    const folioEl = document.getElementById('printable-folio');
    if (!folioEl) {
      window.print();
      return;
    }

    try {
      let printFrame = document.getElementById('invoice-print-frame');
      if (printFrame) {
        printFrame.remove();
      }
      printFrame = document.createElement('iframe');
      printFrame.id = 'invoice-print-frame';
      printFrame.style.position = 'fixed';
      printFrame.style.right = '-9999px';
      printFrame.style.bottom = '-9999px';
      printFrame.style.width = '1020px';
      printFrame.style.height = '1200px';
      printFrame.style.border = '0';
      document.body.appendChild(printFrame);

      const headStyles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
        .map(el => el.outerHTML)
        .join('\n');

      const frameDoc = printFrame.contentWindow.document;
      frameDoc.open();
      frameDoc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <title>Tax Invoice - ${invoice.id} - ${hotelName}</title>
            ${headStyles}
            <style>
              @page {
                size: A4 portrait;
                margin: 8mm 8mm 8mm 8mm;
              }
              html, body {
                width: 100% !important;
                height: auto !important;
                background: #ffffff !important;
                color: #0f172a !important;
                overflow: visible !important;
                margin: 0 !important;
                padding: 4px !important;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif !important;
              }
              * {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                box-sizing: border-box !important;
              }
              #printable-folio {
                display: block !important;
                width: 100% !important;
                max-width: 100% !important;
                margin: 0 !important;
                padding: 16px 20px !important;
                border: 1px solid #cbd5e1 !important;
                border-radius: 8px !important;
                background: #ffffff !important;
                box-shadow: none !important;
                page-break-inside: avoid !important;
              }
            </style>
          </head>
          <body>
            <div id="printable-folio" class="${folioEl.className}">
              ${folioEl.innerHTML}
            </div>
            <script>
              window.onload = function() {
                setTimeout(function() {
                  window.focus();
                  window.print();
                }, 100);
              };
            </script>
          </body>
        </html>
      `);
      frameDoc.close();
    } catch (e) {
      console.warn('Iframe print failed, falling back to window.print()', e);
      window.print();
    }
  };

  const [payingWithRazorpay, setPayingWithRazorpay] = useState(false);
  const [razorpaySuccess, setRazorpaySuccess] = useState(null);
  const [razorpayError, setRazorpayError] = useState('');

  const subtotal = invoice.subtotal || invoice.total || 0;
  const tax = invoice.tax || Math.round(subtotal * (Number(invoice.taxRate || 12) / 100));
  const cgst = Math.round(tax / 2);
  const sgst = tax - cgst;
  const discount = Number(invoice.discount || 0);
  const grandTotal = invoice.total || (subtotal + tax - discount);
  const initialPaid = invoice.paidAmount ?? (invoice.status === 'Paid' ? grandTotal : 0);
  const initialBalance = invoice.balance ?? Math.max(0, grandTotal - initialPaid);

  const paidAmount = razorpaySuccess ? grandTotal : initialPaid;
  const balance = razorpaySuccess ? 0 : initialBalance;
  const isPaid = balance <= 0 || invoice.status === 'Paid' || Boolean(razorpaySuccess);

  // Items breakdown
  const lineItems = (invoice.items && invoice.items.length > 0) ? invoice.items : [
    {
      desc: `Room Accommodation Charges (${invoice.roomNumber ? `Room ${invoice.roomNumber}` : 'Luxury Room'})`,
      sac: '996311',
      rate: Math.round(subtotal / 2) || subtotal,
      qty: 2,
      amount: subtotal
    }
  ];

  const handleWhatsAppShare = () => {
    const itemsText = lineItems.map((item, i) =>
      `${i + 1}. *${item.desc}*\n   SAC: ${item.sac || '996311'} | Rate: ₹${(item.rate || item.amount).toLocaleString('en-IN')} | Qty: ${item.qty || 1} | Taxable: ₹${item.amount.toLocaleString('en-IN')}`
    ).join('\n\n');

    const message =
`🏨 *${hotelName.toUpperCase()}*
📍 ${hotelAddress}
📜 GSTIN: ${hotelGstin} • Phone: ${hotelPhone}
✉️ ${hotelEmail}
━━━━━━━━━━━━━━━━━━━━━━━━━━━
*OFFICIAL GST TAX INVOICE & GUEST FOLIO*
• *Status:* ${isPaid ? '✓ Fully Paid & Settled' : `⚠️ Outstanding Due: ₹${balance.toLocaleString('en-IN')}`}
• *Invoice No:* ${invoice.id}
• *Invoice Date:* ${invoice.date || new Date().toISOString().split('T')[0]}
• *Booking ID:* #${publicBookingId({ code: invoice.bookingCode, id: invoice.bookingId }) || 'DIRECT'}

*👤 BILLED TO / GUEST DETAILS*
• *Guest Name:* ${invoice.guestName}
• *Email:* ${invoice.guestEmail || 'N/A'}
• *Phone:* ${invoice.guestPhone || 'N/A'}
• *Room:* Room ${invoice.roomNumber || 'Assigned'} (${invoice.roomType || 'Standard'})

*📋 ITEMIZED SERVICES (SAC 996311)*
${itemsText}

*💰 TOTALS & GST BREAKDOWN*
• *Subtotal:* ₹${subtotal.toLocaleString('en-IN')}
• *CGST @ 6%:* ₹${cgst.toLocaleString('en-IN')}
• *SGST @ 6%:* ₹${sgst.toLocaleString('en-IN')}${discount > 0 ? `\n• *Discount:* -₹${discount.toLocaleString('en-IN')}` : ''}
• *Grand Total:* ₹${grandTotal.toLocaleString('en-IN')}
• *Amount Paid:* ₹${paidAmount.toLocaleString('en-IN')}
• *Balance Due:* ₹${balance.toLocaleString('en-IN')}

*🏦 BANK & UPI DETAILS:*
• *Bank:* ${hotelBank.bankName || 'HDFC Bank Ltd.'}
• *A/C No:* ${hotelBank.accountNumber || '50200084729104'}
• *IFSC:* ${hotelBank.ifsc || 'HDFC0001234'}
• *UPI:* ${hotelBank.upiId || 'hotel@hdfcbank'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━
Thank you for staying with us!`;

    openWhatsApp({ phone: invoice.guestPhone, text: message });
  };

  const [emailSending, setEmailSending] = useState(false);
  const [emailStatusMsg, setEmailStatusMsg] = useState('');

  const handleEmailShare = async () => {
    if (!canEmail(invoice.guestEmail)) {
      openEmail({
        email: invoice.guestEmail,
        subject: `${hotelName} - Invoice ${invoice.id}`,
        body: `Hi ${invoice.guestName || 'Guest'},\n\nPlease find your folio ${invoice.id} for your stay at ${hotelName}.\nTotal Amount: ₹${Number(grandTotal).toLocaleString('en-IN')}\nOutstanding: ₹${Number(balance).toLocaleString('en-IN')}\n\nThank you!`
      });
      return;
    }

    setEmailSending(true);
    setEmailStatusMsg('Sending...');
    try {
      const res = await api.sendInvoiceEmail(invoice.id, invoice.guestEmail);
      if (res.success) {
        setEmailStatusMsg(`✓ Sent to ${invoice.guestEmail}`);
        setTimeout(() => setEmailStatusMsg(''), 4000);
      } else {
        openEmail({
          email: invoice.guestEmail,
          subject: `${hotelName} - Invoice ${invoice.id}`,
          body: `Hi ${invoice.guestName || 'Guest'},\n\nPlease find your invoice #${invoice.id} from ${hotelName}.`
        });
        setEmailStatusMsg('');
      }
    } catch {
      setEmailStatusMsg('');
    } finally {
      setEmailSending(false);
    }
  };

  const handlePayNow = async () => {
    if (balance <= 0) return;
    setPayingWithRazorpay(true);
    setRazorpayError('');
    try {
      await initiateRazorpayPayment({
        amount: balance,
        invoiceId: invoice.id,
        bookingId: invoice.bookingId,
        guestName: invoice.guestName,
        guestEmail: invoice.guestEmail,
        guestPhone: invoice.guestPhone,
        hotelName,
        onSuccess: (result) => {
          setPayingWithRazorpay(false);
          setRazorpaySuccess(result);
          confetti({ particleCount: 90, spread: 60, origin: { y: 0.6 } });
          if (onPaymentCompleted) onPaymentCompleted(result);
        },
        onDismiss: () => setPayingWithRazorpay(false),
        onError: (err) => {
          setPayingWithRazorpay(false);
          setRazorpayError(err.message || 'Payment failed');
        }
      });
    } catch (err) {
      setPayingWithRazorpay(false);
      setRazorpayError(err.message || 'Could not launch payment');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Official GST Tax Invoice & Guest Folio"
      subtitle={`${hotelName} • Invoice #${invoice.id} • Ref #${publicBookingId({ code: invoice.bookingCode, id: invoice.bookingId }) || 'DIRECT'}`}
      size="2xl"
    >
      <div className="space-y-4 text-left">
        {/* Folio View Container */}
        <div
          id="printable-folio"
          className="p-6 bg-white rounded-2xl border border-slate-200 text-slate-800 space-y-4 shadow-2xs print:p-2 print:border-none print:shadow-none"
        >
          {/* 1. Header: Hotel Brand & Registered Particulars */}
          <div className="flex flex-col sm:flex-row items-start justify-between gap-4 pb-4 border-b-2 border-slate-100">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Building2 className="w-6 h-6 text-lime-700 shrink-0" />
                <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                  {hotelName}
                </h3>
              </div>
              <p className="text-xs text-slate-500 font-medium">{hotelAddress}</p>
              <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-600 font-semibold pt-0.5">
                <span><strong>GSTIN:</strong> {hotelGstin}</span>
                <span>•</span>
                <span><strong>Phone:</strong> {hotelPhone}</span>
                <span>•</span>
                <span><strong>Email:</strong> {hotelEmail}</span>
              </div>
            </div>

            {/* Right: Folio Metadata Badge */}
            <div className="text-right space-y-1 sm:self-auto self-start">
              <div className="inline-block px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase border text-center shadow-2xs">
                {isPaid ? (
                  <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    ✓ PAID & SETTLED
                  </span>
                ) : (
                  <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    ⚠️ DUE: ₹{balance.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              <div className="text-xs font-mono font-bold text-slate-800">
                Folio: #{invoice.id}
              </div>
              <div className="text-[11px] text-slate-500 font-medium">
                Date: {invoice.date || 'Today'}
              </div>
            </div>
          </div>

          {/* 2. Guest & Reservation Particulars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs">
            <div className="space-y-1">
              <div className="font-bold text-slate-500 text-[10px] uppercase tracking-wider">BILLED TO / GUEST:</div>
              <div className="font-extrabold text-slate-900 text-sm">{invoice.guestName}</div>
              <div className="text-slate-600 font-medium">Phone: {invoice.guestPhone || '—'}</div>
              <div className="text-slate-600 font-medium">Email: {invoice.guestEmail || '—'}</div>
              {invoice.guestAddress && <div className="text-slate-500">Address: {invoice.guestAddress}</div>}
            </div>

            <div className="space-y-1 sm:text-right">
              <div className="font-bold text-slate-500 text-[10px] uppercase tracking-wider">RESERVATION PARTICULARS:</div>
              <div className="font-extrabold text-slate-900">Room: {invoice.roomNumber || 'Assigned'} ({invoice.roomType || 'Standard'})</div>
              <div className="text-slate-600">Booking Ref: #{publicBookingId({ code: invoice.bookingCode, id: invoice.bookingId }) || 'Direct'}</div>
              {invoice.checkIn && <div className="text-slate-500">Stay: {invoice.checkIn} → {invoice.checkOut || 'Check-out'}</div>}
              <div className="text-slate-500 font-medium">Payment Mode: {invoice.paymentMethod || 'Credit Card'}</div>
            </div>
          </div>

          {/* 3. Itemized Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 text-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3">Description</th>
                  <th className="py-2 px-2 text-center">SAC Code</th>
                  <th className="py-2 px-2 text-center">Qty</th>
                  <th className="py-2 px-3 text-right">Unit Rate (₹)</th>
                  <th className="py-2 px-3 text-right">Taxable Amt (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lineItems.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="py-2.5 px-3 font-medium text-slate-800">{item.desc}</td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-500">{item.sac || '996311'}</td>
                    <td className="py-2.5 px-2 text-center font-bold text-slate-700">{item.qty || 1}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-600">₹{(item.rate || item.amount).toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">₹{Number(item.amount || 0).toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 4. Financial Calculations */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {/* Left: Bank Details */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] space-y-1">
              <div className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">Bank Transfer & UPI Settlement:</div>
              <div><strong>Bank:</strong> {hotelBank.bankName || 'HDFC Bank Ltd'}</div>
              <div><strong>A/C No:</strong> {hotelBank.accountNumber || '50200084729104'}</div>
              <div><strong>IFSC:</strong> {hotelBank.ifsc || 'HDFC0001234'}</div>
              <div><strong>UPI VPA:</strong> {hotelBank.upiId || 'hotel@hdfcbank'}</div>
            </div>

            {/* Right: Tax Breakdown */}
            <div className="space-y-1.5 text-xs text-right">
              <div className="flex justify-between text-slate-600">
                <span>Taxable Subtotal:</span>
                <span className="font-mono font-bold">₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>CGST @ 6%:</span>
                <span className="font-mono font-bold">+₹{cgst.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>SGST @ 6%:</span>
                <span className="font-mono font-bold">+₹{sgst.toLocaleString('en-IN')}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Discount:</span>
                  <span className="font-mono font-bold">-₹{discount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="border-t border-slate-200 pt-1.5 flex justify-between text-sm font-extrabold text-slate-900">
                <span>Net Payable:</span>
                <span className="font-mono text-base font-black">₹{grandTotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-xs text-emerald-700 font-semibold">
                <span>Total Paid:</span>
                <span className="font-mono font-bold">₹{paidAmount.toLocaleString('en-IN')}</span>
              </div>
              <div className="border-t border-dashed border-slate-200 pt-1 flex justify-between text-xs font-black">
                <span className={balance > 0 ? 'text-amber-700' : 'text-slate-500'}>Balance Due:</span>
                <span className={`font-mono text-sm ${balance > 0 ? 'text-amber-600 font-black' : 'text-emerald-700 font-black'}`}>
                  ₹{balance.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* 5. Terms & Notes */}
          <div className="border-t border-slate-100 pt-3 text-[10px] text-slate-400 space-y-1">
            <p><strong>Terms:</strong> {invoice.terms || 'This is a computer-generated tax invoice issued in accordance with Rule 46 of the CGST Act, 2017.'}</p>
            {invoice.notes && <p><strong>Notes:</strong> {invoice.notes}</p>}
          </div>
        </div>

        {/* Action Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <div className="flex items-center gap-2">
            {onEditInvoice && (
              <Button
                variant="outline"
                size="sm"
                icon={Edit}
                onClick={() => {
                  onClose();
                  onEditInvoice(invoice);
                }}
                className="font-bold text-xs"
              >
                Edit Invoice
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              icon={Printer}
              onClick={handlePrint}
              className="font-bold text-xs"
            >
              Print Folio
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Share2}
              onClick={handleWhatsAppShare}
              className="font-bold text-xs"
            >
              WhatsApp
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Send}
              onClick={handleEmailShare}
              disabled={emailSending}
              className="font-bold text-xs"
            >
              {emailSending ? 'Sending...' : emailStatusMsg || 'Email Guest'}
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {!isPaid && (
              <Button
                variant="primary"
                size="sm"
                icon={CreditCard}
                onClick={handlePayNow}
                disabled={payingWithRazorpay}
                className="font-bold text-xs shadow-sm shadow-lime-200 px-4"
              >
                {payingWithRazorpay ? 'Processing...' : `Pay ₹${balance.toLocaleString('en-IN')} Online`}
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-xs"
            >
              Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
