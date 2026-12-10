import { RoomPriceEditor } from '../components/common/RoomPriceEditor';
import { publicBookingId } from '../utils/bookingDocument';
import React, { useState, useEffect } from 'react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Select } from '../components/common/Select';
import {
  BedDouble,
  Search,
  Plus,
  Filter,
  User,
  Calendar,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Building2,
  ExternalLink,
  ChevronRight,
  Layers,
  LayoutGrid,
  Check,
  Clock,
  Sparkles,
  Info
} from 'lucide-react';

export function RoomsPage({
  rooms = [],
  hotels = [],
  selectedHotelName = 'ALL',
  onSelectHotelName,
  stayDates = { checkIn: '', checkOut: '', nights: 2 },
  onUpdateStayDates,
  onSelectRoom,
  onBookRoom,
  onUpdateRoomStatus,
  canManageInventory = false,
  onToggleSoldOut,
  onSaveInventory,
  canEditRates=false,
  onSaveRates,
  inventorySaving=false
}) {
  // Active hotel filter: defaults to selectedHotelName or 'ALL'
  const [hotelFilter, setHotelFilter] = useState(selectedHotelName || 'ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [viewGrouping, setViewGrouping] = useState('grid'); // 'grouped' or 'grid'

  // Stay dates local state
  const todayISO = new Date().toISOString().split('T')[0];
  const defaultCheckIn = stayDates?.checkIn || todayISO;
  const defaultCheckOut = stayDates?.checkOut || new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0];

  const [inDate, setInDate] = useState(defaultCheckIn);
  const [outDate, setOutDate] = useState(defaultCheckOut);

  // Sync when props change
  useEffect(() => {
    if (selectedHotelName) setHotelFilter(selectedHotelName);
  }, [selectedHotelName]);

  useEffect(() => {
    if (stayDates?.checkIn) setInDate(stayDates.checkIn);
    if (stayDates?.checkOut) setOutDate(stayDates.checkOut);
  }, [stayDates?.checkIn, stayDates?.checkOut]);

  // Calculate nights
  const calculateNights = (d1, d2) => {
    if (!d1 || !d2) return 1;
    const start = new Date(d1);
    const end = new Date(d2);
    const diff = Math.round((end - start) / 86400000);
    return Math.max(1, diff || 1);
  };

  const currentNights = calculateNights(inDate, outDate);

  // Handle stay dates changes
  const handleCheckInChange = (newIn) => {
    setInDate(newIn);
    const start = new Date(newIn);
    let end = new Date(outDate);
    if (end <= start) {
      end = new Date(start.getTime() + 86400000 * currentNights);
    }
    const newOut = end.toISOString().split('T')[0];
    setOutDate(newOut);
    const nights = calculateNights(newIn, newOut);
    if (onUpdateStayDates) {
      onUpdateStayDates({ checkIn: newIn, checkOut: newOut, nights });
    }
  };

  const handleCheckOutChange = (newOut) => {
    setOutDate(newOut);
    const nights = calculateNights(inDate, newOut);
    if (onUpdateStayDates) {
      onUpdateStayDates({ checkIn: inDate, checkOut: newOut, nights });
    }
  };

  const applyPreset = (type) => {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    let startStr = today;
    let endStr = today;
    let nights = 1;

    if (type === 'tonight') {
      startStr = today;
      endStr = new Date(now.getTime() + 86400000).toISOString().split('T')[0];
      nights = 1;
    } else if (type === 'tomorrow') {
      startStr = new Date(now.getTime() + 86400000).toISOString().split('T')[0];
      endStr = new Date(now.getTime() + 86400000 * 2).toISOString().split('T')[0];
      nights = 1;
    } else if (type === 'weekend') {
      const day = now.getDay();
      const daysUntilFri = (5 - day + 7) % 7 || 7;
      const fri = new Date(now.getTime() + daysUntilFri * 86400000);
      const sun = new Date(fri.getTime() + 86400000 * 2);
      startStr = fri.toISOString().split('T')[0];
      endStr = sun.toISOString().split('T')[0];
      nights = 2;
    } else if (type === '3nights') {
      startStr = today;
      endStr = new Date(now.getTime() + 86400000 * 3).toISOString().split('T')[0];
      nights = 3;
    } else if (type === 'week') {
      startStr = today;
      endStr = new Date(now.getTime() + 86400000 * 7).toISOString().split('T')[0];
      nights = 7;
    }

    setInDate(startStr);
    setOutDate(endStr);
    if (onUpdateStayDates) {
      onUpdateStayDates({ checkIn: startStr, checkOut: endStr, nights });
    }
  };

  // Build list of all hotels with room statistics
  const hotelList = React.useMemo(() => {
    const map = new Map();
    // Use hotels prop first if available
    hotels.forEach(h => {
      map.set(h.name, {
        name: h.name,
        hotelId: h.hotelId,
        address: h.address,
        mapEmbed: h.mapEmbed,
        roomTypesCount: h.roomTypes?.length || 1,
        gallery: h.gallery || []
      });
    });
    // Supplement from rooms
    rooms.forEach(r => {
      if (r.hotelName && !map.has(r.hotelName)) {
        map.set(r.hotelName, {
          name: r.hotelName,
          hotelId: r.hotelId,
          address: r.address || r.view,
          mapEmbed: r.mapEmbed,
          roomTypesCount: 1,
          gallery: r.images || []
        });
      }
    });
    return Array.from(map.values());
  }, [hotels, rooms]);

  const handleHotelSelect = (hotelName) => {
    setHotelFilter(hotelName);
    if (onSelectHotelName) {
      onSelectHotelName(hotelName);
    }
  };

  // Filter rooms
  const text = (value) => String(value ?? '').trim();
  const statusNames = [...new Set(rooms.map(r => text(r.status)).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const filtered = rooms.filter(r => {
    if (text(hotelFilter) !== 'ALL' && text(r.hotelName) !== text(hotelFilter) && text(r.floor) !== text(hotelFilter)) return false;
    if (text(statusFilter) !== 'ALL' && text(r.status) !== text(statusFilter)) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        String(r.number || '').toLowerCase().includes(q) ||
        String(r.type || '').toLowerCase().includes(q) ||
        String(r.hotelName || r.view || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Group rooms by hotel for grouped view
  const groupedRooms = React.useMemo(() => {
    const groups = {};
    filtered.forEach(room => {
      const key = room.hotelName || 'Property';
      if (!groups[key]) groups[key] = [];
      groups[key].push(room);
    });
    return groups;
  }, [filtered]);

  // Overall statistics
  const totalAvailableUnits = filtered.reduce((acc, r) => acc + (r.available != null ? Number(r.available) : (r.status === 'Available' ? Number(r.quantity || 1) : 0)), 0);
  const totalUnits = filtered.reduce((acc, r) => acc + Math.max(1, Number(r.quantity || 1)), 0);

  return (
    <div className="space-y-6 pb-16">
      {/* 1. Page Header & Key Metrics */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">Room Inventory & Availability</h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-lime-100 text-lime-900">
              {filtered.length} Room Types
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Sold Out marks every room booked. Open puts every room back on sale. Save inventory updates the counts on this card immediately.
          </p>
        </div>

        {/* Global Summary Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3.5 py-2 bg-white rounded-xl border border-slate-200/80 shadow-2xs text-xs flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-500" />
            <span className="text-slate-500">Properties:</span>
            <span className="font-extrabold text-slate-900">{hotelList.length} Hotels</span>
          </div>

          <div className="px-3.5 py-2 bg-emerald-50 rounded-xl border border-emerald-200/80 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-emerald-800 font-semibold">Available Units:</span>
            <span className="font-black text-emerald-950">{totalAvailableUnits} / {totalUnits}</span>
          </div>
        </div>
      </div>

      {/* 2. Stay Dates & Live Availability Bar */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 text-white rounded-3xl shadow-lg border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-lime-400 text-slate-950 flex items-center justify-center font-bold shadow-sm">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>Check Stay Dates & Live Availability</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-lime-400/20 text-lime-300 border border-lime-400/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-lime-400 animate-pulse" />
                  Live Sync
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Tariffs, unit quantities and book buttons automatically update for the selected stay window
              </p>
            </div>
          </div>

          {/* Quick Date Presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden text-xs">
            <span className="text-[11px] text-slate-400 font-semibold mr-1 shrink-0">Quick:</span>
            <button
              type="button"
              onClick={() => applyPreset('tonight')}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all font-medium text-[11px] shrink-0"
            >
              Tonight (1N)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('tomorrow')}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all font-medium text-[11px] shrink-0"
            >
              Tomorrow
            </button>
            <button
              type="button"
              onClick={() => applyPreset('weekend')}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all font-medium text-[11px] shrink-0"
            >
              Weekend (2N)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('3nights')}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all font-medium text-[11px] shrink-0"
            >
              3 Nights
            </button>
            <button
              type="button"
              onClick={() => applyPreset('week')}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all font-medium text-[11px] shrink-0"
            >
              1 Week
            </button>
          </div>
        </div>

        {/* Date Input Pickers & Calculated Nights */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">Check-in Date</label>
            <div className="relative">
              <input
                type="date"
                value={inDate}
                min={todayISO}
                onChange={(e) => handleCheckInChange(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800/90 border border-slate-700 rounded-xl text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">Check-out Date</label>
            <div className="relative">
              <input
                type="date"
                value={outDate}
                min={inDate || todayISO}
                onChange={(e) => handleCheckOutChange(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800/90 border border-slate-700 rounded-xl text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400"
              />
            </div>
          </div>

          <div className="p-2.5 bg-slate-800/80 rounded-xl border border-slate-700 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-semibold">Stay Duration:</span>
            <span className="text-sm font-black text-lime-400">
              {currentNights} {currentNights === 1 ? 'Night' : 'Nights'}
            </span>
          </div>

          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 pb-2">
            <Info className="w-3.5 h-3.5 text-lime-400 shrink-0" />
            <span>Booking dates: <strong className="text-white">{inDate}</strong> to <strong className="text-white">{outDate}</strong></span>
          </div>
        </div>
      </div>

      {/* 3. Hotel Filter & Search Toolbar */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-subtle space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Hotel Property Dropdown & Search */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Hotel Selector */}
            {hotelList.length > 1 ? (
              <div className="min-w-[240px]">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Property / Hotel Filter
                </label>
                <Select
                  size="sm"
                  value={hotelFilter}
                  onChange={(val) => handleHotelSelect(val)}
                  options={[
                    { value: 'ALL', label: `All Properties (${hotelList.length} Hotels)` },
                    ...hotelList.map(h => {
                      const count = rooms.filter(r => r.hotelName === h.name).length;
                      return {
                        value: h.name,
                        label: h.name,
                        subtext: count > 0 ? `${count} room types` : null
                      };
                    })
                  ]}
                  searchable={hotelList.length > 4}
                />
              </div>
            ) : (
              <div className="min-w-[200px]">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Assigned Property
                </label>
                <div className="h-9 px-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-2">
                  <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-800 truncate">
                    {hotelList[0]?.name || hotelFilter || 'My Hotel'}
                  </span>
                </div>
              </div>
            )}

            {/* Room Status Filter */}
            <div className="min-w-[150px]">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Status
              </label>
              <Select
                size="sm"
                value={statusFilter}
                onChange={(val) => setStatusFilter(val)}
                options={[
                  { value: 'ALL', label: 'All Statuses' },
                  ...statusNames.map(status => ({ value: status, label: status }))
                ]}
              />
            </div>

            {/* Keyword Search */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Search
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search room number or type..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 w-52 font-medium"
                />
              </div>
            </div>
          </div>

          {/* View Toggles & Clear */}
          <div className="flex items-center gap-2 pt-2 lg:pt-0">
            {hotelFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => handleHotelSelect('ALL')}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all"
              >
                ← View All Hotels
              </button>
            )}

            {hotelFilter === 'ALL' && (
              <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/60 text-xs">
                <button
                  type="button"
                  onClick={() => setViewGrouping('grouped')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold transition-all ${
                    viewGrouping === 'grouped' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                  title="Group rooms by Hotel Property"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>By Property</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewGrouping('grid')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold transition-all ${
                    viewGrouping === 'grid' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                  title="Flat room grid"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Grid</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Quick Property Chips for 1-click selection */}
        <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <span className="text-[11px] font-bold text-slate-400 mr-1 shrink-0">Hotels:</span>
          <button
            type="button"
            onClick={() => handleHotelSelect('ALL')}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 ${
              hotelFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            All Hotels ({hotelList.length})
          </button>
          {hotelList.map(h => {
            const isSelected = hotelFilter === h.name;
            const count = rooms.filter(r => r.hotelName === h.name).length;
            return (
              <button
                key={h.name}
                type="button"
                onClick={() => handleHotelSelect(h.name)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all shrink-0 flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-lime-500 text-slate-950 font-bold shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>{h.name}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  isSelected ? 'bg-slate-950 text-white' : 'bg-slate-200 text-slate-600'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Rooms Rendering: Grouped by Property or Flat Grid */}
      {filtered.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-3xl border border-slate-200/80 shadow-2xs space-y-3">
          <BedDouble className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-700">No rooms match your filters</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Try selecting "All Properties" or resetting the search term and status filters.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setHotelFilter('ALL');
              setStatusFilter('ALL');
              setSearch('');
            }}
          >
            Reset Filters
          </Button>
        </div>
      ) : (hotelFilter === 'ALL' && viewGrouping === 'grouped') ? (
        /* Grouped by Property Sections */
        <div className="space-y-8">
          {Object.entries(groupedRooms).map(([hotelName, hotelRooms]) => {
            const hotelMeta = hotelList.find(h => h.name === hotelName) || {};
            const availableInHotel = hotelRooms.reduce((acc, r) => acc + (r.available != null ? Number(r.available) : (r.status === 'Available' ? Number(r.quantity || 1) : 0)), 0);
            const totalInHotel = hotelRooms.reduce((acc, r) => acc + Math.max(1, Number(r.quantity || 1)), 0);

            return (
              <div key={hotelName} className="space-y-4">
                {/* Hotel Section Banner */}
                <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black text-slate-900 tracking-tight">{hotelName}</h3>
                      <button
                        type="button"
                        onClick={() => handleHotelSelect(hotelName)}
                        className="text-[11px] font-bold text-lime-700 hover:underline flex items-center gap-0.5"
                      >
                        Focus property <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                    {hotelMeta.address && (
                      <p className="text-xs text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{hotelMeta.address}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-slate-500">
                      Inventory for stay:
                    </span>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                      availableInHotel > 0 ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'
                    }`}>
                      {availableInHotel} of {totalInHotel} Units Free
                    </span>
                  </div>
                </div>

                {/* Rooms Grid for this Hotel */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {hotelRooms.map(room => (
                    <RoomCard
                      key={room.number}
                      room={room}
                      nights={currentNights}
                      stayDates={{ checkIn: inDate, checkOut: outDate, nights: currentNights }}
                      onSelectRoom={onSelectRoom}
                      onBookRoom={onBookRoom}
                      canManageInventory={canManageInventory}
                      onToggleSoldOut={onToggleSoldOut}
                      onSaveInventory={onSaveInventory}
              canEditRates={canEditRates} onSaveRates={onSaveRates} inventorySaving={inventorySaving}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Flat Room Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map(room => (
            <RoomCard
              key={room.number}
              room={room}
              nights={currentNights}
              stayDates={{ checkIn: inDate, checkOut: outDate, nights: currentNights }}
              onSelectRoom={onSelectRoom}
              onBookRoom={onBookRoom}
              canManageInventory={canManageInventory}
              onToggleSoldOut={onToggleSoldOut}
              onSaveInventory={onSaveInventory}
              canEditRates={canEditRates} onSaveRates={onSaveRates} inventorySaving={inventorySaving}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Individual Room Card Component ──────────────────────────────────────────
function RoomCard({ room, nights = 2, stayDates, onSelectRoom, onBookRoom, canManageInventory, onToggleSoldOut, onSaveInventory, canEditRates, onSaveRates, inventorySaving }) {
  const pricePerNight = Number(room.basePrice || 0);
  const taxRate = room.taxRate ?? (pricePerNight > 7500 ? 18 : 12);
  const taxPerNight = room.taxAmount != null ? Number(room.taxAmount) : Math.round(pricePerNight * (taxRate / 100));
  const totalPricePerNight = room.totalPrice != null ? Number(room.totalPrice) : (pricePerNight + taxPerNight);

  const baseStayPrice = room.staySubtotal != null ? Number(room.staySubtotal) : pricePerNight * nights;
  const stayTax = Math.round(baseStayPrice * taxRate / 100);
  const totalStayPrice = baseStayPrice + stayTax;

  const isAvailable = (room.available != null ? room.available > 0 : room.status === 'Available');
  const availableCount = room.available != null ? room.available : (room.status === 'Available' ? (room.quantity || 1) : 0);

  return (
    <div
      onClick={() => onSelectRoom && onSelectRoom(room)}
      className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-card hover:border-slate-300 transition-all cursor-pointer overflow-hidden flex flex-col group relative"
    >
      {/* Room Photo */}
      <div className="h-32 bg-slate-100 relative overflow-hidden select-none">
        {room.images?.[0] ? (
          <img
            src={room.images[0]}
            alt={room.type}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-300 text-xs">
            <BedDouble className="w-8 h-8 text-slate-300" />
          </div>
        )}

        {/* Status Badge */}
        <div className="absolute top-2.5 right-2.5 z-10">
          <Badge variant={room.status} size="xs">{room.status}</Badge>
        </div>

        {/* Hotel Name Chip */}
        <div className="absolute bottom-2.5 left-2.5 z-10 px-2 py-0.5 rounded-lg bg-slate-950/70 backdrop-blur-xs text-white text-[10px] font-semibold max-w-[85%] truncate shadow-xs">
          {room.hotelName || 'Property'}
        </div>
      </div>

      {/* Room Details Body */}
      <div className="p-4 space-y-3 flex-1 flex flex-col">
        <div>
          <div className="flex items-start justify-between gap-1">
            <h4 className="text-base font-extrabold text-slate-900 leading-tight">
              {room.type || room.number}
            </h4>
          </div>
          <p className="text-[11px] text-slate-400 font-mono mt-0.5">
            Key: {room.number}
          </p>
        </div>

        {/* Live Availability for the selected dates */}
        <div className={`p-2.5 rounded-xl border text-xs space-y-1 ${
          isAvailable
            ? 'bg-emerald-50/70 border-emerald-200/70 text-emerald-900'
            : 'bg-rose-50/70 border-rose-200/70 text-rose-900'
        }`}>
          <div className="flex items-center justify-between font-bold">
            <span className="flex items-center gap-1">
              {isAvailable ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <AlertCircle className="w-3.5 h-3.5 text-rose-600" />}
              {room.soldOut || !isAvailable ? 'Sold Out' : `${availableCount} Available`}
            </span>
            <span className="text-[10px] uppercase tracking-wide opacity-80">
              {nights}N Stay
            </span>
          </div>
          <div className="text-[10px] opacity-75">
            {room.quantity ? `Total capacity: ${room.quantity} units` : ''}
          </div>
        </div>

        {/* Tariff Breakdown */}
        <div className="p-2.5 bg-slate-50 rounded-xl space-y-1.5 text-xs">
          <div className="flex justify-between items-center text-slate-600">
            <span className="text-slate-400">Nightly Base:</span>
            <span className="font-extrabold text-slate-900">
              ₹{pricePerNight.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex justify-between items-center text-[11px] text-slate-500">
            <span className="flex items-center gap-1 text-slate-400">
              <span>GST ({taxRate}%):</span>
            </span>
            <span className="font-semibold text-emerald-700">
              +₹{taxPerNight.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex justify-between items-center text-slate-600 pt-1 border-t border-slate-200/60">
            <span className="text-slate-500 font-medium">Nightly (incl. tax):</span>
            <span className="font-bold text-slate-900">
              ₹{totalPricePerNight.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex justify-between items-center pt-1 border-t border-slate-200/60">
            <span className="text-slate-500 font-semibold">{nights}N Total:</span>
            <span className="font-black text-lime-700 text-sm">
              ₹{totalStayPrice.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {Number(room.discountPercent)>0&&<p className="text-xs font-bold text-emerald-700">{room.discountPercent}% discount applied · Regular ₹{Number(room.nightlyBeforeDiscount).toLocaleString('en-IN')} / night</p>}
        {canEditRates&&<RoomPriceEditor room={room} onSave={onSaveRates}/>}
        {/* Rate Plans preview if available */}
        {room.ratePlans && room.ratePlans.length > 0 && (
          <div className="px-2.5 py-1.5 bg-lime-50/70 border border-lime-200/60 rounded-xl text-[10px] space-y-0.5">
            <div className="flex items-center justify-between text-lime-900 font-bold">
              <span>{room.ratePlans[0].name}</span>
              <span>₹{Number(room.ratePlans[0].totalPrice || room.ratePlans[0].basePrice).toLocaleString('en-IN')}/N</span>
            </div>
            {room.ratePlans[0].badge && (
              <span className="text-[9px] text-emerald-700 font-medium">★ {room.ratePlans[0].badge}</span>
            )}
          </div>
        )}

        {/* Occupant / Stay Status */}
        {room.currentOccupant ? (
          <div className="p-2 bg-blue-50/70 border border-blue-100 rounded-xl text-[11px] flex items-center justify-between text-blue-900">
            <div className="flex items-center gap-1.5 truncate">
              <User className="w-3 h-3 text-blue-600 shrink-0" />
              <span className="font-bold truncate">{room.currentOccupant.name}</span>
            </div>
            <span className="font-mono text-[10px] text-blue-600 shrink-0">{publicBookingId(room.currentOccupant)}</span>
          </div>
        ) : isAvailable ? (
          <div className="p-2 bg-emerald-50/40 border border-emerald-100 rounded-xl text-[11px] text-emerald-800 flex items-center justify-between">
            <span>Ready for booking</span>
            <span className="font-bold text-[10px]">Vacant</span>
          </div>
        ) : Number(room.blocked || 0) > 0 ? (
          <div className="p-2 bg-rose-50/70 border border-rose-100 rounded-xl text-[11px] text-rose-800 flex items-center justify-between">
            <span>No rooms left to sell</span>
            <span className="font-bold text-[10px]">{room.blocked} blocked</span>
          </div>
        ) : (
          <div className="p-2 bg-rose-50/70 border border-rose-100 rounded-xl text-[11px] text-rose-800 flex items-center justify-between">
            <span>All rooms booked</span>
            <span className="font-bold text-[10px]">Sold Out</span>
          </div>
        )}

        {canManageInventory && (
          <div onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              disabled={inventorySaving}
              onClick={() => onToggleSoldOut && onToggleSoldOut(room)}
              className={`w-full py-2 rounded-xl text-xs font-black transition-all ${
                Number(room.available) <= 0 && Number(room.blocked || 0) === 0
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-rose-600 hover:bg-rose-700 text-white'
              }`}
            >
              {Number(room.available) <= 0 && Number(room.blocked || 0) === 0 ? 'Open' : 'Sold Out'}
            </button>
            <RoomInventoryBox room={room} onSave={onSaveInventory} />
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-2 mt-auto grid grid-cols-2 gap-2" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => onSelectRoom && onSelectRoom(room)}
            className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all text-center"
          >
            Details
          </button>

          <button
            type="button"
            disabled={!isAvailable}
            onClick={() => {
              if (onBookRoom) {
                onBookRoom(room, stayDates);
              } else if (onSelectRoom) {
                onSelectRoom(room);
              }
            }}
            className={`w-full py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1 shadow-sm ${
              isAvailable
                ? 'bg-gradient-to-r from-lime-400 to-emerald-500 hover:from-lime-500 hover:to-emerald-600 text-slate-950 cursor-pointer hover:shadow-md'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Book</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function RoomInventoryBox({ room, onSave }) {
  const [total, setTotal] = useState(String(room.quantity ?? 0));
  const [available, setAvailable] = useState(String(room.available ?? 0));
  const [blocked, setBlocked] = useState(String(room.blocked ?? 0));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTotal(String(room.quantity ?? 0));
    setAvailable(String(room.available ?? 0));
    setBlocked(String(room.blocked ?? 0));
  }, [room.number, room.quantity, room.available, room.blocked, room.booked]);

  const totalN = Number(total);
  const availableN = Number(available);
  const blockedN = Number(blocked);
  const countsOk = Number.isInteger(totalN) && Number.isInteger(availableN) && Number.isInteger(blockedN)
    && totalN >= 0 && availableN >= 0 && blockedN >= 0
    && availableN + blockedN <= totalN;
  const booked = countsOk ? totalN - availableN - blockedN : 0;

  const save = async (event) => {
    event.preventDefault();
    if (!countsOk || !onSave) {
      setError('Available + blocked cannot be more than total rooms');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(room, { totalRooms: totalN, availableRooms: availableN, blockedRooms: blockedN });
    } catch (err) {
      setError(err.message || 'Could not save inventory');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="mt-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <label className="block">
          <span className="block text-[9px] font-bold uppercase tracking-wide text-slate-400">Total</span>
          <input type="number" min="0" step="1" value={total} onChange={(e) => setTotal(e.target.value)} className="mt-0.5 w-full px-1.5 py-1 text-xs font-bold bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-lime-500/20" />
        </label>
        <div>
          <span className="block text-[9px] font-bold uppercase tracking-wide text-slate-400">Booked</span>
          <div className="mt-0.5 px-1.5 py-1 text-xs font-black text-slate-900 bg-white border border-slate-200 rounded-lg">{booked}</div>
        </div>
        <label className="block">
          <span className="block text-[9px] font-bold uppercase tracking-wide text-slate-400">Available</span>
          <input type="number" min="0" step="1" value={available} onChange={(e) => setAvailable(e.target.value)} className="mt-0.5 w-full px-1.5 py-1 text-xs font-bold bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-lime-500/20" />
        </label>
        <label className="block">
          <span className="block text-[9px] font-bold uppercase tracking-wide text-slate-400">Blocked</span>
          <input type="number" min="0" step="1" value={blocked} onChange={(e) => setBlocked(e.target.value)} className="mt-0.5 w-full px-1.5 py-1 text-xs font-bold bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-lime-500/20" />
        </label>
      </div>
      {Number(room.available) <= 0 && Number(room.blocked || 0) === 0 && (
        <p className="text-[10px] font-semibold text-rose-700">All {room.quantity} rooms are booked. Open puts every room back on sale.</p>
      )}
      {!countsOk && <p className="text-[10px] font-semibold text-rose-600">Use whole numbers. Available + blocked must fit inside total.</p>}
      {error && <p className="text-[10px] font-semibold text-rose-600">{error}</p>}
      <button type="submit" disabled={saving || !countsOk} className="w-full py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold disabled:opacity-50">
        {saving ? 'Saving...' : 'Save inventory'}
      </button>
    </form>
  );
}
