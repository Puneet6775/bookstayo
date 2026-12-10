import { RoomPriceEditor } from '../common/RoomPriceEditor';
import React, { useState, useEffect } from 'react';
import { X, User, Sparkles, Wrench, Clock, ShieldCheck, CheckCircle2, ChevronRight, Phone, Mail, FileText } from 'lucide-react';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ContactActions } from '../common/ContactActions';
import { publicBookingId } from '../../utils/bookingDocument';

function cleanlinessLabel(value) {
  const key = String(value || '').trim().toLowerCase();
  if (key === 'dirty' || key === 'requires inspection') return 'Dirty';
  if (key === 'cleaning') return 'Cleaning';
  return 'Cleaned';
}

export function RoomDrawer({
  isOpen,
  onClose,
  room,
  stayDates,
  onMarkClean,
  onAssignRoom,
  onCreateTicket,
  onCheckInGuest,
  onViewBooking,
  canEditRates=false,
  onSaveRates
}) {
  const [cleanStatus, setCleanStatus] = useState(room?.cleanliness || 'Clean');
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useEffect(() => {
    setCleanStatus(room?.cleanliness || 'Clean');
  }, [room?.number, room?.cleanliness]);

  useEffect(() => {
    setActiveImageIdx(0);
  }, [room?.number, room?.images]);

  if (!isOpen || !room) return null;

  const shownClean = cleanlinessLabel(cleanStatus);
  const nextClean = shownClean === 'Dirty' ? 'Cleaning' : shownClean === 'Cleaning' ? 'Cleaned' : 'Dirty';
  const handleCleanToggle = () => {
    setCleanStatus(nextClean);
    if (onMarkClean) onMarkClean(room.number, nextClean);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop tint with blur */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 flex w-full max-w-full sm:pl-10">
        <div className="flex w-full max-w-none flex-col border-l border-slate-100 bg-white shadow-drawer sm:w-screen sm:max-w-md">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 p-4 pt-[max(1rem,env(safe-area-inset-top))] sm:p-6 sm:pb-4">
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900">{room.number}</h2>
              <span className="text-xs px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 font-medium">
                {room.type}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] custom-scrollbar overscroll-contain sm:p-6">
            {canEditRates&&<RoomPriceEditor room={room} onSave={onSaveRates} expanded/>}
            {/* Status Pill & Stay Dates */}
            <div className="flex items-center justify-between gap-2">
              <Badge variant={room.status} size="md">
                {room.status}
              </Badge>
              {stayDates?.checkIn && (
                <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg">
                  {stayDates.checkIn} → {stayDates.checkOut} ({stayDates.nights || 1}N)
                </span>
              )}
            </div>

            {Array.isArray(room.images) && room.images.length > 0 && (
              <div className="space-y-2.5">
                <div className="h-48 w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative group">
                  <img
                    src={room.images[activeImageIdx] || room.images[0]}
                    alt={room.type}
                    className="w-full h-full object-cover transition-all duration-300"
                  />
                  {room.images.length > 1 && (
                    <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-slate-900/60 backdrop-blur-xs text-white text-[10px] font-semibold shadow-sm pointer-events-none">
                      {activeImageIdx + 1} / {room.images.length}
                    </div>
                  )}
                </div>

                {room.images.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden py-0.5">
                    {room.images.map((src, idx) => {
                      const isSelected = activeImageIdx === idx;
                      return (
                        <button
                          key={`${src}-${idx}`}
                          type="button"
                          onClick={() => setActiveImageIdx(idx)}
                          title={`Room photo ${idx + 1}`}
                          className={`h-12 w-16 shrink-0 rounded-xl overflow-hidden border transition-all cursor-pointer ${
                            isSelected
                              ? 'ring-2 ring-lime-500 border-lime-500 scale-[1.03] shadow-sm opacity-100'
                              : 'border-slate-200 hover:border-slate-300 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={src}
                            alt=""
                            className="w-full h-full object-cover pointer-events-none"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {room.available != null && (
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
                  <div className="text-[10px] text-emerald-700 font-semibold">Available</div>
                  <div className="text-lg font-black text-emerald-800">{room.available}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100">
                  <div className="text-[10px] text-amber-700 font-semibold">Booked</div>
                  <div className="text-lg font-black text-amber-800">{room.booked || 0}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] text-slate-500 font-semibold">Units</div>
                  <div className="text-lg font-black text-slate-800">{room.quantity || 0}</div>
                </div>
              </div>
            )}

            {/* ROOM SPECIFICATIONS */}
            <div className="space-y-2">
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Room Specifications
              </h4>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-700 font-semibold">
                  <span>{room.hotelName || room.floor || 'Property'}{room.address ? ` • ${room.address}` : ''}</span>
                  <span className="text-slate-500 font-normal">{room.size || `₹${Number(room.basePrice || 0).toLocaleString('en-IN')}`}</span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Amenities: {Array.isArray(room.amenities) ? room.amenities.join(', ') : (room.amenities || 'AC, WiFi, Minibar, Safe, Balcony')}
                </p>
              </div>
            </div>

            {/* TARIFF & TAX BREAKDOWN */}
            <div className="space-y-2">
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Tariff & Tax Calculation
              </h4>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2 text-xs">
                <div className="flex justify-between items-center text-slate-600">
                  <span className="text-slate-500">Nightly Base Tariff:</span>
                  <span className="font-extrabold text-slate-900">₹{Number(room.basePrice || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span className="text-slate-500">
                    GST @ {room.taxRate ?? (Number(room.basePrice || 0) > 7500 ? 18 : 12)}%
                    <span className="text-[10px] text-slate-400 block">
                      (CGST: ₹{Number(room.cgst || Math.round((room.taxAmount || 0) / 2)).toLocaleString('en-IN')} + SGST: ₹{Number(room.sgst || Math.round((room.taxAmount || 0) / 2)).toLocaleString('en-IN')})
                    </span>
                  </span>
                  <span className="font-bold text-emerald-700">
                    +₹{Number(room.taxAmount || Math.round(Number(room.basePrice || 0) * ((room.taxRate || 12) / 100))).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200/80 font-bold">
                  <span className="text-slate-800">Total Nightly Rate (incl. tax):</span>
                  <span className="text-sm font-black text-lime-700">
                    ₹{Number(room.totalPrice || (Number(room.basePrice || 0) + Number(room.taxAmount || 0))).toLocaleString('en-IN')}
                  </span>
                </div>

                {/* Rate Plans if present */}
                {room.ratePlans && room.ratePlans.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/60 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Available Rate Plans:</span>
                    {room.ratePlans.map((plan, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-white border border-lime-200/80 space-y-1">
                        <div className="flex justify-between items-center font-bold text-slate-900">
                          <span>{plan.name}</span>
                          <span className="text-lime-700">₹{Number(plan.totalPrice || plan.basePrice).toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-500">
                          <span>Extra: +₹{plan.extraPrice}</span>
                          <span>Tax: ₹{plan.taxAmount} ({plan.taxRate}%)</span>
                        </div>
                        {plan.badge && (
                          <span className="inline-block px-1.5 py-0.5 bg-lime-100 text-lime-800 text-[9px] font-bold rounded">
                            {plan.badge}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* CURRENT OCCUPANT */}
            {room.currentOccupant ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Current Occupant
                  </h4>
                  {room.currentOccupant.resId && (
                    <button
                      onClick={() => onViewBooking && onViewBooking(room.currentOccupant.resId)}
                      className="text-xs font-semibold text-lime-600 hover:text-lime-700"
                    >
                      View Booking
                    </button>
                  )}
                </div>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-sm text-slate-900">{room.currentOccupant.name}</div>
                    <div className="text-xs text-slate-500 font-medium">{publicBookingId(room.currentOccupant)}</div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Check-in: {room.currentOccupant.checkIn}</span>
                    <span>Check-out: {room.currentOccupant.checkOut}</span>
                  </div>
                  {(room.currentOccupant.phone || room.currentOccupant.email) && (
                    <div className="pt-2 border-t border-slate-200/60 space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-400" /> {room.currentOccupant.phone || room.currentOccupant.email}</span>
                        {room.currentOccupant.vip && <Badge variant="VIP GUEST">VIP Guest</Badge>}
                      </div>
                      <ContactActions
                        name={room.currentOccupant.name}
                        phone={room.currentOccupant.phone}
                        email={room.currentOccupant.email}
                        checkIn={room.currentOccupant.checkIn}
                        checkOut={room.currentOccupant.checkOut}
                        bookingId={publicBookingId(room.currentOccupant)}
                        hotelName={room.hotelName}
                        roomType={room.type}
                        showLabels
                        actions={['whatsapp', 'email', 'call']}
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Current Occupant
                </h4>
                <div className="p-4 bg-slate-50/60 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  No guest currently occupying this room.
                </div>
              </div>
            )}

            {/* NEXT UPCOMING STAY */}
            {room.nextStay && (
              <div className="space-y-2">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Next Upcoming Stay
                </h4>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-sm text-slate-900">{room.nextStay.guest}</div>
                    <div className="text-xs text-slate-500 font-medium">{publicBookingId(room.nextStay)}</div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Check-in: {room.nextStay.checkIn}</span>
                    <span>Check-out: {room.nextStay.checkOut}</span>
                  </div>
                </div>
              </div>
            )}

            {Array.isArray(room.reservations) && room.reservations.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Mapped Reservations
                </h4>
                <div className="space-y-2">
                  {room.reservations.slice(0, 6).map((reservation) => (
                    <button
                      key={reservation.id}
                      type="button"
                      onClick={() => onViewBooking && onViewBooking(reservation.id)}
                      className="w-full p-3 bg-white rounded-xl border border-slate-100 text-left hover:border-lime-200 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 truncate">{reservation.guest}</span>
                        <span className="text-[10px] font-bold text-slate-400">{publicBookingId(reservation)}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">
                        {reservation.checkIn} → {reservation.checkOut} · {reservation.status}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* HOUSEKEEPING & MAINTENANCE */}
            <div className="space-y-2">
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Housekeeping & Maintenance
              </h4>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Cleanliness:</span>
                  <div className="flex items-center gap-2">
                    <Badge variant={shownClean}>{shownClean}</Badge>
                    <span className="text-[11px] text-slate-400">Last cleaned: Today 8:00 AM</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Assigned Attendant:</span>
                  <span className="font-semibold text-slate-800">{room.assignedAttendant || 'Neha D.'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Maintenance:</span>
                  <span className={room.status === 'Maintenance' ? 'font-semibold text-rose-600' : 'font-semibold text-emerald-600'}>
                    {room.status === 'Maintenance' ? 'AC Issue In Progress' : 'No issues reported'}
                  </span>
                </div>
              </div>
            </div>

            {/* ROOM UTILIZATION HISTORY */}
            <div className="space-y-2">
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Room Utilization History
              </h4>
              <div className="divide-y divide-slate-100 bg-slate-50 rounded-2xl border border-slate-100 overflow-hidden">
                {(room.history || [
                  { guest: "Amit Kapoor", dates: "Aug 28 - Sep 1", amount: 18200 },
                  { guest: "Sonia Rao", dates: "Aug 22 - Aug 25", amount: 14500 },
                  { guest: "Vikram Desai", dates: "Aug 15 - Aug 18", amount: 12800 }
                ]).map((hist, i) => (
                  <div key={i} className="p-3.5 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-xs text-slate-800">{hist.guest}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{hist.dates}</div>
                    </div>
                    <div className="font-bold text-xs text-slate-900">
                      ₹{hist.amount.toLocaleString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sticky Actions Footer matching room-drawer-open.png */}
          <div className="p-4 bg-white border-t border-slate-100 space-y-2">
            <Button
              variant="primary"
              className="w-full py-3"
              onClick={() => {
                if (room.currentOccupant) {
                  onCheckInGuest && onCheckInGuest(room);
                } else {
                  onAssignRoom && onAssignRoom(room);
                }
              }}
            >
              {room.currentOccupant ? 'Manage Check-in / Checkout' : 'Assign Room'}
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCleanToggle}
              >
                Mark {nextClean}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onCreateTicket && onCreateTicket(room)}
              >
                Create Ticket
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
