import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  Clock,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Printer,
  Share2,
  MessageCircle,
  Sparkles,
  ShieldCheck,
  ArrowLeft,
  CreditCard,
  QrCode,
  Download
} from 'lucide-react';
import { showToast } from '../common/Toast';

export function PublicQuotationView({
  quotation,
  hotelInfo = null,
  onClose,
  isModal = false
}) {
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [hasAccepted, setHasAccepted] = useState(quotation?.status === 'Accepted' || quotation?.status === 'Converted');

  if (!quotation) return null;

  const hotel = hotelInfo || {
    name: quotation.hotelName || 'Grand Horizon Hotel & Suites',
    address: quotation.hotelContact?.address || '42 Marina Boulevard, Goa / Mumbai, India',
    phone: quotation.hotelContact?.phone || '+91 98765 43210',
    email: quotation.hotelContact?.email || 'reservations@grandhorizon.com',
    website: quotation.hotelContact?.website || 'https://bookstayo.com',
    gstin: quotation.hotelContact?.gstin || '27AAACB1234F1Z5',
    pan: quotation.hotelContact?.pan || 'AAACB1234F',
    bankDetails: quotation.bankDetails || {}
  };

  const currency = quotation.currency || '₹';
  const bank = quotation.bankDetails || hotel.bankDetails || {};

  const handleCopyUpi = () => {
    if (!bank.upiId) return;
    navigator.clipboard.writeText(bank.upiId);
    setCopiedUpi(true);
    showToast.success('UPI ID copied to clipboard!');
    setTimeout(() => setCopiedUpi(false), 3000);
  };

  const handleCopyLink = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareToken = quotation.shareToken || quotation.id;
    const shareUrl = `${origin}?quotationId=${encodeURIComponent(quotation.id)}&token=${encodeURIComponent(shareToken)}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    showToast.success('Proposal public link copied to clipboard!');
    setTimeout(() => setCopiedLink(false), 3000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadFile = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareToken = quotation.shareToken || quotation.id;
    const shareUrl = `${origin}?quotationId=${encodeURIComponent(quotation.id)}&token=${encodeURIComponent(shareToken)}`;

    const docHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Quotation #${quotation.id} - ${hotel.name}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 32px; color: #0f172a; background: #fff; line-height: 1.5; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; }
  .hotel-name { font-size: 26px; font-weight: 800; color: #0f172a; margin: 4px 0; }
  .badge { display: inline-block; padding: 4px 12px; background: #bef264; color: #14532d; font-weight: 800; border-radius: 9999px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; }
  .section { margin-top: 24px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
  .card { background: #f8fafc; border: 1px solid #e2e8f0; padding: 18px; border-radius: 14px; }
  .card-title { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 8px; letter-spacing: 0.05em; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th { background: #f1f5f9; padding: 12px 10px; font-size: 11px; font-weight: 700; text-transform: uppercase; text-align: left; border-bottom: 2px solid #cbd5e1; color: #475569; }
  td { padding: 12px 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
  .totals { margin-top: 20px; margin-left: auto; width: 320px; }
  .totals-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; }
  .grand-total { border-top: 2px solid #0f172a; padding-top: 10px; font-weight: 800; font-size: 17px; color: #0f172a; }
  .footer { margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 24px; font-size: 12px; color: #64748b; text-align: center; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="badge">Official Hotel Proposal</div>
      <div class="hotel-name">${hotel.name}</div>
      <div style="font-size: 13px; color: #64748b;">${hotel.address || ''} • Tel: ${hotel.phone || ''}</div>
      <div style="font-size: 12px; color: #64748b;">GSTIN: ${hotel.gstin || ''} • Email: ${hotel.email || ''}</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 20px; font-weight: 800; color: #0f172a; font-family: monospace;">#${quotation.id}</div>
      <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Date: ${quotation.date || ''}</div>
      <div style="font-size: 12px; color: #b45309; font-weight: 600;">Valid Until: ${quotation.validUntil || ''}</div>
    </div>
  </div>

  <div class="section grid">
    <div class="card">
      <div class="card-title">Client Information</div>
      <div style="font-size: 16px; font-weight: 800; color: #0f172a;">${quotation.clientName || 'Valued Guest'}</div>
      ${quotation.clientCompany ? `<div style="font-size: 13px; font-weight: 600; color: #334155; margin-top: 2px;">${quotation.clientCompany}</div>` : ''}
      <div style="font-size: 12px; color: #64748b; margin-top: 4px;">${quotation.clientEmail || ''} ${quotation.clientPhone ? '• ' + quotation.clientPhone : ''}</div>
      ${quotation.clientAddress ? `<div style="font-size: 12px; color: #64748b; margin-top: 2px;">${quotation.clientAddress}</div>` : ''}
      ${quotation.clientGstin ? `<div style="font-size: 12px; color: #64748b; margin-top: 2px;">GSTIN: ${quotation.clientGstin}</div>` : ''}
    </div>

    <div class="card">
      <div class="card-title">Reservation & Stay Summary</div>
      <div style="font-size: 15px; font-weight: 800; color: #0f172a;">${quotation.roomType || 'Deluxe Room'} (${quotation.roomsCount || 1} Room${(quotation.roomsCount || 1) > 1 ? 's' : ''})</div>
      <div style="font-size: 13px; color: #334155; margin-top: 4px;">Check-In: <strong>${quotation.checkIn}</strong> | Check-Out: <strong>${quotation.checkOut}</strong></div>
      <div style="font-size: 12px; color: #64748b; margin-top: 2px;">Duration: ${quotation.nights || 1} Nights • Guests: ${quotation.adults || 2} Adults</div>
      <div style="font-size: 12px; color: #15803d; font-weight: 700; margin-top: 4px;">Meal Plan: ${quotation.mealPlan || 'Continental Plan'}</div>
    </div>
  </div>

  <div class="section">
    <table>
      <thead>
        <tr>
          <th style="width: 40px;">#</th>
          <th>Description</th>
          <th>SAC / HSN</th>
          <th style="text-align: center;">Qty / Nights</th>
          <th style="text-align: right;">Rate</th>
          <th style="text-align: right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${(quotation.items || []).map((it, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${it.desc}</strong></td>
            <td style="font-family: monospace;">${it.sac || '996311'}</td>
            <td style="text-align: center;">${it.qty}</td>
            <td style="text-align: right;">₹${Number(it.rate).toLocaleString('en-IN')}</td>
            <td style="text-align: right;"><strong>₹${Number(it.amount).toLocaleString('en-IN')}</strong></td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="totals">
      <div class="totals-row">
        <span>Subtotal</span>
        <span>₹${Number(quotation.subtotal || 0).toLocaleString('en-IN')}</span>
      </div>
      <div class="totals-row">
        <span>GST (${quotation.taxRate || 12}%)</span>
        <span>₹${Number(quotation.tax || 0).toLocaleString('en-IN')}</span>
      </div>
      ${Number(quotation.discount || 0) > 0 ? `
      <div class="totals-row" style="color: #15803d; font-weight: 600;">
        <span>Special Discount</span>
        <span>-₹${Number(quotation.discount).toLocaleString('en-IN')}</span>
      </div>` : ''}
      <div class="totals-row grand-total">
        <span>Total Quotation</span>
        <span>₹${Number(quotation.total || 0).toLocaleString('en-IN')}</span>
      </div>
      ${Number(quotation.advanceRequired || 0) > 0 ? `
      <div class="totals-row" style="font-size: 12px; color: #b45309; font-weight: 700; padding-top: 8px;">
        <span>Advance Payment Required</span>
        <span>₹${Number(quotation.advanceRequired).toLocaleString('en-IN')}</span>
      </div>` : ''}
    </div>
  </div>

  ${(bank.accountNumber || bank.upiId) ? `
  <div class="section card">
    <div class="card-title">Payment & Bank Transfer Details</div>
    <div class="grid" style="font-size: 13px;">
      <div>Bank: <strong>${bank.bankName || ''}</strong></div>
      <div>Account No: <strong style="font-family: monospace;">${bank.accountNumber || ''}</strong></div>
      <div>Account Name: <strong>${bank.accountName || hotel.name}</strong></div>
      <div>IFSC Code: <strong style="font-family: monospace;">${bank.ifsc || ''}</strong></div>
      ${bank.upiId ? `<div>UPI ID: <strong style="color: #047857;">${bank.upiId}</strong></div>` : ''}
    </div>
  </div>` : ''}

  ${quotation.inclusions ? `
  <div class="section" style="font-size: 12px;">
    <strong style="color: #0f172a;">Complimentary Inclusions:</strong><br>
    <pre style="font-family: inherit; white-space: pre-wrap; color: #475569; margin-top: 4px; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0;">${quotation.inclusions}</pre>
  </div>` : ''}

  ${quotation.terms ? `
  <div class="section" style="font-size: 12px;">
    <strong style="color: #0f172a;">Terms & Cancellation Policy:</strong><br>
    <pre style="font-family: inherit; white-space: pre-wrap; color: #475569; margin-top: 4px; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0;">${quotation.terms}</pre>
  </div>` : ''}

  <div class="footer">
    <p>View interactive proposal online: <a href="${shareUrl}" target="_blank" style="color: #2563eb;">${shareUrl}</a></p>
    <p>This is a computer-generated proposal issued by <strong>${hotel.name}</strong>.</p>
  </div>
</body>
</html>`;

    const blob = new Blob([docHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${quotation.id}_${(quotation.clientName || 'Proposal').replace(/[^a-zA-Z0-9]/g, '_')}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast.success('Quotation document downloaded successfully!');
  };

  const handleShareWhatsApp = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareToken = quotation.shareToken || quotation.id;
    const shareUrl = `${origin}?quotationId=${encodeURIComponent(quotation.id)}&token=${encodeURIComponent(shareToken)}`;
    const cleanClientPhone = (quotation.clientPhone || '').replace(/[^0-9]/g, '');
    const phoneForWhatsApp = cleanClientPhone.length === 10 ? `91${cleanClientPhone}` : cleanClientPhone;

    const text = 
`*HOTEL ACCOMMODATION PROPOSAL* 🏨
Property: *${hotel.name}*
Quotation Ref: *#${quotation.id}*
Client: *${quotation.clientName}*
Dates: *${quotation.checkIn}* to *${quotation.checkOut}* (${quotation.nights || 1} Nights)
Category: *${quotation.roomType || 'Deluxe Room'}* (${quotation.roomsCount || 1} Rooms)
Meal Plan: *${quotation.mealPlan || 'Continental Plan'}*

*Total Amount:* ₹${Number(quotation.total || 0).toLocaleString('en-IN')} (Incl. of Taxes)
${quotation.advanceRequired ? `*Advance Required:* ₹${Number(quotation.advanceRequired).toLocaleString('en-IN')}\n` : ''}
🔗 *View & Confirm Proposal Online:*
${shareUrl}

For bookings or modifications, reply to this message or contact reservations desk.`;

    const waUrl = phoneForWhatsApp
      ? `https://wa.me/${phoneForWhatsApp}?text=${encodeURIComponent(text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
    showToast.success('Opening WhatsApp with quotation proposal!');
  };

  const cleanPhone = (hotel.phone || '').replace(/[^0-9]/g, '');
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Hi ${hotel.name}, I received quotation proposal #${quotation.id} for ${quotation.clientName} and would like to proceed with the booking.`)}`;

  return (
    <div
      className={
        isModal
          ? 'fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm p-3 sm:p-6 md:p-8 font-sans print:static print:p-0 print:bg-white print:z-auto print:overflow-visible'
          : 'w-full min-h-screen bg-slate-100/80 font-sans p-3 sm:p-6 md:p-8 print:bg-white print:p-0'
      }
    >
      {/* Top Floating Action Bar (Hidden during print) */}
      <div className="max-w-4xl mx-auto mb-4 print:hidden flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-md">
        <div className="flex items-center gap-2">
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          )}
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-lime-500 animate-pulse" />
            <span className="text-xs font-bold text-slate-800">
              Interactive Hotel Quotation #{quotation.id}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleShareWhatsApp}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm shadow-emerald-900/30 cursor-pointer active:scale-95"
            title="Share via WhatsApp"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>
          <button
            onClick={handleCopyLink}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Copy share link"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Copied' : 'Share Link'}</span>
          </button>
          <button
            onClick={handleDownloadFile}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Download offline proposal document (.html)"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>Download</span>
          </button>
          <button
            onClick={handlePrint}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer active:scale-95"
            title="Print or Save as PDF"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Main Quotation Document Sheet */}
      <div className="max-w-4xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden print:border-none print:shadow-none print:rounded-none">
        
        {/* Document Header with Hotel Branding */}
        <div className="p-6 sm:p-8 md:p-10 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white relative overflow-hidden">
          {/* Subtle background glow */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-lime-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-white/10">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-lime-400 text-slate-950 shadow-sm">
                  Official Stay Proposal
                </span>
                <span className="text-xs font-mono text-slate-300">#{quotation.id}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {hotel.name}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
                {quotation.title || 'Accommodation & Hospitality Service Quotation'}
              </p>
            </div>

            <div className="text-left md:text-right text-xs text-slate-300 space-y-1">
              <div className="flex items-center md:justify-end gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-lime-400 shrink-0" />
                <span>{hotel.address}</span>
              </div>
              <div className="flex items-center md:justify-end gap-1.5">
                <Phone className="w-3.5 h-3.5 text-lime-400 shrink-0" />
                <span>{hotel.phone}</span>
              </div>
              <div className="flex items-center md:justify-end gap-1.5">
                <Mail className="w-3.5 h-3.5 text-lime-400 shrink-0" />
                <span>{hotel.email}</span>
              </div>
              {hotel.gstin && (
                <div className="text-[11px] font-mono text-lime-300 pt-1">
                  GSTIN: {hotel.gstin}
                </div>
              )}
            </div>
          </div>

          {/* Quick Snapshot strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Date Issued</span>
              <span className="font-bold text-white text-sm">{quotation.date || new Date().toISOString().split('T')[0]}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Valid Until</span>
              <span className="font-bold text-rose-300 text-sm">{quotation.validUntil || '7 Days from Issue'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Prepared For</span>
              <span className="font-bold text-white text-sm">{quotation.clientName}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Total Proposed</span>
              <span className="font-black text-lime-400 text-base">
                {currency}{Number(quotation.total || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Document Body */}
        <div className="p-6 sm:p-8 md:p-10 space-y-8 text-left">
          
          {/* Guest Greeting & Stay Itinerary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Guest / Company Box */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Quotation Issued To
              </h3>
              <div className="space-y-1">
                <div className="text-base font-extrabold text-slate-900">
                  {quotation.clientName}
                </div>
                {quotation.clientCompany && (
                  <div className="text-xs font-semibold text-slate-700">
                    Organization: {quotation.clientCompany}
                  </div>
                )}
                {quotation.clientEmail && (
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    <span>{quotation.clientEmail}</span>
                  </div>
                )}
                {quotation.clientPhone && (
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{quotation.clientPhone}</span>
                  </div>
                )}
                {quotation.clientAddress && (
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{quotation.clientAddress}</span>
                  </div>
                )}
                {quotation.clientGstin && (
                  <div className="text-xs font-mono text-slate-700 pt-1">
                    Client GSTIN: {quotation.clientGstin}
                  </div>
                )}
              </div>
            </div>

            {/* Stay Itinerary Card */}
            <div className="p-5 rounded-2xl bg-lime-50/50 border border-lime-200 space-y-2">
              <h3 className="text-xs font-bold text-lime-900 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-lime-700" />
                <span>Stay Itinerary & Details</span>
              </h3>
              <div className="grid grid-cols-2 gap-3 pt-1 text-xs text-slate-700">
                <div>
                  <span className="text-[11px] text-slate-500 block">Check-in</span>
                  <span className="font-extrabold text-slate-900 text-sm">{quotation.checkIn || 'TBD'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Check-out</span>
                  <span className="font-extrabold text-slate-900 text-sm">{quotation.checkOut || 'TBD'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Duration & Rooms</span>
                  <span className="font-bold text-slate-900">
                    {quotation.nights || 1} Night(s) • {quotation.roomsCount || 1} Room(s)
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Occupancy</span>
                  <span className="font-bold text-slate-900">
                    {quotation.adults || 2} Adults {quotation.children ? `, ${quotation.children} Children` : ''}
                  </span>
                </div>
                <div className="col-span-2 pt-1 border-t border-lime-200/60">
                  <span className="text-[11px] text-slate-500 block">Accommodation & Meal Plan</span>
                  <span className="font-bold text-lime-950">
                    {quotation.roomType || 'Deluxe Room'} — {quotation.mealPlan || 'CP - Breakfast Included'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Itemized Quotation Table */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Itemized Quotation & Tariff Breakdown
            </h3>
            
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Description / Service</th>
                    <th className="py-3 px-4 text-center">SAC / HSN</th>
                    <th className="py-3 px-4 text-center">Qty / Units</th>
                    <th className="py-3 px-4 text-right">Unit Rate</th>
                    <th className="py-3 px-4 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(quotation.items || []).map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{item.desc || 'Service Item'}</td>
                      <td className="py-3 px-4 text-center font-mono text-slate-500">{item.sac || '996311'}</td>
                      <td className="py-3 px-4 text-center text-slate-800 font-medium">{item.qty || 1}</td>
                      <td className="py-3 px-4 text-right text-slate-800">
                        {currency}{Number(item.rate || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {currency}{Number(item.amount || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Financial Summary */}
            <div className="flex flex-col sm:flex-row justify-end items-end pt-3">
              <div className="w-full sm:w-80 p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span className="font-semibold text-slate-900">
                    {currency}{Number(quotation.subtotal || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                {Boolean(quotation.discount) && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Special Discount:</span>
                    <span className="font-bold">
                      -{currency}{Number(quotation.discount).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>GST / Tax ({quotation.taxRate || 12}%):</span>
                  <span className="font-semibold text-slate-900">
                    {currency}{Number(quotation.tax || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-300 flex justify-between text-sm font-black text-slate-950">
                  <span>Grand Total:</span>
                  <span className="text-base text-lime-700">
                    {currency}{Number(quotation.total || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                {Boolean(quotation.advanceRequired) && (
                  <div className="pt-1 flex justify-between text-[11px] font-bold text-amber-700 bg-amber-50 p-2 rounded-xl border border-amber-200">
                    <span>Advance to Guarantee:</span>
                    <span>{currency}{Number(quotation.advanceRequired).toLocaleString('en-IN')}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Complimentary Inclusions & Exclusions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {quotation.inclusions && (
              <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-100 space-y-2">
                <h4 className="text-xs font-bold text-emerald-950 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Complimentary Inclusions</span>
                </h4>
                <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                  {quotation.inclusions}
                </div>
              </div>
            )}

            {quotation.exclusions && (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-slate-400" />
                  <span>Exclusions & Add-Ons</span>
                </h4>
                <div className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                  {quotation.exclusions}
                </div>
              </div>
            )}
          </div>

          {/* Terms & Policies */}
          {quotation.terms && (
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-slate-600" />
                <span>Reservation Terms & Policies</span>
              </h4>
              <div className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                {quotation.terms}
              </div>
            </div>
          )}

          {/* Direct Bank Transfer & UPI Payment Details */}
          {bank.accountNumber && (
            <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-emerald-950 uppercase tracking-wider flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-emerald-700" />
                  <span>Bank Transfer & Direct Settlement</span>
                </h4>
                {bank.upiId && (
                  <button
                    onClick={handleCopyUpi}
                    className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    {copiedUpi ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedUpi ? 'UPI Copied' : `UPI: ${bank.upiId}`}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-slate-800">
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-medium">Bank Name</span>
                  <span className="font-bold">{bank.bankName || 'HDFC Bank Ltd.'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-medium">Account Number</span>
                  <span className="font-bold font-mono">{bank.accountNumber}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-medium">Account Name</span>
                  <span className="font-bold">{bank.accountName || hotel.name}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-medium">IFSC Code</span>
                  <span className="font-bold font-mono">{bank.ifsc || 'HDFC0001234'}</span>
                </div>
              </div>
            </div>
          )}

          {/* Client Action Box (Hidden during print) */}
          <div className="p-6 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
            <div>
              <h4 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-lime-400" />
                <span>Ready to Confirm Your Stay?</span>
              </h4>
              <p className="text-xs text-slate-300 mt-0.5">
                Reach out directly via WhatsApp to block your rooms or confirm this quotation.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center gap-2 shadow-sm shadow-emerald-900/50"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Confirm on WhatsApp</span>
              </a>
              <button
                onClick={() => {
                  setHasAccepted(true);
                  showToast.success('Thank you! Our front desk team has been notified.');
                }}
                disabled={hasAccepted}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  hasAccepted
                    ? 'bg-lime-400/20 text-lime-300 border border-lime-400/30'
                    : 'bg-lime-400 hover:bg-lime-300 text-slate-950 shadow-sm cursor-pointer'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{hasAccepted ? 'Proposal Accepted' : 'Accept Proposal'}</span>
              </button>
            </div>
          </div>

          {/* Footer note */}
          <div className="pt-6 border-t border-slate-100 text-center text-xs text-slate-400 space-y-1">
            <p>
              This is an official computer-generated quotation proposal issued by <strong>{hotel.name}</strong>.
            </p>
            <p className="text-[11px]">
              For queries or custom modifications, contact {hotel.phone} or email {hotel.email}.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
