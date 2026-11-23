import React, { useEffect, useMemo, useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Select } from '../common/Select';

function nightsBetween(checkIn, checkOut) {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const diff = Math.round((end - start) / 86400000);
  return Math.max(1, diff || 1);
}

export function OtaBookingModal({
  isOpen,
  onClose,
  onSubmit,
  rooms = [],
  hotels = [],
  currentUser = null,
  isSuperadmin = false
}) {
  const userHotelId = (!isSuperadmin && currentUser?.hotelId) ? Number(currentUser.hotelId) : null;
  const hotelOptions = useMemo(() => {
    const list = userHotelId
      ? hotels.filter((hotel) => Number(hotel.hotelId) === userHotelId)
      : hotels;
    return list.map((hotel) => ({ value: String(hotel.hotelId), label: hotel.name }));
  }, [hotels, userHotelId]);

  const today = new Date().toISOString().split('T')[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const [form, setForm] = useState({
    source: 'MakeMyTrip',
    otaRef: '',
    guest: '',
    phone: '',
    hotelId: '',
    roomNumber: '',
    checkIn: today,
    checkOut: tomorrow,
    rooms: 1,
    amount: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const firstHotel = hotelOptions[0]?.value || '';
    setForm({
      source: 'MakeMyTrip',
      otaRef: '',
      guest: '',
      phone: '',
      hotelId: userHotelId ? String(userHotelId) : firstHotel,
      roomNumber: '',
      checkIn: today,
      checkOut: tomorrow,
      rooms: 1,
      amount: ''
    });
    setError('');
  }, [isOpen, hotelOptions, userHotelId, today, tomorrow]);

  const hotelRooms = rooms.filter((room) => String(room.hotelId) === String(form.hotelId));
  const selected = hotelRooms.find((room) => room.number === form.roomNumber) || hotelRooms[0] || null;
  const nights = nightsBetween(form.checkIn, form.checkOut);
  const suggested = selected ? Math.round(Number(selected.basePrice || 0) * nights * Number(form.rooms || 1)) : 0;

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!selected) {
      setError('Select a room type');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        source: form.source,
        otaRef: form.otaRef.trim(),
        guest: form.guest.trim(),
        phone: form.phone.trim(),
        hotelId: Number(form.hotelId),
        roomNumber: selected.number,
        roomType: selected.type,
        optionValueId: selected.optionValueId,
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        rooms: Number(form.rooms),
        amount: form.amount === '' ? suggested : Number(form.amount)
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not add the booking');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add MMT / Goibibo Booking"
      subtitle="This reservation reduces BookStayo inventory for the same room type and dates."
      maxWidth="max-w-lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="ota-booking-form" disabled={submitting}>
            {submitting ? 'Saving...' : 'Add booking'}
          </Button>
        </div>
      }
    >
      <form id="ota-booking-form" onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Source</span>
            <Select
              value={form.source}
              onChange={(value) => set('source', value)}
              options={[
                { value: 'MakeMyTrip', label: 'MakeMyTrip' },
                { value: 'Goibibo', label: 'Goibibo' }
              ]}
            />
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">OTA booking id</span>
            <input
              value={form.otaRef}
              onChange={(e) => set('otaRef', e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
            />
          </label>
        </div>

        <label className="block">
          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Guest name</span>
          <input
            required
            value={form.guest}
            onChange={(e) => set('guest', e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
          />
        </label>

        <label className="block">
          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Phone</span>
          <input
            value={form.phone}
            onChange={(e) => set('phone', e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
          />
        </label>

        {isSuperadmin && (
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Hotel</span>
            <Select
              value={form.hotelId}
              onChange={(value) => setForm((prev) => ({ ...prev, hotelId: value, roomNumber: '' }))}
              options={hotelOptions}
              searchable={hotelOptions.length > 5}
            />
          </label>
        )}

        <label className="block">
          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Room type</span>
          <Select
            value={selected?.number || ''}
            onChange={(value) => set('roomNumber', value)}
            options={hotelRooms.map((room) => ({
              value: room.number,
              label: `${room.type} · ${room.available ?? 0} open`
            }))}
          />
        </label>

        <div className="grid grid-cols-3 gap-3">
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Check-in</span>
            <input type="date" required value={form.checkIn} onChange={(e) => set('checkIn', e.target.value)} className="w-full px-2 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl" />
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Check-out</span>
            <input type="date" required value={form.checkOut} onChange={(e) => set('checkOut', e.target.value)} className="w-full px-2 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl" />
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Rooms</span>
            <input type="number" min="1" step="1" required value={form.rooms} onChange={(e) => set('rooms', e.target.value)} className="w-full px-2 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl" />
          </label>
        </div>

        <label className="block">
          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Amount (₹)</span>
          <input
            type="number"
            min="0"
            placeholder={suggested ? String(suggested) : 'Room rate × nights × rooms'}
            value={form.amount}
            onChange={(e) => set('amount', e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
          />
        </label>

        {selected && (
          <p className="text-[11px] text-slate-500">
            {selected.soldOut ? 'This room type is Sold Out.' : `${selected.available ?? 0} rooms open for these dates.`}
            {' '}Saving this booking takes {form.rooms || 1} off that count.
          </p>
        )}
        {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
      </form>
    </Modal>
  );
}
