import React, { useState } from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import {
  FileSpreadsheet,
  Search,
  Plus,
  Edit,
  Trash2,
  Share2,
  Printer,
  ExternalLink,
  MessageCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  ChevronRight,
  Sparkles,
  ArrowRight,
  Copy,
  Download,
  Check
} from 'lucide-react';
import { showToast } from '../components/common/Toast';

export function QuotationsPage({
  quotations = [],
  hotels = [],
  selectedHotelId = 'ALL',
  currentUser = null,
  isSuperadmin = false,
  canCreateQuotation = true,
  canEditQuotation = true,
  canShareQuotation = true,
  canDeleteQuotation = true,
  canCreateBooking = true,
  onOpenCreate,
  onOpenEdit,
  onOpenShare,
  onOpenPreview,
  onDeleteQuotation,
  onConvertToBooking
}) {
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [hotelFilter, setHotelFilter] = useState(selectedHotelId || 'ALL');

  const filteredQuotations = quotations.filter(qt => {
    // Hotel filter
    if (hotelFilter !== 'ALL') {
      if (qt.hotelId != null && String(qt.hotelId) !== String(hotelFilter)) return false;
    }
    // Status filter
    if (filter !== 'ALL' && qt.status?.toUpperCase() !== filter) return false;
    // Search query
    if (search) {
      const q = search.toLowerCase();
      return (
        qt.id.toLowerCase().includes(q) ||
        (qt.clientName || '').toLowerCase().includes(q) ||
        (qt.clientCompany || '').toLowerCase().includes(q) ||
        (qt.clientEmail || '').toLowerCase().includes(q) ||
        (qt.clientPhone || '').toLowerCase().includes(q) ||
        (qt.hotelName || '').toLowerCase().includes(q) ||
        (qt.roomType || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  // KPI Calculations
  const totalCount = quotations.length;
  const activeSentCount = quotations.filter(q => q.status === 'Sent' || q.status === 'Negotiating').length;
  const convertedCount = quotations.filter(q => q.status === 'Converted' || q.status === 'Accepted').length;
  const totalPipelineValue = quotations.reduce((acc, q) => acc + (Number(q.total) || 0), 0);
  const conversionRate = totalCount > 0 ? Math.round((convertedCount / totalCount) * 100) : 0;

  const getStatusBadgeVariant = (status) => {
    switch (status) {
      case 'Accepted':
      case 'Converted':
        return 'success';
      case 'Sent':
        return 'info';
      case 'Negotiating':
        return 'warning';
      case 'Draft':
        return 'neutral';
      case 'Rejected':
      case 'Expired':
        return 'danger';
      default:
        return 'neutral';
    }
  };

  const handleQuickWhatsApp = (qt) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareToken = qt.shareToken || qt.id;
    const shareUrl = `${origin}?quotationId=${encodeURIComponent(qt.id)}&token=${encodeURIComponent(shareToken)}`;
    const cleanPhone = (qt.clientPhone || '').replace(/[^0-9]/g, '');
    const phoneForWhatsApp = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    const text = 
`*HOTEL ACCOMMODATION PROPOSAL* 🏨
Property: *${qt.hotelName || 'Grand Horizon Hotel'}*
Quotation Ref: *#${qt.id}*
Client: *${qt.clientName}*
Dates: *${qt.checkIn}* to *${qt.checkOut}* (${qt.nights || 1} Nights)
Category: *${qt.roomType || 'Deluxe Room'}* (${qt.roomsCount || 1} Rooms)
Meal Plan: *${qt.mealPlan || 'Continental Plan'}*

*Total Amount:* ₹${Number(qt.total || 0).toLocaleString('en-IN')} (Incl. of Taxes)
${qt.advanceRequired ? `*Advance Required:* ₹${Number(qt.advanceRequired).toLocaleString('en-IN')}\n` : ''}
🔗 *View & Confirm Proposal Online:*
${shareUrl}

For bookings or modifications, reply to this message or contact reservations desk.`;

    const waUrl = phoneForWhatsApp
      ? `https://wa.me/${phoneForWhatsApp}?text=${encodeURIComponent(text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
    showToast.success(`Opening WhatsApp for ${qt.clientName}!`);
  };

  const handleQuickCopyLink = (qt) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareToken = qt.shareToken || qt.id;
    const shareUrl = `${origin}?quotationId=${encodeURIComponent(qt.id)}&token=${encodeURIComponent(shareToken)}`;
    navigator.clipboard.writeText(shareUrl);
    showToast.success(`Proposal link for #${qt.id} copied to clipboard!`);
  };

  const handleQuickDownload = (qt) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareToken = qt.shareToken || qt.id;
    const shareUrl = `${origin}?quotationId=${encodeURIComponent(qt.id)}&token=${encodeURIComponent(shareToken)}`;

    const docHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Quotation #${qt.id} - ${qt.hotelName || 'Hotel'}</title>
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
      <div class="hotel-name">${qt.hotelName || 'Grand Horizon Hotel'}</div>
      <div style="font-size: 13px; color: #64748b;">${qt.hotelContact?.address || ''} • Tel: ${qt.hotelContact?.phone || ''}</div>
      <div style="font-size: 12px; color: #64748b;">GSTIN: ${qt.hotelContact?.gstin || ''} • Email: ${qt.hotelContact?.email || ''}</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 20px; font-weight: 800; color: #0f172a; font-family: monospace;">#${qt.id}</div>
      <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Date: ${qt.date || ''}</div>
      <div style="font-size: 12px; color: #b45309; font-weight: 600;">Valid Until: ${qt.validUntil || ''}</div>
    </div>
  </div>

  <div class="section grid">
    <div class="card">
      <div class="card-title">Client Information</div>
      <div style="font-size: 16px; font-weight: 800; color: #0f172a;">${qt.clientName || 'Valued Guest'}</div>
      ${qt.clientCompany ? `<div style="font-size: 13px; font-weight: 600; color: #334155; margin-top: 2px;">${qt.clientCompany}</div>` : ''}
      <div style="font-size: 12px; color: #64748b; margin-top: 4px;">${qt.clientEmail || ''} ${qt.clientPhone ? '• ' + qt.clientPhone : ''}</div>
      ${qt.clientAddress ? `<div style="font-size: 12px; color: #64748b; margin-top: 2px;">${qt.clientAddress}</div>` : ''}
      ${qt.clientGstin ? `<div style="font-size: 12px; color: #64748b; margin-top: 2px;">GSTIN: ${qt.clientGstin}</div>` : ''}
    </div>

    <div class="card">
      <div class="card-title">Reservation & Stay Summary</div>
      <div style="font-size: 15px; font-weight: 800; color: #0f172a;">${qt.roomType || 'Deluxe Room'} (${qt.roomsCount || 1} Room${(qt.roomsCount || 1) > 1 ? 's' : ''})</div>
      <div style="font-size: 13px; color: #334155; margin-top: 4px;">Check-In: <strong>${qt.checkIn}</strong> | Check-Out: <strong>${qt.checkOut}</strong></div>
      <div style="font-size: 12px; color: #64748b; margin-top: 2px;">Duration: ${qt.nights || 1} Nights • Guests: ${qt.adults || 2} Adults</div>
      <div style="font-size: 12px; color: #15803d; font-weight: 700; margin-top: 4px;">Meal Plan: ${qt.mealPlan || 'Continental Plan'}</div>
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
        ${(qt.items || []).map((it, idx) => `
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
        <span>₹${Number(qt.subtotal || 0).toLocaleString('en-IN')}</span>
      </div>
      <div class="totals-row">
        <span>GST (${qt.taxRate || 12}%)</span>
        <span>₹${Number(qt.tax || 0).toLocaleString('en-IN')}</span>
      </div>
      ${Number(qt.discount || 0) > 0 ? `
      <div class="totals-row" style="color: #15803d; font-weight: 600;">
        <span>Special Discount</span>
        <span>-₹${Number(qt.discount).toLocaleString('en-IN')}</span>
      </div>` : ''}
      <div class="totals-row grand-total">
        <span>Total Quotation</span>
        <span>₹${Number(qt.total || 0).toLocaleString('en-IN')}</span>
      </div>
      ${Number(qt.advanceRequired || 0) > 0 ? `
      <div class="totals-row" style="font-size: 12px; color: #b45309; font-weight: 700; padding-top: 8px;">
        <span>Advance Payment Required</span>
        <span>₹${Number(qt.advanceRequired).toLocaleString('en-IN')}</span>
      </div>` : ''}
    </div>
  </div>

  ${(qt.bankDetails?.accountNumber || qt.bankDetails?.upiId) ? `
  <div class="section card">
    <div class="card-title">Payment & Bank Transfer Details</div>
    <div class="grid" style="font-size: 13px;">
      <div>Bank: <strong>${qt.bankDetails?.bankName || ''}</strong></div>
      <div>Account No: <strong style="font-family: monospace;">${qt.bankDetails?.accountNumber || ''}</strong></div>
      <div>Account Name: <strong>${qt.bankDetails?.accountName || qt.hotelName}</strong></div>
      <div>IFSC Code: <strong style="font-family: monospace;">${qt.bankDetails?.ifsc || ''}</strong></div>
      ${qt.bankDetails?.upiId ? `<div>UPI ID: <strong style="color: #047857;">${qt.bankDetails.upiId}</strong></div>` : ''}
    </div>
  </div>` : ''}

  ${qt.inclusions ? `
  <div class="section" style="font-size: 12px;">
    <strong style="color: #0f172a;">Complimentary Inclusions:</strong><br>
    <pre style="font-family: inherit; white-space: pre-wrap; color: #475569; margin-top: 4px; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0;">${qt.inclusions}</pre>
  </div>` : ''}

  ${qt.terms ? `
  <div class="section" style="font-size: 12px;">
    <strong style="color: #0f172a;">Terms & Cancellation Policy:</strong><br>
    <pre style="font-family: inherit; white-space: pre-wrap; color: #475569; margin-top: 4px; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0;">${qt.terms}</pre>
  </div>` : ''}

  <div class="footer">
    <p>View interactive proposal online: <a href="${shareUrl}" target="_blank" style="color: #2563eb;">${shareUrl}</a></p>
    <p>This is a computer-generated proposal issued by <strong>${qt.hotelName || 'Grand Horizon Hotel'}</strong>.</p>
  </div>
</body>
</html>`;

    const blob = new Blob([docHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${qt.id}_${(qt.clientName || 'Proposal').replace(/[^a-zA-Z0-9]/g, '_')}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast.success(`Proposal document for #${qt.id} downloaded!`);
  };

  return (
    <div className="space-y-6 pb-12 text-left">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span>Hotel Quotations & Price Proposals</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-lime-100 text-lime-800 border border-lime-300">
              Customizable & Shareable
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Create tailored room proposals based on booking API rates, customize line items, share via WhatsApp/Public Web Link, and convert directly to PMS bookings.
          </p>
        </div>

        {canCreateQuotation && (
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={onOpenCreate}
            className="font-bold shadow-sm shadow-lime-200 text-xs px-4 py-2 shrink-0"
          >
            Create Quotation
          </Button>
        )}
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle space-y-1">
          <span className="text-xs font-semibold text-slate-500">Total Proposals</span>
          <div className="text-2xl font-black text-slate-900">{totalCount}</div>
          <span className="text-[11px] text-slate-400">Created across properties</span>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle space-y-1">
          <span className="text-xs font-semibold text-slate-500">Active / In Negotiation</span>
          <div className="text-2xl font-black text-blue-600">{activeSentCount}</div>
          <span className="text-[11px] text-blue-500 font-semibold">Awaiting client approval</span>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle space-y-1">
          <span className="text-xs font-semibold text-slate-500">Accepted & Converted</span>
          <div className="text-2xl font-black text-emerald-600">{convertedCount}</div>
          <span className="text-[11px] text-emerald-600 font-bold">{conversionRate}% conversion rate</span>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle space-y-1">
          <span className="text-xs font-semibold text-slate-500">Total Proposal Value</span>
          <div className="text-2xl font-black text-slate-900">
            ₹{totalPipelineValue.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-slate-400">Gross pipeline quotation value</span>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ID, client name, company, phone, room..."
              className="w-full pl-9 pr-3.5 py-2 text-xs text-slate-800 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500"
            />
          </div>

          {/* Hotel Filter (For Superadmin or property selector) */}
          {isSuperadmin && hotels.length > 1 && (
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-bold text-slate-500">Property:</span>
              <select
                value={hotelFilter}
                onChange={(e) => setHotelFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold text-slate-800 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none"
              >
                <option value="ALL">All Properties ({hotels.length})</option>
                {hotels.map(h => (
                  <option key={h.hotelId || h.id} value={h.hotelId || h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {['ALL', 'SENT', 'DRAFT', 'ACCEPTED', 'NEGOTIATING', 'CONVERTED', 'REJECTED', 'EXPIRED'].map(st => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                filter === st
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st === 'ALL' ? 'All Quotations' : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Quotations List Table */}
      {filteredQuotations.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-lime-100 text-lime-800 flex items-center justify-center">
            <FileSpreadsheet className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">No Quotations Found</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
              {search || filter !== 'ALL'
                ? 'No quotations match your current search or filter criteria. Try clearing filters.'
                : 'Create your first custom price quotation for your hotel guests or corporate groups.'}
            </p>
          </div>
          {canCreateQuotation && (
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={onOpenCreate}
              className="font-bold text-xs shadow-sm shadow-lime-200 mx-auto"
            >
              Create First Quotation
            </Button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-subtle overflow-hidden">
          <div className="overflow-x-auto">
            <table className="stack-on-mobile w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/90 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200">
                  <th className="py-3.5 px-4">Ref & Date</th>
                  <th className="py-3.5 px-4">Client / Organization</th>
                  <th className="py-3.5 px-4">Hotel Property</th>
                  <th className="py-3.5 px-4">Stay & Room Type</th>
                  <th className="py-3.5 px-4 text-right">Quotation Amount</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredQuotations.map((qt) => (
                  <tr key={qt.id} className="hover:bg-slate-50/60 transition-colors">
                    {/* Ref & Date */}
                    <td data-label="Reference" className="py-3.5 px-4">
                      <div className="font-mono font-bold text-slate-900">{qt.id}</div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>Issued: {qt.date || 'Today'}</span>
                      </div>
                    </td>

                    {/* Client / Organization */}
                    <td data-label="Client" className="py-3.5 px-4">
                      <div className="font-extrabold text-slate-900">{qt.clientName}</div>
                      {qt.clientCompany && (
                        <div className="text-[11px] font-semibold text-slate-600">
                          {qt.clientCompany}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-400">
                        {qt.clientPhone || qt.clientEmail || 'No contact provided'}
                      </div>
                    </td>

                    {/* Hotel Property */}
                    <td data-label="Property" className="py-3.5 px-4">
                      <div className="font-bold text-slate-800 flex items-center gap-1.5 justify-end sm:justify-start">
                        <Building2 className="w-3.5 h-3.5 text-lime-600" />
                        <span>{qt.hotelName || 'My Hotel'}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        ID: #{qt.hotelId || 1}
                      </div>
                    </td>

                    {/* Stay & Room Type */}
                    <td data-label="Stay" className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{qt.roomType || 'Deluxe Room'}</div>
                      <div className="text-[11px] text-slate-500">
                        {qt.checkIn} → {qt.checkOut} ({qt.nights || 1} Nights, {qt.roomsCount || 1} Room)
                      </div>
                      <div className="text-[10px] text-lime-800 font-semibold">
                        {qt.mealPlan || 'CP'}
                      </div>
                    </td>

                    {/* Quotation Amount */}
                    <td data-label="Amount" className="py-3.5 px-4 text-right">
                      <div className="text-sm font-black text-slate-950">
                        {qt.currency || '₹'}{Number(qt.total || 0).toLocaleString('en-IN')}
                      </div>
                      {Boolean(qt.advanceRequired) && (
                        <div className="text-[10px] font-bold text-amber-700">
                          Adv: ₹{Number(qt.advanceRequired).toLocaleString('en-IN')}
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td data-label="Status" className="py-3.5 px-4 text-center">
                      <Badge variant={getStatusBadgeVariant(qt.status)}>
                        {qt.status || 'Active'}
                      </Badge>
                      {qt.validUntil && (
                        <div className="text-[10px] text-slate-400 mt-1">
                          Till {qt.validUntil}
                        </div>
                      )}
                    </td>

                    {/* Actions */}
                    <td data-label="" className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {/* 1-Click WhatsApp Direct Share */}
                        {canShareQuotation && (
                          <button
                            onClick={() => handleQuickWhatsApp(qt)}
                            className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                            title="Direct Share on WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        )}

                        {/* 1-Click Copy Public Share Link */}
                        <button
                          onClick={() => handleQuickCopyLink(qt)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                          title="Copy Public Web Proposal Link"
                        >
                          <Copy className="w-4 h-4" />
                        </button>

                        {/* 1-Click Download Document (.html) */}
                        <button
                          onClick={() => handleQuickDownload(qt)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                          title="Download Offline Proposal Document (.html)"
                        >
                          <Download className="w-4 h-4" />
                        </button>

                        {/* Interactive Full Preview & Print */}
                        <button
                          onClick={() => onOpenPreview(qt)}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-100 transition-colors cursor-pointer"
                          title="View / Print Proposal"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>

                        {/* Multi-channel Share Modal (Email, etc.) */}
                        {canShareQuotation && (
                          <button
                            onClick={() => onOpenShare(qt)}
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                            title="Multi-Channel Share & Email Dispatch"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                        )}

                        {/* Edit Button */}
                        {canEditQuotation && (
                          <button
                            onClick={() => onOpenEdit(qt)}
                            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                            title="Edit Quotation"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        )}

                        {/* Convert to Booking Button */}
                        {canCreateBooking && qt.status !== 'Converted' && (
                          <button
                            onClick={() => onConvertToBooking(qt)}
                            className="p-1.5 rounded-lg text-lime-700 hover:bg-lime-50 transition-colors cursor-pointer font-bold"
                            title="Convert to Confirmed Reservation"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}

                        {/* Delete Button */}
                        {canDeleteQuotation && (
                          <button
                            onClick={() => onDeleteQuotation(qt)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Quotation"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
