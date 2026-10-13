import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import {
  Share2,
  Copy,
  Check,
  Send,
  Mail,
  Printer,
  ExternalLink,
  MessageCircle,
  Building2,
  Calendar,
  Sparkles,
  DollarSign,
  Download
} from 'lucide-react';
import { showToast } from '../common/Toast';
import { api } from '../../api/client';

export function QuotationShareModal({
  isOpen,
  onClose,
  quotation,
  onOpenPreview
}) {
  const [copied, setCopied] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState(quotation?.clientEmail || '');
  const [emailStatus, setEmailStatus] = useState(null);

  if (!quotation) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareToken = quotation.shareToken || quotation.id;
  // Accessible share link: ?quotationId=...&token=...
  const shareUrl = `${origin}?quotationId=${quotation.id}&token=${shareToken}`;

  const cleanPhone = (quotation.clientPhone || '').replace(/[^0-9]/g, '');
  const phoneForWhatsApp = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  // Formatted WhatsApp proposal text
  const whatsappMessage = 
`*HOTEL ACCOMMODATION PROPOSAL* 🏨
Property: *${quotation.hotelName || 'Grand Horizon Hotel'}*
Quotation Ref: *#${quotation.id}*

Dear *${quotation.clientName}*,
We are pleased to share our exclusive accommodation proposal for your upcoming stay:

📅 *Dates:* ${quotation.checkIn || 'TBD'} to ${quotation.checkOut || 'TBD'} (${quotation.nights || 1} Nights)
🛏️ *Room:* ${quotation.roomType || 'Deluxe Room'} (${quotation.roomsCount || 1} Rooms)
🍽️ *Meal Plan:* ${quotation.mealPlan || 'Breakfast Included'}
💰 *Total Amount:* ${quotation.currency || '₹'}${Number(quotation.total || 0).toLocaleString('en-IN')}
${quotation.advanceRequired ? `💳 *Advance Required:* ${quotation.currency || '₹'}${Number(quotation.advanceRequired).toLocaleString('en-IN')}\n` : ''}
⏳ *Valid Until:* ${quotation.validUntil || '7 Days'}

👉 *View interactive proposal & bank details online:*
${shareUrl}

Please let us know if you would like to confirm your reservation. We look forward to hosting you!`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      showToast.success('Quotation link copied to clipboard!');
      setTimeout(() => setCopied(false), 3000);
    } catch {
      showToast.error('Could not copy automatically. Please copy the link manually.');
    }
  };

  const handleOpenWhatsApp = () => {
    const encoded = encodeURIComponent(whatsappMessage);
    const waUrl = phoneForWhatsApp
      ? `https://wa.me/${phoneForWhatsApp}?text=${encoded}`
      : `https://api.whatsapp.com/send?text=${encoded}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleSendEmail = async () => {
    const targetEmail = (recipientEmail || quotation.clientEmail || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      showToast.error('Please enter a valid recipient email address.');
      return;
    }

    try {
      setIsSendingEmail(true);
      setEmailStatus(null);
      const res = await api.sendQuotationEmail(quotation.id, {
        email: targetEmail,
        publicUrl: shareUrl
      });
      setEmailStatus({
        success: true,
        message: res.message || 'Quotation sent successfully!',
        previewUrl: res.previewUrl
      });
      showToast.success(`Quotation proposal sent to ${targetEmail}!`);
    } catch (err) {
      setEmailStatus({
        success: false,
        message: err.message || 'Failed to dispatch email'
      });
      showToast.error(err.message || 'Failed to send quotation email');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handlePrint = () => {
    if (onOpenPreview) {
      onOpenPreview(quotation, true);
    } else {
      window.open(shareUrl, '_blank');
    }
  };

  const handleDownloadFile = () => {
    const docHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Quotation #${quotation.id} - ${quotation.hotelName || 'Hotel'}</title>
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
      <div class="hotel-name">${quotation.hotelName || 'Grand Horizon Hotel'}</div>
      <div style="font-size: 13px; color: #64748b;">${quotation.hotelContact?.address || ''} • Tel: ${quotation.hotelContact?.phone || ''}</div>
      <div style="font-size: 12px; color: #64748b;">GSTIN: ${quotation.hotelContact?.gstin || ''}</div>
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
    </div>

    <div class="card">
      <div class="card-title">Reservation Summary</div>
      <div style="font-size: 15px; font-weight: 800; color: #0f172a;">${quotation.roomType || 'Deluxe Room'} (${quotation.roomsCount || 1} Room${(quotation.roomsCount || 1) > 1 ? 's' : ''})</div>
      <div style="font-size: 13px; color: #334155; margin-top: 4px;">Check-In: <strong>${quotation.checkIn}</strong> | Check-Out: <strong>${quotation.checkOut}</strong></div>
      <div style="font-size: 12px; color: #15803d; font-weight: 700; margin-top: 4px;">Meal Plan: ${quotation.mealPlan || 'Continental Plan'}</div>
    </div>
  </div>

  <div class="section">
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Description</th>
          <th style="text-align: center;">Qty</th>
          <th style="text-align: right;">Rate</th>
          <th style="text-align: right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${(quotation.items || []).map((it, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${it.desc}</strong></td>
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
      <div class="totals-row grand-total">
        <span>Total Quotation</span>
        <span>₹${Number(quotation.total || 0).toLocaleString('en-IN')}</span>
      </div>
    </div>
  </div>

  <div class="footer">
    <p>View interactive proposal online: <a href="${shareUrl}" target="_blank" style="color: #2563eb;">${shareUrl}</a></p>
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

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Share Quotation Proposal"
      subtitle={`Quotation #${quotation.id} for ${quotation.clientName} (${quotation.hotelName})`}
      maxWidth="max-w-xl"
      footer={
        <div className="flex items-center justify-between w-full">
          <Button
            variant="ghost"
            onClick={onClose}
            className="text-xs font-semibold text-slate-500"
          >
            Close
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              onClick={handleDownloadFile}
              className="text-xs font-bold"
            >
              Download
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Printer}
              onClick={handlePrint}
              className="text-xs font-bold"
            >
              Print / PDF
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={ExternalLink}
              onClick={() => onOpenPreview ? onOpenPreview(quotation, false) : window.open(shareUrl, '_blank')}
              className="text-xs font-bold shadow-sm shadow-lime-200"
            >
              Interactive View
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-6 text-left">
        {/* Quick Proposal Summary Banner */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-lime-400 text-slate-950 uppercase tracking-wide">
                {quotation.status || 'Active'}
              </span>
              <span className="text-xs text-slate-300 font-mono">#{quotation.id}</span>
            </div>
            <h3 className="text-base font-extrabold text-white">
              {quotation.clientName} {quotation.clientCompany ? `(${quotation.clientCompany})` : ''}
            </h3>
            <p className="text-xs text-slate-300 flex items-center gap-3">
              <span>{quotation.roomType} • {quotation.nights} Night(s)</span>
              <span>•</span>
              <span className="text-lime-300 font-bold">
                {quotation.currency || '₹'}{Number(quotation.total || 0).toLocaleString('en-IN')}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onOpenPreview ? onOpenPreview(quotation, false) : window.open(shareUrl, '_blank')}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
          </div>
        </div>

        {/* 1. Share via Public Link */}
        <div className="p-4.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <Share2 className="w-4 h-4 text-lime-600" />
              Public Interactive Web Link
            </span>
            <span className="text-[11px] text-slate-500 font-medium">Guest does not need to login</span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 px-3.5 py-2.5 text-xs font-mono text-slate-700 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none select-all"
            />
            <Button
              variant={copied ? 'success' : 'primary'}
              size="sm"
              icon={copied ? Check : Copy}
              onClick={handleCopyLink}
              className="shrink-0 text-xs font-bold"
            >
              {copied ? 'Copied!' : 'Copy Link'}
            </Button>
          </div>
          <p className="text-[11px] text-slate-500">
            Share this link via chat, SMS, or bio. Anyone with the link can view the proposal, inspect line items, and see your bank/UPI payment details.
          </p>
        </div>

        {/* 2. Share via WhatsApp */}
        <div className="p-4.5 rounded-2xl bg-white border border-emerald-100 bg-emerald-50/20 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-950 flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              Share to WhatsApp
            </span>
            {quotation.clientPhone && (
              <span className="text-[11px] text-emerald-700 font-semibold bg-emerald-100/80 px-2 py-0.5 rounded-full">
                Phone: {quotation.clientPhone}
              </span>
            )}
          </div>

          <p className="text-xs text-slate-600">
            Send a formatted proposal summary directly to your client's WhatsApp with one click:
          </p>

          <div className="p-3 bg-white rounded-xl border border-emerald-200/70 text-[11px] font-mono text-slate-700 whitespace-pre-wrap max-h-36 overflow-y-auto custom-scrollbar">
            {whatsappMessage}
          </div>

          <Button
            variant="primary"
            size="sm"
            icon={MessageCircle}
            onClick={handleOpenWhatsApp}
            className="w-full bg-emerald-600 hover:bg-emerald-700 border-none text-white font-bold text-xs shadow-sm shadow-emerald-200"
          >
            {phoneForWhatsApp ? `Send to WhatsApp (${quotation.clientPhone})` : 'Open in WhatsApp Web / App'}
          </Button>
        </div>

        {/* 3. Send Official Email */}
        <div className="p-4.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <Mail className="w-4 h-4 text-blue-600" />
              Email Proposal to Guest
            </span>
            {quotation.emailSent && (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                Already Sent
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="recipient@example.com"
              className="flex-1 px-3.5 py-2 text-xs text-slate-800 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500"
            />
            <Button
              variant="outline"
              size="sm"
              icon={Send}
              onClick={handleSendEmail}
              isLoading={isSendingEmail}
              className="shrink-0 text-xs font-bold text-blue-700 border-blue-300 hover:bg-blue-50"
            >
              {isSendingEmail ? 'Sending...' : 'Send Email'}
            </Button>
          </div>

          {emailStatus && (
            <div className={`p-3 rounded-xl text-xs flex items-center justify-between gap-2 ${
              emailStatus.success ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}>
              <span>{emailStatus.message}</span>
              {emailStatus.previewUrl && (
                <a
                  href={emailStatus.previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold underline text-blue-700 text-[11px] shrink-0"
                >
                  View Email Preview →
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
