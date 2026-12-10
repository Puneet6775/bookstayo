import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Tabs } from '../components/common/Tabs';
import { api } from '../api/client';
import {
  Receipt,
  Search,
  Plus,
  Edit,
  CreditCard,
  Building2,
  DollarSign,
  Printer,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  RotateCcw
} from 'lucide-react';
import { Modal } from '../components/common/Modal';

function invoiceRecorded(invoice) {
  const status = String(invoice?.status || '').trim().toLowerCase();
  if (status === 'unpaid') return false;
  if (status === 'paid' || status === 'partial') return true;
  return Number(invoice?.paidAmount) > 0;
}

export function BillingInvoicesPage({
  invoices = [],
  hotels = [],
  selectedHotelId = 'ALL',
  onSelectInvoice,
  onEditInvoice,
  onCreateInvoice,
  onPayInvoice,
  onRefundInvoice
}) {
  const [mainView, setMainView] = useState('INVOICES'); // 'INVOICES' | 'TRANSACTIONS'
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [hotelFilter, setHotelFilter] = useState(selectedHotelId || 'ALL');
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundError, setRefundError] = useState('');

  // Fetch Razorpay payments list from server
  const { data: payments = [], isLoading: isPaymentsLoading } = useQuery({
    queryKey: ['payments', hotelFilter],
    queryFn: () => api.getPayments({ hotelId: hotelFilter })
  });

  const filteredInvoices = invoices.filter(invoiceRecorded).filter(inv => {
    if (hotelFilter !== 'ALL') {
      if (inv.hotelId != null && String(inv.hotelId) !== String(hotelFilter)) return false;
    }
    const invoiceStatus = String(inv.status || '').toLowerCase();
    if (filter === 'PAID' && invoiceStatus !== 'paid') return false;
    if (filter === 'UNPAID' && invoiceStatus === 'paid') return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        inv.id.toLowerCase().includes(q) ||
        (inv.guestName || '').toLowerCase().includes(q) ||
        (inv.bookingCode || inv.bookingId || '').toLowerCase().includes(q) ||
        (inv.hotelName || '').toLowerCase().includes(q) ||
        (inv.roomNumber || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredPayments = payments.filter(p => {
    if (search) {
      const q = search.toLowerCase();
      return (
        (p.razorpayPaymentId || '').toLowerCase().includes(q) ||
        (p.razorpayOrderId || '').toLowerCase().includes(q) ||
        (p.guestName || '').toLowerCase().includes(q) ||
        (p.invoiceId || '').toLowerCase().includes(q) ||
        (p.bookingId || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalCollected = filteredInvoices.reduce((acc, i) => acc + (i.paidAmount || 0), 0);
  const totalPending = filteredInvoices.reduce((acc, i) => acc + (i.balance || 0), 0);
  const razorpayCaptured = payments
    .filter(p => p.status === 'captured')
    .reduce((acc, p) => acc + (p.amount || 0), 0);

  return (
    <div className="space-y-6 pb-12 text-left">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span>Hotel-Wise Billing, Editable Invoices & Payments</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-lime-100 text-lime-800 border border-lime-300">
              Multi-Property Active
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Hotel-specific GST folios, customizable line items, bank accounts, UPI settlement, and Razorpay logs
          </p>
        </div>

        {/* View Switcher Tabs & + Create Invoice Button */}
        <div className="flex items-center gap-2">
          {onCreateInvoice && (
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={onCreateInvoice}
              className="font-bold shadow-sm shadow-lime-200 text-xs px-3 py-1.5"
            >
              Create Invoice
            </Button>
          )}

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              onClick={() => setMainView('INVOICES')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mainView === 'INVOICES'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Invoices ({filteredInvoices.length})
            </button>
            <button
              onClick={() => setMainView('TRANSACTIONS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                mainView === 'TRANSACTIONS'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <span>Gateway Logs ({payments.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
          <span className="text-xs font-semibold text-slate-500">Total Billed Tariff</span>
          <div className="text-2xl font-black text-slate-900 mt-1">
            ₹{(totalCollected + totalPending).toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-slate-400">Total hotel bookings & services</span>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
          <span className="text-xs font-semibold text-slate-500">Total Settled Revenue</span>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            ₹{totalCollected.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-emerald-700 font-semibold">Online & front desk receipts</span>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
          <span className="text-xs font-semibold text-slate-500">Pending Receivables</span>
          <div className="text-2xl font-black text-amber-600 mt-1">
            ₹{totalPending.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-amber-700 font-semibold">Outstanding balance due</span>
        </div>

        <div className="p-5 bg-gradient-to-br from-slate-900 to-lime-950 text-white rounded-2xl border border-lime-900/40 shadow-subtle">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-lime-400 uppercase tracking-wider">Razorpay Captured</span>
            <CreditCard className="w-4 h-4 text-lime-400" />
          </div>
          <div className="text-2xl font-black text-white mt-1">
            ₹{razorpayCaptured.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-slate-300 font-medium">
            {payments.filter(p => p.status === 'captured').length} online transactions verified
          </span>
        </div>
      </div>

      {mainView === 'INVOICES' ? (
        /* Invoices List */
        <Card
          title="Tax Invoices & Billing Folios (Hotel-Wise)"
          subtitle="Click on any invoice to view folio, or click Edit to customize line items, GST rates, or hotel particulars"
          action={
            <div className="flex flex-wrap items-center gap-3">
              {hotels.length > 1 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={hotelFilter}
                    onChange={(e) => setHotelFilter(e.target.value)}
                    className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
                  >
                    <option value="ALL">All Properties</option>
                    {hotels.map(h => (
                      <option key={h.hotelId || h.id} value={String(h.hotelId || h.id)}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="relative w-full sm:w-48">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search invoice or guest..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 w-full"
                />
              </div>

              <Tabs
                tabs={['ALL', 'PAID', 'UNPAID']}
                activeTab={filter}
                onChange={setFilter}
                size="sm"
              />
            </div>
          }
        >
          <div className="overflow-x-auto -mx-5 -my-2 custom-scrollbar">
            <table className="stack-on-mobile w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-100">
                <tr>
                  <th className="py-3 px-5">Invoice #</th>
                  <th className="py-3 px-4">Hotel Property</th>
                  <th className="py-3 px-4">Booking Ref</th>
                  <th className="py-3 px-4">Guest Name</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Tax (₹)</th>
                  <th className="py-3 px-4 text-right">Total (₹)</th>
                  <th className="py-3 px-4 text-right">Balance Due (₹)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredInvoices.map((inv) => {
                  const hasBalance = Number(inv.balance || 0) > 0;
                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                      onClick={() => onSelectInvoice && onSelectInvoice(inv)}
                    >
                      <td data-label="Invoice" className="py-3.5 px-5 font-bold font-mono text-slate-900 group-hover:text-lime-700">
                        {inv.id}
                      </td>
                      <td data-label="Hotel" className="py-3.5 px-4 font-bold text-slate-700">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-semibold">
                          <Building2 className="w-3 h-3 text-slate-500" />
                          <span className="max-w-[130px] truncate">{inv.hotelName || 'Primary Property'}</span>
                        </span>
                      </td>
                      <td data-label="Booking" className="py-3.5 px-4 font-semibold text-slate-600 font-mono">
                        {inv.bookingCode || inv.bookingId}
                      </td>
                      <td data-label="Guest" className="py-3.5 px-4 font-bold text-slate-800">
                        {inv.guestName}
                      </td>
                      <td data-label="Room" className="py-3.5 px-4 font-medium text-slate-600">
                        {inv.roomNumber ? `Room ${inv.roomNumber}` : '—'}
                      </td>
                      <td data-label="Date" className="py-3.5 px-4 text-slate-400">
                        {inv.date}
                      </td>
                      <td data-label="Tax" className="py-3.5 px-4 text-right font-mono text-slate-600">
                        ₹{(inv.tax || 0).toLocaleString('en-IN')}
                      </td>
                      <td data-label="Total" className="py-3.5 px-4 text-right font-black text-slate-900 font-mono">
                        ₹{inv.total.toLocaleString('en-IN')}
                      </td>
                      <td data-label="Balance" className="py-3.5 px-4 text-right font-extrabold text-amber-600 font-mono">
                        ₹{(inv.balance || 0).toLocaleString('en-IN')}
                      </td>
                      <td data-label="Status" className="py-3.5 px-4">
                        <Badge variant={inv.status}>{inv.status}</Badge>
                      </td>
                      <td data-label="" className="py-3.5 px-4 text-center" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => onEditInvoice && onEditInvoice(inv)}
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                            title="Edit Invoice Particulars"
                          >
                            <Edit className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          {hasBalance && (
                            <button
                              onClick={() => onPayInvoice && onPayInvoice(inv)}
                              className="px-2 py-1 bg-lime-400 hover:bg-lime-500 text-slate-950 rounded-lg text-xs font-black transition-all shadow-2xs flex items-center gap-1 cursor-pointer"
                              title="Settle with Razorpay"
                            >
                              <CreditCard className="w-3 h-3" />
                              <span>Pay</span>
                            </button>
                          )}
                          {Number(inv.paidAmount || 0) > 0 && (
                            <button
                              onClick={() => {
                                setRefundTarget(inv);
                                setRefundAmount(String(inv.paidAmount));
                                setRefundError('');
                              }}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                              title="Refund the guest and text their phone"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Refund</span>
                            </button>
                          )}
                          <button
                            onClick={() => onSelectInvoice && onSelectInvoice(inv)}
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                          >
                            Folio
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        /* Razorpay Gateway Transactions List */
        <Card
          title="Razorpay Payment Transactions & Audit Trail"
          subtitle="Real-time settlement records authenticated via Razorpay HMAC SHA-256 signatures"
          action={
            <div className="relative w-full sm:w-52">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search transactions..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 sm:w-52 sm:py-1.5"
              />
            </div>
          }
        >
          <div className="overflow-x-auto -mx-5 -my-2 custom-scrollbar">
            <table className="stack-on-mobile w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-100">
                <tr>
                  <th className="py-3 px-5">Payment ID</th>
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Guest</th>
                  <th className="py-3 px-4">Property</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 font-mono">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80">
                    <td data-label="Payment" className="py-3 px-5 font-bold text-slate-900">{p.razorpayPaymentId || p.id}</td>
                    <td data-label="Order" className="py-3 px-4 text-slate-500">{p.razorpayOrderId}</td>
                    <td data-label="Guest" className="py-3 px-4 font-sans font-bold text-slate-800">{p.guestName}</td>
                    <td data-label="Property" className="py-3 px-4 font-sans">
                      <div className="font-semibold text-slate-800">{p.hotelName || (p.hotelId ? `Hotel #${p.hotelId}` : 'All Properties')}</div>
                    </td>
                    <td data-label="Amount" className="py-3 px-4 font-black text-emerald-600">₹{p.amount?.toLocaleString('en-IN')}</td>
                    <td data-label="Method" className="py-3 px-4 font-sans font-medium text-slate-600">{p.method || 'Online'}</td>
                    <td data-label="Status" className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        {p.status}
                      </span>
                    </td>
                    <td data-label="When" className="py-3 px-4 text-slate-400 text-[11px]">
                      {p.verifiedAt ? new Date(p.verifiedAt).toLocaleString('en-IN') : 'Just now'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Modal
        isOpen={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title="Refund guest"
        subtitle={refundTarget ? `${refundTarget.guestName} · ${refundTarget.id}` : ''}
        maxWidth="max-w-md"
        footer={
          <>
            <button type="button" className="px-3 py-2 text-sm font-semibold text-slate-600" onClick={() => setRefundTarget(null)}>Cancel</button>
            <button
              type="button"
              className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold"
              onClick={() => {
                const paid = Number(refundTarget?.paidAmount || 0);
                const amount = Math.round(Number(refundAmount) * 100) / 100;
                if (!(amount > 0) || amount > paid + 0.001) {
                  setRefundError(`Enter an amount up to ₹${paid.toLocaleString('en-IN')}.`);
                  return;
                }
                onRefundInvoice?.(refundTarget, amount);
                setRefundTarget(null);
              }}
            >
              Record refund
            </button>
          </>
        }
      >
        <label className="block text-sm font-semibold text-slate-700">
          Amount (₹)
          <input
            type="number"
            min="1"
            step="1"
            value={refundAmount}
            onChange={event => { setRefundAmount(event.target.value); setRefundError(''); }}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        {refundError && <p className="mt-2 text-sm text-red-600" role="alert">{refundError}</p>}
        <p className="mt-3 text-xs text-slate-500">This lowers the amount paid on the invoice and texts the phone number saved with the booking.</p>
      </Modal>
    </div>
  );
}
