import React, { useState } from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Tabs } from '../components/common/Tabs';
import { Select } from '../components/common/Select';
import { Search, Plus, Eye, Trash2 } from 'lucide-react';
import { ContactActions } from '../components/common/ContactActions';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { api } from '../api/client';
import { showToast } from '../components/common/Toast';
import { assignedRoom, formatStayDate, publicBookingId } from '../utils/bookingDocument';
import { openBookingEmail, openBookingWhatsApp } from '../utils/bookingShare';

export function BookingsPage({
  bookings = [],
  hotels = [],
  onOpenNewBooking,
  onOpenOtaBooking,
  onSelectBooking,
  onCancelBooking
}) {
  const [activeTab, setActiveTab] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [hotelFilter, setHotelFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [bookingToDelete, setBookingToDelete] = useState(null);
  const [sharingId, setSharingId] = useState('');

  const hotelFor = (booking) => hotels.find((hotel) => String(hotel.hotelId) === String(booking.hotelId) || hotel.name === booking.hotelName);

  async function sendWhatsApp(booking) {
    setSharingId(`${booking.id}:whatsapp`);
    try {
      const full = await api.getBooking(booking.id).catch(() => booking);
      const invoiceLink = await openBookingWhatsApp(full, full.invoice, hotelFor(full));
      showToast.success(invoiceLink
        ? 'WhatsApp is open. The message includes a link the guest can use to download the invoice.'
        : 'WhatsApp is open. The invoice link is added after the stay is paid.');
    } catch (error) {
      showToast.error(error.message || 'Could not prepare the WhatsApp confirmation.');
    } finally {
      setSharingId('');
    }
  }

  async function sendEmail(booking) {
    setSharingId(`${booking.id}:email`);
    try {
      const full = await api.getBooking(booking.id).catch(() => booking);
      const recipient = String(full.email || booking.email || '').trim();
      const result = await api.sendBookingEmail(booking.id, recipient);
      if (result.compose) {
        await openBookingEmail({ ...full, email: recipient }, full.invoice, hotelFor(full));
        showToast.success(`Email is open to ${recipient} with the booking confirmation.`);
        return;
      }
      showToast.success(result.message || `Confirmation and invoice emailed to ${recipient}.`);
    } catch (error) {
      showToast.error(error.message || 'The confirmation email could not be sent.');
    } finally {
      setSharingId('');
    }
  }

  const text = (value) => String(value ?? '').trim();
  const same = (left, right) => text(left).toLowerCase() === text(right).toLowerCase();
  const hotelNames = [...new Set([
    ...hotels.map(h => h.name),
    ...bookings.map(b => b.hotelName)
  ].map(text).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const sourceNames = [...new Set(bookings.map(b => text(b.source)).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const paymentNames = [...new Set(bookings.map(b => text(b.paymentStatus)).filter(Boolean))];
  const paymentLabel = (status) => {
    const key = text(status).toUpperCase();
    if (key === 'PAID') return 'Paid';
    if (key === 'PENDING') return 'Unpaid';
    if (key === 'PARTIAL') return 'Partial';
    if (key === 'FAILED') return 'Failed';
    return text(status);
  };

  const matchesSearch = (booking) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return [booking.guest, booking.code, booking.id, booking.roomNumber, booking.phone, booking.email, booking.hotelName, booking.roomType]
      .some(v => String(v || '').toLowerCase().includes(q));
  };
  const narrowed = bookings.filter(b => {
    if (text(sourceFilter) !== 'ALL' && !same(b.source, sourceFilter)) return false;
    if (text(hotelFilter) !== 'ALL' && !same(b.hotelName, hotelFilter)) return false;
    if (text(paymentFilter) !== 'ALL' && text(b.paymentStatus).toUpperCase() !== text(paymentFilter).toUpperCase()) return false;
    return matchesSearch(b);
  });
  const tabs = [
    { id: 'ALL', label: 'All Bookings', count: narrowed.length },
    { id: 'CHECKED IN', label: 'Checked In', count: narrowed.filter(b => text(b.status) === 'CHECKED IN').length },
    { id: 'EXPECTED', label: 'Expected', count: narrowed.filter(b => text(b.status) === 'EXPECTED').length },
    { id: 'CHECKED OUT', label: 'Checked Out', count: narrowed.filter(b => text(b.status) === 'CHECKED OUT').length },
    { id: 'NO SHOW', label: 'No Show', count: narrowed.filter(b => text(b.status) === 'NO SHOW').length },
  ];
  const filtered = text(activeTab) === 'ALL'
    ? narrowed
    : narrowed.filter(b => text(b.status) === text(activeTab));

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Booking Management</h2>
          <p className="text-xs text-slate-500">Reservations mapped to hotel inventory, live availability, and room types</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
          {onOpenOtaBooking && (
            <Button variant="outline" onClick={onOpenOtaBooking} className="w-full sm:w-auto">
              Add MMT / Goibibo Booking
            </Button>
          )}
          <Button variant="primary" icon={Plus} onClick={onOpenNewBooking} className="w-full sm:w-auto">
            Create New Booking
          </Button>
        </div>
      </div>

      {/* Main Table Card */}
      <Card
        action={
          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative w-full sm:w-48">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search guest, ID, room..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 sm:py-1.5"
              />
            </div>

            {/* Source dropdown */}
            <Select
              size="sm"
              className="sm:!w-48"
              value={sourceFilter}
              onChange={val => setSourceFilter(val)}
              options={[
                { value: 'ALL', label: 'All Sources' },
                ...sourceNames.map(name => ({ value: name, label: name }))
              ]}
            />

            {/* Hotel dropdown */}
            <Select
              size="sm"
              className="sm:!w-44"
              value={hotelFilter}
              onChange={val => setHotelFilter(val)}
              options={[
                { value: 'ALL', label: 'All Hotels' },
                ...hotelNames.map(name => ({ value: name, label: name }))
              ]}
              searchable={hotelNames.length > 5}
            />

            {/* Payment dropdown */}
            <Select
              size="sm"
              className="sm:!w-36"
              value={paymentFilter}
              onChange={val => setPaymentFilter(val)}
              options={[
                { value: 'ALL', label: 'All Payments' },
                ...paymentNames.map(name => ({ value: name, label: paymentLabel(name) }))
              ]}
            />

            {/* Tabs */}
            <Tabs
              tabs={tabs}
              activeTab={activeTab}
              onChange={setActiveTab}
              size="sm"
            />
          </div>
        }
      >
        <div className="overflow-x-auto -mx-5 -my-2 custom-scrollbar">
          <table className="stack-on-mobile w-max min-w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-100">
              <tr>
                {['Booking ID', 'Guest Details', 'Hotel', 'Room Assigned', 'Stay Dates', 'Channel', 'Status', 'Payment'].map((label) => (
                  <th key={label} className="py-3 px-4 whitespace-nowrap">{label}</th>
                ))}
                <th className="py-3 px-4 whitespace-nowrap text-right">Total (₹)</th>
                <th className="py-3 px-4 whitespace-nowrap text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={10} data-label="" className="py-16 text-center text-sm text-slate-500">
                    No bookings match these filters.
                  </td>
                </tr>
              )}
              {filtered.map((b) => (
                <tr
                  key={b.id}
                  className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                  onClick={() => onSelectBooking && onSelectBooking(b)}
                >
                  <td data-label="Booking" className="py-3.5 px-4 font-bold text-slate-900 group-hover:text-lime-700 whitespace-nowrap">
                    {publicBookingId(b)}
                  </td>
                  <td data-label="Guest" className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5 sm:justify-start justify-end">
                      <span>{b.guest}</span>
                      {b.vip && <Badge variant="VIP GUEST" size="xs">VIP</Badge>}
                    </div>
                    <div className="text-[11px] text-slate-400">{b.phone || '—'}</div>
                  </td>
                  <td data-label="Hotel" className="py-3.5 px-4 whitespace-nowrap">
                    <span className="font-semibold text-slate-800">{b.hotelName || '—'}</span>
                  </td>
                  <td data-label="Room" className="py-3.5 px-4 whitespace-nowrap">
                    <span className="font-bold text-slate-800">{assignedRoom(b)}</span>
                    {(Number(b.quantity) > 1 || b.otaRef) && (
                      <div className="text-[10px] text-slate-400">
                        {Number(b.quantity) > 1 ? `${b.quantity} rooms` : ''}
                        {b.otaRef ? `${Number(b.quantity) > 1 ? ' · ' : ''}${b.otaRef}` : ''}
                      </div>
                    )}
                  </td>
                  <td data-label="Stay" className="py-3.5 px-4 whitespace-nowrap font-semibold text-slate-800">
                    {formatStayDate(b.checkIn)} {b.checkInTime || '14:00'} → {formatStayDate(b.checkOut)} {b.checkOutTime || '11:00'} · {b.nights}N
                  </td>
                  <td data-label="Channel" className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-700">{b.source}</div>
                    {b.assignedStaff && (
                      <div className="text-[10px] text-lime-800 font-bold truncate max-w-[120px]" title={`Sales: ${b.assignedStaff}`}>
                        👤 {b.assignedStaff}
                      </div>
                    )}
                  </td>
                  <td data-label="Status" className="py-3.5 px-4 whitespace-nowrap">
                    <Badge variant={b.status}>{b.status}</Badge>
                  </td>
                  <td data-label="Payment" className="py-3.5 px-4 whitespace-nowrap">
                    <Badge variant={b.paymentStatus}>{b.paymentStatus}</Badge>
                  </td>
                  <td data-label="Total" className="py-3.5 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
                    ₹{Number(b.amount || 0).toLocaleString('en-IN')}
                  </td>
                  <td data-label="" className="py-3.5 px-4 text-center whitespace-nowrap" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-center gap-1">
                      <ContactActions
                        name={b.guest}
                        phone={b.phone}
                        email={b.email}
                        hotelName={b.hotelName}
                        checkIn={b.checkIn}
                        checkOut={b.checkOut}
                        bookingId={publicBookingId(b)}
                        roomType={b.roomType}
                        size="xs"
                        actions={['whatsapp', 'email']}
                        stopPropagation
                        onWhatsApp={() => sendWhatsApp(b)}
                        onEmail={() => sendEmail(b)}
                      />
                      <button
                        onClick={() => onSelectBooking && onSelectBooking(b)}
                        className="p-1.5 hover:bg-slate-200/60 rounded-lg text-slate-600 transition-colors"
                        title="View Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setBookingToDelete(b)}
                        className="p-1.5 hover:bg-rose-100 rounded-lg text-rose-600 transition-colors cursor-pointer"
                        title="Cancel & Delete Booking"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Booking Cancellation Confirmation Dialog */}
      <ConfirmationModal
        isOpen={Boolean(bookingToDelete)}
        onClose={() => setBookingToDelete(null)}
        onConfirm={() => {
          if (bookingToDelete && onCancelBooking) {
            onCancelBooking(bookingToDelete.id);
          }
          setBookingToDelete(null);
        }}
        title="Cancel & Delete Reservation?"
        message={`Are you sure you want to cancel booking ${bookingToDelete?.id || ''} for guest "${bookingToDelete?.guest || ''}"? This action will cancel the reservation and release Room ${bookingToDelete?.roomNumber || ''} back to available inventory.`}
        confirmText="Yes, Cancel Booking"
        cancelText="Keep Booking"
        variant="danger"
        type="delete"
      />
    </div>
  );
}
