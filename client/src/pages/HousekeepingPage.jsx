import React, { useState, useMemo } from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Select } from '../components/common/Select';
import {
  Sparkles,
  UserCheck,
  CheckCircle2,
  Clock,
  Loader2,
  Building2,
  User,
  Phone,
  Mail,
  Calendar as CalIcon,
  UserX,
  Filter
} from 'lucide-react';

function cleanlinessLabel(value) {
  const key = String(value || '').trim().toLowerCase();
  if (key === 'dirty' || key === 'requires inspection') return 'Dirty';
  if (key === 'cleaning') return 'Cleaning';
  return 'Cleaned';
}

export function HousekeepingPage({
  housekeeping = {},
  rooms = [],
  bookings = [],
  hotels = [],
  selectedHotelName = 'ALL',
  onSelectHotelName,
  onUpdateCleanliness,
  onSelectBooking,
  onSelectRoom
}) {
  const [updatingRoom, setUpdatingRoom] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [occupancyFilter, setOccupancyFilter] = useState('ALL');
  const [localHotelFilter, setLocalHotelFilter] = useState(selectedHotelName || 'ALL');

  // Sync if prop changes
  const activeHotel = onSelectHotelName ? selectedHotelName : localHotelFilter;
  const handleHotelChange = (hotel) => {
    setLocalHotelFilter(hotel);
    if (onSelectHotelName) onSelectHotelName(hotel);
  };

  // Staff list from API
  const staff = housekeeping.staff || [];

  // Rooms source
  const rawRoomList = housekeeping.rooms?.length > 0 ? housekeeping.rooms : rooms;

  // Today's date in YYYY-MM-DD
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Helper to match active guest for any room
  const findActiveGuest = (room) => {
    // 1. Direct from server enriched room
    if (room.currentGuest && room.currentGuest.name) {
      return room.currentGuest;
    }

    if (!bookings || bookings.length === 0) return null;

    // 2. Find by roomNumber & date overlap
    let match = bookings.find((b) => {
      if (b.status === 'CANCELLED' || b.status === 'NO SHOW') return false;
      const checkIn = (b.checkIn || '').slice(0, 10);
      const checkOut = (b.checkOut || '').slice(0, 10);
      const isDuringStay = checkIn <= todayStr && todayStr <= (checkOut || todayStr);
      const isRoomNum = b.roomNumber && b.roomNumber !== 'Unassigned' && b.roomNumber === room.number;
      return isDuringStay && isRoomNum && (b.status === 'CHECKED IN' || b.status === 'EXPECTED');
    });

    // 3. Fallback: match by roomNumber and CHECKED IN status
    if (!match) {
      match = bookings.find(
        (b) =>
          b.status === 'CHECKED IN' &&
          b.roomNumber &&
          b.roomNumber !== 'Unassigned' &&
          b.roomNumber === room.number
      );
    }

    // 4. Fallback: match by hotel + room type for active stay today
    if (!match && room.hotelName && room.type) {
      match = bookings.find((b) => {
        if (b.status === 'CANCELLED' || b.status === 'NO SHOW') return false;
        const checkIn = (b.checkIn || '').slice(0, 10);
        const checkOut = (b.checkOut || '').slice(0, 10);
        const isDuringStay = checkIn <= todayStr && todayStr <= (checkOut || todayStr);
        const isHotelMatch = (b.hotelName || '').toLowerCase() === (room.hotelName || '').toLowerCase();
        const isTypeMatch = (b.roomType || '').toLowerCase() === (room.type || '').toLowerCase();
        return isDuringStay && isHotelMatch && isTypeMatch && (b.status === 'CHECKED IN' || b.status === 'EXPECTED');
      });
    }

    if (!match) return null;

    return {
      bookingId: match.id,
      name: match.guest || 'Resident Guest',
      phone: match.phone || '',
      email: match.email || '',
      status: match.status,
      checkIn: match.checkIn,
      checkOut: match.checkOut,
      source: match.source,
      vip: match.vip,
      bookingObj: match
    };
  };

  // Rooms enriched with guest details
  const enrichedRooms = useMemo(() => {
    return rawRoomList.map((room) => ({
      ...room,
      guestInfo: findActiveGuest(room)
    }));
  }, [rawRoomList, bookings, todayStr]);

  // Filtered rooms
  const filteredRooms = useMemo(() => {
    return enrichedRooms.filter((room) => {
      // Hotel filter
      if (activeHotel && String(activeHotel) !== 'ALL') {
        if ((room.hotelName || '').toLowerCase() !== String(activeHotel).toLowerCase()) {
          return false;
        }
      }
      // Cleanliness status filter
      if (statusFilter !== 'ALL') {
        const clean = cleanlinessLabel(room.cleanliness).toUpperCase();
        if (statusFilter === 'DIRTY' && clean !== 'DIRTY') return false;
        if (statusFilter === 'CLEANING' && clean !== 'CLEANING') return false;
        if (statusFilter === 'CLEAN' && clean !== 'CLEANED') return false;
      }
      // Occupancy filter
      if (occupancyFilter === 'OCCUPIED' && !room.guestInfo) return false;
      if (occupancyFilter === 'VACANT' && room.guestInfo) return false;

      return true;
    });
  }, [enrichedRooms, activeHotel, statusFilter, occupancyFilter]);

  const handleUpdateCleanliness = async (roomNumber, cleanliness) => {
    setUpdatingRoom(roomNumber);
    try {
      await onUpdateCleanliness?.(roomNumber, cleanliness);
    } finally {
      setUpdatingRoom(null);
    }
  };

  const cleanCount = enrichedRooms.filter((r) => cleanlinessLabel(r.cleanliness) === 'Cleaned').length;
  const dirtyCount = enrichedRooms.filter((r) => cleanlinessLabel(r.cleanliness) === 'Dirty').length;
  const cleaningCount = enrichedRooms.filter((r) => cleanlinessLabel(r.cleanliness) === 'Cleaning').length;
  const occupiedCount = enrichedRooms.filter((r) => !!r.guestInfo).length;

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Housekeeping Management Desk
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Guest Roster
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time room cleanliness statuses, guest in-room resident profiles, and attendant task dispatch
          </p>
        </div>
      </div>

      {/* 2. Top Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 bg-rose-50 border border-rose-200/70 rounded-2xl">
          <div className="text-[10px] uppercase font-bold text-rose-600">Dirty / Needs Cleaning</div>
          <div className="text-2xl font-black text-rose-800 mt-1">{dirtyCount}</div>
        </div>
        <div className="p-4 bg-sky-50 border border-sky-200/70 rounded-2xl">
          <div className="text-[10px] uppercase font-bold text-sky-600">Cleaning In Progress</div>
          <div className="text-2xl font-black text-sky-800 mt-1">{cleaningCount}</div>
        </div>
        <div className="p-4 bg-emerald-50 border border-emerald-200/70 rounded-2xl">
          <div className="text-[10px] uppercase font-bold text-emerald-600">Cleaned</div>
          <div className="text-2xl font-black text-emerald-800 mt-1">{cleanCount}</div>
        </div>
        <div className="p-4 bg-lime-50 border border-lime-200/70 rounded-2xl">
          <div className="text-[10px] uppercase font-bold text-lime-800">Occupied with Guests</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{occupiedCount} rooms</div>
        </div>
      </div>

      {/* 3. Controls & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-subtle flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        {/* Hotel Filter */}
        {hotels.length > 1 ? (
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 shrink-0">
              <Building2 className="w-4 h-4 text-lime-600" />
              <span>Property:</span>
            </div>
            <div className="flex-1 md:w-64">
              <Select
                size="sm"
                value={activeHotel || 'ALL'}
                onChange={(val) => handleHotelChange(val)}
                options={[
                  { value: "ALL", label: `All Properties (${enrichedRooms.length} Rooms)` },
                  ...hotels.map((h) => ({
                    value: h.name,
                    label: h.name,
                    subtext: h.city ? h.city : undefined
                  }))
                ]}
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Property: <span className="text-slate-900 font-extrabold">{hotels[0]?.name || activeHotel || 'My Hotel'}</span></span>
          </div>
        )}

        {/* Status & Occupancy Filters */}
        <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
          {/* Cleanliness Pill Tabs */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold">
            {[
              { id: 'ALL', label: 'All Cleanliness' },
              { id: 'DIRTY', label: 'Dirty' },
              { id: 'CLEANING', label: 'Cleaning' },
              { id: 'CLEAN', label: 'Cleaned' }
            ].map((st) => (
              <button
                key={st.id}
                onClick={() => setStatusFilter(st.id)}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  statusFilter === st.id
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* Occupancy Pill Tabs */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold">
            {['ALL', 'OCCUPIED', 'VACANT'].map((occ) => (
              <button
                key={occ}
                onClick={() => setOccupancyFilter(occ)}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  occupancyFilter === occ
                    ? 'bg-lime-400 text-slate-950 font-black shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {occ === 'ALL' ? 'All' : occ}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Staff Roster (if present) */}
      {staff.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {staff.map((s, idx) => (
            <div
              key={idx}
              className="p-3.5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between"
            >
              <div>
                <div className="font-extrabold text-slate-900 text-xs">{s.name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {s.completed}/{s.assignedRooms} Rooms Cleaned
                </div>
              </div>
              <Badge variant={s.status === 'Active' ? 'CLEANING' : 'CLEAN'} size="xs">
                {s.status}
              </Badge>
            </div>
          ))}
        </div>
      )}

      {/* 5. Main Room Cleaning & Resident Guest Cards Grid */}
      <Card
        title={
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-lime-600" />
            <span className="font-extrabold text-slate-900 text-sm">
              Room Cleaning Status & Resident Guest Profiles
            </span>
            <span className="text-xs text-slate-400 font-medium">
              ({filteredRooms.length} rooms)
            </span>
          </div>
        }
      >
        {filteredRooms.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Sparkles className="w-10 h-10 mx-auto mb-3 text-slate-300" />
            <p className="font-bold text-sm text-slate-600">No rooms match this filter</p>
            <p className="text-xs text-slate-400 mt-1">Try switching property or resetting filters</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRooms.map((room) => {
              const guest = room.guestInfo;

              return (
                <div
                  key={room.number || room._id}
                  className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between space-y-3"
                >
                  {/* Top Bar: Room Number & Cleanliness */}
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4
                            onClick={() => onSelectRoom && onSelectRoom(room)}
                            className="text-base font-black text-slate-900 hover:text-lime-700 cursor-pointer transition-colors"
                          >
                            Room {room.number}
                          </h4>
                          {room.floor && (
                            <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                              {room.floor}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">
                          {room.type}
                        </p>
                        {room.hotelName && (
                          <p className="text-[10px] text-lime-700 font-bold truncate">
                            {room.hotelName}
                          </p>
                        )}
                      </div>
                      <Badge variant={cleanlinessLabel(room.cleanliness)} size="sm">
                        {cleanlinessLabel(room.cleanliness)}
                      </Badge>
                    </div>

                    {/* Guest Resident Information Box */}
                    <div className="mt-3">
                      {guest ? (
                        <div className="p-3 bg-gradient-to-br from-lime-50/70 to-emerald-50/50 border border-lime-200/70 rounded-xl space-y-2 text-xs">
                          {/* Resident Header */}
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase text-lime-800 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-lime-500 animate-pulse"></span>
                              {guest.status === 'CHECKED IN' ? 'In-House Guest' : 'Arriving Today'}
                            </span>
                            {guest.bookingId && (
                              <button
                                onClick={() =>
                                  onSelectBooking &&
                                  guest.bookingObj &&
                                  onSelectBooking(guest.bookingObj)
                                }
                                className="text-[9px] font-bold text-lime-700 hover:underline cursor-pointer"
                              >
                                #{guest.bookingId}
                              </button>
                            )}
                          </div>

                          {/* Guest Name */}
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-lg bg-lime-200/80 text-lime-900 flex items-center justify-center font-black text-xs shrink-0">
                              <User className="w-3.5 h-3.5" />
                            </div>
                            <div className="font-extrabold text-slate-900 truncate">
                              {guest.name}
                            </div>
                          </div>

                          {/* Guest Phone & Email */}
                          <div className="space-y-1 pt-1 border-t border-lime-200/50 text-[11px]">
                            {guest.phone ? (
                              <div className="flex items-center gap-1.5 text-slate-700">
                                <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                <a
                                  href={`tel:${guest.phone}`}
                                  className="font-semibold text-lime-800 hover:underline"
                                >
                                  {guest.phone}
                                </a>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 text-slate-400 text-[10px]">
                                <Phone className="w-3 h-3 text-slate-300 shrink-0" />
                                <span>Phone not provided</span>
                              </div>
                            )}

                            {guest.email ? (
                              <div className="flex items-center gap-1.5 text-slate-700">
                                <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                <a
                                  href={`mailto:${guest.email}`}
                                  className="font-semibold text-slate-700 hover:underline truncate"
                                >
                                  {guest.email}
                                </a>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 text-slate-400 text-[10px]">
                                <Mail className="w-3 h-3 text-slate-300 shrink-0" />
                                <span>Email not provided</span>
                              </div>
                            )}
                          </div>

                          {/* Stay Dates */}
                          {(guest.checkIn || guest.checkOut) && (
                            <div className="pt-1 border-t border-lime-200/40 text-[10px] text-slate-600 flex items-center gap-1">
                              <CalIcon className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="font-medium">
                                Stay: <strong>{guest.checkIn?.slice(0, 10)}</strong> →{' '}
                                <strong>{guest.checkOut?.slice(0, 10)}</strong>
                              </span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="p-3 bg-slate-50 border border-slate-200/60 rounded-xl flex items-center gap-2.5 text-xs text-slate-500">
                          <UserX className="w-4 h-4 text-slate-400 shrink-0" />
                          <div>
                            <div className="font-bold text-slate-700 text-[11px]">
                              Vacant Room
                            </div>
                            <div className="text-[10px] text-slate-400">
                              No resident guest registered today
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Attendant assignment */}
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 px-0.5">
                      <span className="text-slate-400 font-medium">Attendant:</span>
                      <span className="font-bold text-slate-800">
                        {room.assignedAttendant || 'Sunita M.'}
                      </span>
                    </div>
                  </div>

                  {/* Cleanliness Action Toggles */}
                  <div className="pt-2 border-t border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                      Update Cleanliness:
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {['Dirty', 'Cleaning', 'Cleaned'].map((status) => {
                        const isCurrent = cleanlinessLabel(room.cleanliness) === status;

                        return (
                          <button
                            key={status}
                            disabled={updatingRoom === room.number}
                            onClick={() => handleUpdateCleanliness(room.number, status)}
                            className={`min-h-11 rounded-xl px-1 py-2.5 text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              status === 'Dirty'
                                ? isCurrent
                                  ? 'bg-rose-500 text-white shadow-2xs'
                                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/60'
                                : status === 'Cleaning'
                                ? isCurrent
                                  ? 'bg-sky-500 text-white shadow-2xs'
                                  : 'bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200/60'
                                : isCurrent
                                ? 'bg-emerald-500 text-white shadow-2xs'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/60'
                            }`}
                          >
                            {updatingRoom === room.number ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <span>{status}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
