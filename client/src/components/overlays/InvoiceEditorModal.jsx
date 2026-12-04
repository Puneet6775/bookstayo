import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Plus, Trash2, Calculator, Receipt, Building2, User, CreditCard, Sparkles, AlertCircle } from 'lucide-react';
import { showToast } from '../common/Toast';

export function InvoiceEditorModal({
  isOpen,
  onClose,
  invoice = null,
  hotels = [],
  selectedHotelId = null,
  onSave,
  isSaving = false
}) {
  const [formData, setFormData] = useState({
    id: '',
    bookingId: '',
    hotelId: 1,
    hotelName: '',
    guestName: '',
    guestEmail: '',
    guestPhone: '',
    guestAddress: '',
    guestIdDoc: 'Aadhaar Card (Verified)',
    roomNumber: '101',
    roomType: 'Deluxe Room',
    checkIn: new Date().toISOString().split('T')[0],
    checkOut: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    date: new Date().toISOString().split('T')[0],
    dueDate: '',
    items: [
      { desc: 'Room Accommodation', sac: '996311', qty: 2, rate: 4500, amount: 9000 }
    ],
    taxRate: 12,
    discount: 0,
    paidAmount: 0,
    paymentMethod: 'Credit Card',
    notes: 'Thank you for your stay with us.',
    terms: '1. Official GST tax invoice.\n2. Standard checkout time is 11:00 AM.'
  });

  useEffect(() => {
    if (invoice) {
      setFormData({
        id: invoice.id || '',
        bookingId: invoice.bookingId || '',
        hotelId: invoice.hotelId || selectedHotelId || 1,
        hotelName: invoice.hotelName || '',
        guestName: invoice.guestName || '',
        guestEmail: invoice.guestEmail || '',
        guestPhone: invoice.guestPhone || '',
        guestAddress: invoice.guestAddress || '',
        guestIdDoc: invoice.guestIdDoc || 'Aadhaar Card (Verified)',
        roomNumber: invoice.roomNumber || '',
        roomType: invoice.roomType || '',
        checkIn: invoice.checkIn || new Date().toISOString().split('T')[0],
        checkOut: invoice.checkOut || new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
        date: invoice.date || new Date().toISOString().split('T')[0],
        dueDate: invoice.dueDate || '',
        items: (invoice.items && invoice.items.length)
          ? invoice.items.map(it => ({
              desc: it.desc || 'Service Item',
              sac: it.sac || '996311',
              qty: Number(it.qty) || 1,
              rate: Number(it.rate) || Number(it.amount) || 0,
              amount: Number(it.amount) || 0
            }))
          : [{ desc: 'Room Accommodation', sac: '996311', qty: 2, rate: 4500, amount: 9000 }],
        taxRate: invoice.taxRate != null ? Number(invoice.taxRate) : 12,
        discount: Number(invoice.discount || 0),
        paidAmount: Number(invoice.paidAmount || 0),
        paymentMethod: invoice.paymentMethod || 'Credit Card',
        notes: invoice.notes || 'Thank you for your stay with us.',
        terms: invoice.terms || '1. Official GST tax invoice.\n2. Standard checkout time is 11:00 AM.'
      });
    } else {
      const activeHotel = hotels.find(h => String(h.hotelId) === String(selectedHotelId) || String(h.id) === String(selectedHotelId)) || hotels[0];
      const hId = activeHotel?.hotelId || activeHotel?.id || 1;
      setFormData({
        id: `INV-H${hId}-${Date.now().toString().slice(-6)}`,
        bookingId: `DIRECT-${Date.now().toString().slice(-5)}`,
        hotelId: hId,
        hotelName: activeHotel?.name || '',
        guestName: '',
        guestEmail: '',
        guestPhone: '',
        guestAddress: '',
        guestIdDoc: 'Aadhaar Card (Verified)',
        roomNumber: '101',
        roomType: 'Deluxe Room',
        checkIn: new Date().toISOString().split('T')[0],
        checkOut: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
        date: new Date().toISOString().split('T')[0],
        dueDate: '',
        items: [
          { desc: 'Room Accommodation', sac: '996311', qty: 2, rate: 5000, amount: 10000 }
        ],
        taxRate: 12,
        discount: 0,
        paidAmount: 0,
        paymentMethod: 'Credit Card',
        notes: 'Thank you for choosing to stay with us.',
        terms: '1. Official GST tax invoice.\n2. Standard checkout time is 11:00 AM.'
      });
    }
  }, [invoice, isOpen, selectedHotelId]);

  // Dynamic calculations
  const calculateSubtotal = () => {
    return formData.items.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
  };

  const subtotal = calculateSubtotal();
  const tax = Math.round(subtotal * (Number(formData.taxRate || 0) / 100));
  const total = Math.max(0, subtotal + tax - Number(formData.discount || 0));
  const balance = Math.max(0, total - Number(formData.paidAmount || 0));
  const isPaid = balance === 0;

  const handleItemChange = (index, field, value) => {
    const updated = [...formData.items];
    updated[index] = { ...updated[index], [field]: value };
    if (field === 'qty' || field === 'rate') {
      const q = Number(field === 'qty' ? value : updated[index].qty) || 1;
      const r = Number(field === 'rate' ? value : updated[index].rate) || 0;
      updated[index].amount = q * r;
    }
    setFormData({ ...formData, items: updated });
  };

  const handleAddItem = () => {
    setFormData({
      ...formData,
      items: [
        ...formData.items,
        { desc: 'Additional Guest Service / Dining', sac: '996331', qty: 1, rate: 1000, amount: 1000 }
      ]
    });
  };

  const handleRemoveItem = (index) => {
    if (formData.items.length <= 1) {
      showToast({ title: 'At least one line item is required', type: 'warning' });
      return;
    }
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== index)
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.guestName.trim()) {
      showToast({ title: 'Guest name is required', type: 'error' });
      return;
    }
    if (!(Number(formData.paidAmount) > 0)) {
      showToast({ title: 'An invoice is created when the payment is recorded.', type: 'error' });
      return;
    }

    const payload = {
      ...formData,
      subtotal,
      tax,
      total,
      balance,
      status: isPaid ? 'Paid' : Number(formData.paidAmount) > 0 ? 'Partial' : 'Unpaid'
    };

    onSave(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={invoice ? `Edit Hotel Invoice: ${invoice.id}` : 'Create New Hotel Invoice / Folio'}
      size="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6 text-left max-h-[80vh] overflow-y-auto pr-2 custom-scrollbar">
        {/* Hotel & Property Selector */}
        <div className="p-4 bg-slate-50 border border-slate-200/90 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-lime-700" />
              <span>Hotel Property Assignment</span>
            </span>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-lime-100 text-lime-800 rounded-md">
              Property #{formData.hotelId}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Hotel Property</label>
              <select
                value={formData.hotelId}
                onChange={(e) => {
                  const hId = Number(e.target.value);
                  const h = hotels.find(item => Number(item.hotelId || item.id) === hId);
                  setFormData({
                    ...formData,
                    hotelId: hId,
                    hotelName: h?.name || formData.hotelName
                  });
                }}
                className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
              >
                {hotels.map(h => (
                  <option key={h.hotelId || h.id} value={h.hotelId || h.id}>
                    {h.name} (#{h.hotelId || h.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Invoice / Folio No.</label>
              <input
                type="text"
                value={formData.id}
                onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                className="w-full text-xs font-mono font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Invoice Date</label>
              <input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
                required
              />
            </div>
          </div>
        </div>

        {/* Guest Details */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-slate-500" />
            <span>Billed To / Guest Particulars</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Guest Full Name *</label>
              <input
                type="text"
                placeholder="e.g. Rahul Sharma"
                value={formData.guestName}
                onChange={(e) => setFormData({ ...formData, guestName: e.target.value })}
                className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Email Address</label>
              <input
                type="email"
                placeholder="guest@example.com"
                value={formData.guestEmail}
                onChange={(e) => setFormData({ ...formData, guestEmail: e.target.value })}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Contact Phone</label>
              <input
                type="tel"
                placeholder="+91 98765 43210"
                value={formData.guestPhone}
                onChange={(e) => setFormData({ ...formData, guestPhone: e.target.value })}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Room Number</label>
              <input
                type="text"
                placeholder="e.g. 204 or Villa 3"
                value={formData.roomNumber}
                onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })}
                className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Room Category / Type</label>
              <input
                type="text"
                placeholder="e.g. Luxury Pool Villa"
                value={formData.roomType}
                onChange={(e) => setFormData({ ...formData, roomType: e.target.value })}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Associated Booking ID</label>
              <input
                type="text"
                placeholder="e.g. BK-10842"
                value={formData.bookingId}
                onChange={(e) => setFormData({ ...formData, bookingId: e.target.value })}
                className="w-full text-xs font-mono bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
              />
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-slate-500" />
              <span>Line Items & Services (HSN/SAC 996311)</span>
            </h4>
            <button
              type="button"
              onClick={handleAddItem}
              className="flex items-center gap-1 text-xs font-bold text-lime-700 hover:text-lime-800 bg-lime-50 hover:bg-lime-100 px-2.5 py-1 rounded-lg border border-lime-200 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Item</span>
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2 px-3">Description</th>
                  <th className="py-2 px-2 w-20">SAC</th>
                  <th className="py-2 px-2 w-16 text-center">Qty</th>
                  <th className="py-2 px-2 w-24 text-right">Unit Rate (₹)</th>
                  <th className="py-2 px-3 w-28 text-right">Amount (₹)</th>
                  <th className="py-2 px-2 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {formData.items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="p-2">
                      <input
                        type="text"
                        value={item.desc}
                        onChange={(e) => handleItemChange(idx, 'desc', e.target.value)}
                        className="w-full text-xs font-medium bg-white border border-slate-200 rounded-lg px-2 py-1 outline-none focus:border-lime-500"
                        placeholder="Particulars..."
                        required
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={item.sac}
                        onChange={(e) => handleItemChange(idx, 'sac', e.target.value)}
                        className="w-full text-xs font-mono text-center bg-white border border-slate-200 rounded-lg px-1 py-1 outline-none focus:border-lime-500"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="1"
                        value={item.qty}
                        onChange={(e) => handleItemChange(idx, 'qty', e.target.value)}
                        className="w-full text-xs font-bold text-center bg-white border border-slate-200 rounded-lg px-1 py-1 outline-none focus:border-lime-500"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="0"
                        value={item.rate}
                        onChange={(e) => handleItemChange(idx, 'rate', e.target.value)}
                        className="w-full text-xs font-mono text-right bg-white border border-slate-200 rounded-lg px-2 py-1 outline-none focus:border-lime-500"
                      />
                    </td>
                    <td className="p-2 text-right font-mono font-bold text-slate-800">
                      ₹{Number(item.amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                        title="Delete line"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals & Tax Calculation Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200/90 rounded-2xl">
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">GST Tax Rate</label>
              <select
                value={formData.taxRate}
                onChange={(e) => setFormData({ ...formData, taxRate: Number(e.target.value) })}
                className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
              >
                <option value={12}>12% GST (6% CGST + 6% SGST) — Standard Hotel</option>
                <option value={18}>18% GST (9% CGST + 9% SGST) — Luxury Tariff</option>
                <option value={5}>5% GST (Room tariff &lt; ₹7,500)</option>
                <option value={0}>0% GST (Tax Exempt / SEZ)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Special Discount (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={formData.discount}
                  onChange={(e) => setFormData({ ...formData, discount: Number(e.target.value) })}
                  className="w-full text-xs font-mono bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Amount Paid to Date (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={formData.paidAmount}
                  onChange={(e) => setFormData({ ...formData, paidAmount: Number(e.target.value) })}
                  className="w-full text-xs font-mono font-bold text-emerald-700 bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Payment Method</label>
              <select
                value={formData.paymentMethod}
                onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
              >
                <option value="Credit Card">Credit Card / POS</option>
                <option value="UPI / QR">UPI / Google Pay / PhonePe</option>
                <option value="Cash">Cash at Front Desk</option>
                <option value="Razorpay">Razorpay Online Gateway</option>
                <option value="Net Banking">Bank Transfer / NEFT</option>
              </select>
            </div>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-xl flex flex-col justify-between">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Taxable Subtotal:</span>
                <span className="font-mono font-bold">₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>GST @ {formData.taxRate}% (CGST + SGST):</span>
                <span className="font-mono font-bold text-slate-800">+₹{tax.toLocaleString('en-IN')}</span>
              </div>
              {Number(formData.discount) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount Applied:</span>
                  <span className="font-mono font-bold">-₹{Number(formData.discount).toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="border-t border-slate-200 pt-2 flex justify-between text-sm font-extrabold text-slate-900">
                <span>Net Total:</span>
                <span className="font-mono text-base text-slate-950">₹{total.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-xs text-emerald-700 font-semibold">
                <span>Total Received:</span>
                <span className="font-mono font-bold">₹{Number(formData.paidAmount || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-xs font-bold pt-1 border-t border-dashed border-slate-200">
                <span className={balance > 0 ? 'text-amber-700' : 'text-slate-500'}>Outstanding Balance Due:</span>
                <span className={`font-mono text-sm ${balance > 0 ? 'text-amber-600 font-black' : 'text-emerald-700 font-black'}`}>
                  ₹{balance.toLocaleString('en-IN')} {balance === 0 && '✓ Paid'}
                </span>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-400">Payment Status:</span>
              <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                isPaid ? 'bg-emerald-100 text-emerald-800' : Number(formData.paidAmount) > 0 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
              }`}>
                {isPaid ? '✓ FULLY SETTLED' : Number(formData.paidAmount) > 0 ? 'PARTIAL PAYMENT' : 'PENDING PAYMENT'}
              </span>
            </div>
          </div>
        </div>

        {/* Notes & Terms */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Invoice Notes / Guest Remarks</label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full text-xs bg-white border border-slate-200 rounded-xl p-2.5 outline-none focus:border-lime-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Hotel Terms & Conditions</label>
            <textarea
              rows={2}
              value={formData.terms}
              onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
              className="w-full text-xs bg-white border border-slate-200 rounded-xl p-2.5 outline-none focus:border-lime-500"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSaving}
            className="font-bold shadow-sm shadow-lime-200 px-6"
          >
            {isSaving ? 'Saving...' : invoice ? 'Update & Save Invoice' : 'Create & Issue Invoice'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
