import React, { useState, useMemo } from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Tabs } from '../components/common/Tabs';
import { Select } from '../components/common/Select';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalIcon,
  Filter,
  CheckCircle2,
  Building2,
  BedDouble,
  RotateCcw,
  Sparkles,
  Info
} from 'lucide-react';
import { formatCurrency } from '../utils/format';
import { publicBookingId } from '../utils/bookingDocument';

export function CalendarPage({
  rooms = [],
  bookings = [],
  hotels = [],
  selectedHotelName = 'ALL',
  onSelectHotelName,
  onSelectBooking,
  onSelectRoom,
  onOpenNewBooking
}) {
  const [viewMode, setViewMode] = useState('7 Days');
  const [offsetDays, setOffsetDays] = useState(0);

  // Determine number of days based on viewMode
  const numDays = useMemo(() => {
    if (viewMode === '3 Days') return 3;
    if (viewMode === '14 Days') return 14;
    return 7;
  }, [viewMode]);

  // Compute dates array based on offsetDays
  const dates = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const base = new Date(today);
    base.setDate(today.getDate() + offsetDays);

    return Array.from({ length: numDays }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const full = d.toISOString().slice(0, 10);
      const todayStr = today.toISOString().slice(0, 10);
      return {
        day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        date: d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        dayNum: d.getDate(),
        month: d.toLocaleDateString('en-IN', { month: 'short' }),
        full,
        isToday: full === todayStr
      };
    });
  }, [offsetDays, numDays]);

  // Filtered rooms by hotel
  const filteredRooms = useMemo(() => {
    if (!selectedHotelName || String(selectedHotelName) === 'ALL') {
      return rooms;
    }
    return rooms.filter(
      r => (r.hotelName || '').toLowerCase() === String(selectedHotelName).toLowerCase()
    );
  }, [rooms, selectedHotelName]);

  // Helper to check if a booking overlaps a given date (YYYY-MM-DD)
  const isBookingOnDate = (b, dateStr) => {
    if (b.status === 'CANCELLED' || b.status === 'NO SHOW') return false;
    const checkIn = (b.checkIn || '').slice(0, 10);
    const checkOut = (b.checkOut || '').slice(0, 10);
    if (!checkIn || !checkOut) return false;
    // Check-in inclusive, check-out exclusive (guest departs on check-out date morning)
    return checkIn <= dateStr && dateStr < checkOut;
  };

  // Helper to check if a booking matches a given room
  const doesBookingMatchRoom = (b, room) => {
    if (b.roomNumber && b.roomNumber !== 'Unassigned' && b.roomNumber === room.number) {
      return true;
    }
    if (
      b.hotelId != null &&
      room.hotelId != null &&
      Number(b.hotelId) === Number(room.hotelId) &&
      b.optionValueId != null &&
      room.optionValueId != null &&
      Number(b.optionValueId) === Number(room.optionValueId)
    ) {
      return true;
    }
    if (
      b.hotelName &&
      room.hotelName &&
      b.hotelName.toLowerCase() === room.hotelName.toLowerCase() &&
      b.roomType &&
      room.type &&
      b.roomType.toLowerCase() === room.type.toLowerCase()
    ) {
      return true;
    }
    return false;
  };

  // Total inventory stats across filtered rooms
  const totalUnitsCapacity = useMemo(() => {
    return filteredRooms.reduce((acc, r) => acc + (Number(r.quantity) || 1), 0);
  }, [filteredRooms]);

  // Header display string for the active timeline period
  const periodLabel = useMemo(() => {
    if (dates.length === 0) return '';
    const first = dates[0];
    const last = dates[dates.length - 1];
    return `${first.date} — ${last.date}, 2026`;
  }, [dates]);

  // Today's summary stats
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const todayStats = useMemo(() => {
    const todayBookings = bookings.filter(b => isBookingOnDate(b, todayStr));
    const bookedUnits = todayBookings.length;
    const availableUnits = Math.max(0, totalUnitsCapacity - bookedUnits);
    const occPercent = totalUnitsCapacity > 0 ? Math.round((bookedUnits / totalUnitsCapacity) * 100) : 0;
    return { bookedUnits, availableUnits, occPercent };
  }, [bookings, totalUnitsCapacity, todayStr]);

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Live Room Availability & Reservation Tape Chart
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Live API
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time daily inventory availability, occupied room nights, and instant 1-click booking dispatch
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Tabs
            tabs={['3 Days', '7 Days', '14 Days']}
            activeTab={viewMode}
            onChange={setViewMode}
            size="sm"
          />
          <Button
            variant="primary"
            icon={Plus}
            size="sm"
            onClick={() => onOpenNewBooking && onOpenNewBooking()}
          >
            New Reservation
          </Button>
        </div>
      </div>

      {/* 2. Controls & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-subtle flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        {/* Hotel Filter */}
        {hotels.length > 1 ? (
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 shrink-0">
              <Building2 className="w-4 h-4 text-lime-600" />
              <span>Property:</span>
            </div>
            <Select
              size="sm"
              className="flex-1 md:w-72"
              value={selectedHotelName || 'ALL'}
              onChange={(val) => onSelectHotelName && onSelectHotelName(val)}
              options={[
                { value: 'ALL', label: `All Properties (${rooms.length} Room Types)` },
                ...hotels.map((h) => ({
                  value: h.name,
                  label: h.name,
                  subtext: h.city ? `City: ${h.city}` : null
                }))
              ]}
              searchable={hotels.length > 4}
            />
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Property: <span className="text-slate-900 font-extrabold">{hotels[0]?.name || selectedHotelName || 'My Hotel'}</span></span>
          </div>
        )}

        {/* Date Navigation */}
        <div className="flex items-center justify-between md:justify-end gap-2 w-full md:w-auto">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setOffsetDays(prev => prev - (numDays === 3 ? 3 : 7))}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-white hover:text-slate-900 cursor-pointer"
              title="Previous period"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-bold text-slate-800">
              {periodLabel}
            </span>
            <button
              onClick={() => setOffsetDays(prev => prev + (numDays === 3 ? 3 : 7))}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-white hover:text-slate-900 cursor-pointer"
              title="Next period"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {offsetDays !== 0 && (
            <button
              onClick={() => setOffsetDays(0)}
              className="px-2.5 py-1.5 rounded-xl bg-lime-100 hover:bg-lime-200 text-lime-800 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Today
            </button>
          )}
        </div>
      </div>

      {/* 3. Availability KPIs Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs">
          <div className="text-[10px] uppercase font-bold text-slate-400">Total Rooms in View</div>
          <div className="mt-0.5 text-base font-black leading-tight text-slate-900 sm:text-xl">{filteredRooms.length} types · {totalUnitsCapacity} units</div>
        </div>
        <div className="p-3.5 bg-emerald-50/60 rounded-2xl border border-emerald-200/60 shadow-2xs">
          <div className="text-[10px] uppercase font-bold text-emerald-700">Available Today</div>
          <div className="mt-0.5 text-base font-black leading-tight text-emerald-800 sm:text-xl">{todayStats.availableUnits} free</div>
        </div>
        <div className="p-3.5 bg-blue-50/60 rounded-2xl border border-blue-200/60 shadow-2xs">
          <div className="text-[10px] uppercase font-bold text-blue-700">Occupied Today</div>
          <div className="mt-0.5 text-base font-black leading-tight text-blue-900 sm:text-xl">{todayStats.bookedUnits} in house</div>
        </div>
        <div className="p-3.5 bg-lime-50/60 rounded-2xl border border-lime-200/60 shadow-2xs">
          <div className="text-[10px] uppercase font-bold text-lime-800">Occupancy Rate</div>
          <div className="mt-0.5 text-base font-black leading-tight text-slate-900 sm:text-xl">{todayStats.occPercent}%</div>
        </div>
      </div>

      {/* 4. Main Timeline Tape Chart */}
      <Card
        title={
          <div className="flex items-center gap-2">
            <CalIcon className="w-4 h-4 text-lime-600" />
            <span className="font-extrabold text-slate-900 text-sm">Room Tape Chart & Daily Availability</span>
            <span className="text-xs text-slate-400 font-medium">({filteredRooms.length} room rows)</span>
          </div>
        }
        action={
          <div className="flex items-center gap-4 text-[11px] font-bold text-slate-600 flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-emerald-500" /> Available (Click to Book)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-blue-500" /> Checked In
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-amber-500" /> Expected / Reserved
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-rose-500" /> Sold Out / Maintenance
            </span>
          </div>
        }
      >
        <p className="mb-2 text-[11px] font-semibold text-slate-400 md:hidden">Swipe sideways to move through dates.</p>
        <div className="overflow-x-auto -mx-4 -my-2 custom-scrollbar sm:-mx-5">
          <table className="w-full text-xs border-collapse">
            <thead>
              {/* Top Row: Date Headers */}
              <tr className="bg-slate-50 border-y border-slate-200">
                <th className="sticky left-0 z-20 w-28 min-w-28 border-r border-slate-200 bg-slate-50 p-2 text-left font-bold text-slate-700 sm:w-52 sm:min-w-52 sm:p-3 sm:px-5">
                  <div className="text-xs font-black text-slate-800">Room</div>
                  <div className="hidden text-[10px] font-normal text-slate-400 sm:block">Click room for quick folio drawer</div>
                </th>
                {dates.map((d, i) => {
                  // Compute total available units across all filtered rooms for this date
                  const activeOnDate = bookings.filter(b => isBookingOnDate(b, d.full));
                  const bookedUnitsOnDay = activeOnDate.length;
                  const availUnitsOnDay = Math.max(0, totalUnitsCapacity - bookedUnitsOnDay);

                  return (
                    <th
                      key={i}
                      className={`min-w-[108px] border-r border-slate-200/80 p-1.5 text-center font-bold transition-colors sm:min-w-[130px] sm:p-2.5 ${
                        d.isToday ? 'bg-lime-50/90 text-lime-950 border-x-2 border-x-lime-400' : 'text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span className="text-xs font-extrabold uppercase">{d.day}</span>
                        {d.isToday && (
                          <span className="px-1.5 py-0.2 rounded bg-lime-400 text-slate-950 text-[9px] font-black uppercase">
                            Today
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-slate-900 mt-0.5">
                        {d.date}
                      </div>
                      {/* Column Availability Pill */}
                      <div className="mt-1.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black tracking-tight ${
                            availUnitsOnDay > 0
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {availUnitsOnDay > 0 ? `${availUnitsOnDay} Avail` : 'Sold Out'}
                        </span>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filteredRooms.length === 0 ? (
                <tr>
                  <td colSpan={dates.length + 1} className="p-8 text-center text-slate-400">
                    No rooms found for property: <strong className="text-slate-600">{selectedHotelName}</strong>
                  </td>
                </tr>
              ) : (
                filteredRooms.map((room) => {
                  const roomCapacity = Number(room.quantity) || 1;

                  return (
                    <tr key={room.number} className="hover:bg-slate-50/40 transition-colors">
                      {/* Left Room Info Column */}
                      <td
                        onClick={() => onSelectRoom && onSelectRoom(room)}
                        className="sticky left-0 z-10 w-28 min-w-28 cursor-pointer border-r border-slate-200 bg-white p-2 font-bold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 sm:w-52 sm:min-w-52 sm:p-3 sm:px-5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-black text-slate-900 truncate">
                              {room.number}
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium truncate mt-0.5">
                              {room.type}
                            </div>
                            {room.hotelName && (
                              <div className="text-[9px] text-lime-700 font-bold truncate">
                                {room.hotelName}
                              </div>
                            )}
                            <div className="text-[10px] text-slate-400 mt-1 font-semibold">
                              {formatCurrency(room.price)}/n • {roomCapacity} unit{roomCapacity > 1 ? 's' : ''}
                            </div>
                          </div>
                          <Badge variant={room.status} size="xs" className="hidden sm:inline-flex">{room.status}</Badge>
                        </div>
                      </td>

                      {/* Day Cells */}
                      {dates.map((d, i) => {
                        // Find all bookings for this room on date d.full
                        const roomBookingsOnDate = bookings.filter(
                          b => isBookingOnDate(b, d.full) && doesBookingMatchRoom(b, room)
                        );

                        const bookedCount = roomBookingsOnDate.length;
                        const availableCount = Math.max(0, roomCapacity - bookedCount);
                        const isSoldOut = availableCount === 0;
                        const firstBooking = roomBookingsOnDate[0];

                        return (
                          <td
                            key={i}
                            className={`p-1.5 text-center border-r border-slate-100 transition-colors relative ${
                              d.isToday ? 'bg-lime-50/20' : ''
                            }`}
                          >
                            {room.status === 'Maintenance' ? (
                              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-bold text-center">
                                Maintenance
                              </div>
                            ) : isSoldOut && firstBooking ? (
                              /* Fully Booked Cell */
                              <div
                                onClick={() => onSelectBooking && onSelectBooking(firstBooking)}
                                className={`p-2 rounded-xl text-left cursor-pointer transition-transform hover:scale-[1.02] shadow-2xs ${
                                  firstBooking.status === 'CHECKED IN'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-amber-500 text-white'
                                }`}
                                title={`Click to view booking #${publicBookingId(firstBooking)}`}
                              >
                                <div className="font-extrabold text-[11px] truncate leading-tight">
                                  {firstBooking.guest || 'Occupied'}
                                </div>
                                <div className="text-[9px] opacity-90 truncate mt-0.5 flex items-center justify-between">
                                  <span>{publicBookingId(firstBooking)}</span>
                                  <span className="font-bold uppercase text-[8px] bg-white/20 px-1 rounded">
                                    {firstBooking.source || 'Direct'}
                                  </span>
                                </div>
                                {bookedCount > 1 && (
                                  <div className="text-[8px] font-bold text-amber-200 mt-0.5">
                                    +{bookedCount - 1} other unit(s)
                                  </div>
                                )}
                              </div>
                            ) : availableCount > 0 ? (
                              /* Available Cell - Click to Book */
                              <button
                                onClick={() =>
                                  onOpenNewBooking &&
                                  onOpenNewBooking({ room, date: d.full })
                                }
                                className="w-full min-h-[46px] p-1.5 rounded-xl border border-dashed border-emerald-300/80 bg-emerald-50/30 hover:bg-emerald-50 hover:border-emerald-500 transition-all text-left group cursor-pointer"
                                title={`Available for ${d.date}. Click to book!`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-extrabold text-emerald-700 flex items-center gap-0.5">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                    {availableCount > 1 ? `${availableCount} Free` : 'Available'}
                                  </span>
                                  <span className="text-[9px] font-bold text-slate-400 group-hover:text-emerald-700">
                                    + Book
                                  </span>
                                </div>
                                <div className="text-[9px] text-slate-500 font-semibold mt-0.5">
                                  {formatCurrency(room.price)}
                                </div>
                                {bookedCount > 0 && (
                                  <div className="text-[8px] text-amber-700 font-bold mt-0.5">
                                    ({bookedCount} booked)
                                  </div>
                                )}
                              </button>
                            ) : (
                              /* Full / Blocked */
                              <div className="p-2 rounded-xl bg-slate-100 text-slate-500 text-[10px] font-bold">
                                Sold Out
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
