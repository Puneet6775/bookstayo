import React, { useState } from 'react';
import { Search, MapPin, BedDouble, IndianRupee, ChevronLeft, ChevronRight, Image as ImageIcon, CalendarPlus, Plus, Layers } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { ActivePill } from '../components/common/ActivePill';
import { Button } from '../components/common/Button';
import { showToast } from '../components/common/Toast';
import { hotelIsActive, visibilityPayload } from '../utils/hotelVisibility';
import { HotelWorkspace } from './HotelWorkspace';

function HotelCard({ hotel, busy, onToggleActive, onOpenHotel, onOpenInventory, onBookHotel }) {
  const gallery = Array.isArray(hotel.gallery) && hotel.gallery.length > 0
    ? hotel.gallery
    : (hotel.image ? [hotel.image] : []);

  const [activeIdx, setActiveIdx] = useState(0);
  const currentCover = gallery[activeIdx] || gallery[0] || null;

  const roomCount = (hotel.roomTypes || []).reduce(
    (acc, type) => acc + Math.max(1, Number(type.quantity || 0)),
    0
  );
  const minRoom = (hotel.roomTypes || []).reduce((min, type) => {
    const price = Number(type.price || 0);
    if (!price) return min;
    return min == null || price < Number(min.price || 0) ? type : min;
  }, null);
  const minPrice = minRoom ? Number(minRoom.price || 0) : null;
  const minPriceTax = minRoom ? Number(minRoom.taxAmount || 0) : 0;
  const minPriceTotal = minRoom ? Number(minRoom.totalPrice || (minPrice + minPriceTax)) : minPrice;

  const handlePrev = (e) => {
    e.stopPropagation();
    setActiveIdx((prev) => (prev > 0 ? prev - 1 : gallery.length - 1));
  };

  const handleNext = (e) => {
    e.stopPropagation();
    setActiveIdx((prev) => (prev < gallery.length - 1 ? prev + 1 : 0));
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-card hover:border-slate-300 transition-all overflow-hidden flex flex-col group/card">
      <div className="h-64 sm:h-72 md:h-80 bg-slate-100 relative group overflow-hidden select-none">
        {currentCover ? (
          <img
            key={currentCover}
            src={currentCover}
            alt={hotel.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 text-xs gap-1">
            <ImageIcon className="w-6 h-6 text-slate-300" />
            <span>No photo</span>
          </div>
        )}

        <div className="absolute top-3 right-3 z-10">
          <ActivePill
            active={hotelIsActive(hotel)}
            disabled={busy}
            onChange={(next) => onToggleActive(hotel, next)}
          />
        </div>

        {/* Photo Counter */}
        {gallery.length > 1 && (
          <div className="absolute top-3 left-3 z-10 px-2 py-0.5 rounded-full bg-slate-900/60 backdrop-blur-xs text-white text-[10px] font-semibold flex items-center gap-1 shadow-sm pointer-events-none">
            <span>{activeIdx + 1}/{gallery.length}</span>
          </div>
        )}

        {/* Hover Prev / Next Buttons */}
        {gallery.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-slate-900/60 hover:bg-slate-900/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 shadow-md cursor-pointer hover:scale-110 active:scale-95"
              title="Previous photo"
              aria-label="Previous photo"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-slate-900/60 hover:bg-slate-900/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 shadow-md cursor-pointer hover:scale-110 active:scale-95"
              title="Next photo"
              aria-label="Next photo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {/* Gradient backdrop behind thumbnails */}
        {gallery.length > 1 && (
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent pointer-events-none" />
        )}

        {/* Clickable Small Images (Thumbnails) */}
        {gallery.length > 1 && (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden py-0.5">
            {gallery.map((src, idx) => {
              const isSelected = activeIdx === idx;
              return (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIdx(idx);
                  }}
                  title={`View photo ${idx + 1}`}
                  className={`h-9 w-12 shrink-0 rounded-md overflow-hidden transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-lime-400 border-2 border-white scale-105 shadow-md opacity-100'
                      : 'border border-white/70 opacity-70 hover:opacity-100 hover:scale-105 shadow-xs'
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

      <div className="p-5 space-y-3 flex-1 flex flex-col">
        <div>
          <h3 className="font-extrabold text-slate-900 text-sm">{hotel.name}</h3>
          <p className="text-[11px] text-slate-400 mt-1 flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{hotel.address || hotel.city || 'Address not listed'}</span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 bg-slate-50 rounded-xl">
            <div className="text-slate-400 flex items-center gap-1">
              <BedDouble className="w-3.5 h-3.5" /> Rooms
            </div>
            <div className="font-extrabold text-slate-900 mt-0.5">
              {roomCount || hotel.listedTotalRooms || (hotel.roomTypes || []).length}
            </div>
          </div>
          <div className="p-2.5 bg-slate-50 rounded-xl">
            <div className="text-slate-400 flex items-center justify-between">
              <span className="flex items-center gap-1"><IndianRupee className="w-3.5 h-3.5" /> From</span>
              {minRoom?.taxRate > 0 && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60">
                  +{minRoom.taxRate}% GST
                </span>
              )}
            </div>
            <div className="font-extrabold text-slate-900 mt-0.5">
              {minPrice != null ? `₹${minPrice.toLocaleString('en-IN')}` : '—'}
            </div>
            {minPriceTax > 0 && (
              <div className="text-[10px] text-slate-500 font-medium">
                ₹{minPriceTotal.toLocaleString('en-IN')} incl. tax
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(hotel.roomTypes || []).slice(0, 4).map((type) => (
            <span
              key={type.optionValueId || type.name}
              className={`px-2 py-0.5 text-[10px] font-semibold rounded-full flex items-center gap-1 ${
                type.soldOut
                  ? 'bg-rose-50 text-rose-800 border border-rose-100'
                  : 'bg-lime-50 text-lime-800 border border-lime-100'
              }`}
            >
              <span>{type.soldOut ? `${type.name} · Sold Out` : type.name}</span>
              {Number(type.price) > 0 && (
                <span className="text-slate-500 font-mono text-[9px]">
                  ₹{Number(type.totalPrice || type.price).toLocaleString('en-IN')}
                </span>
              )}
            </span>
          ))}
          {(hotel.roomTypes || []).length > 4 && (
            <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-slate-100 text-slate-500">
              +{(hotel.roomTypes || []).length - 4} more
            </span>
          )}
        </div>

        <div className="pt-2 mt-auto flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="sm"
            icon={CalendarPlus}
            className="min-w-[7rem] flex-1 font-bold shadow-xs text-xs"
            onClick={(e) => {
              e.stopPropagation();
              onBookHotel && onBookHotel(hotel);
            }}
          >
            Book Now
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={BedDouble}
            className="min-w-[7rem] flex-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
            onClick={(e) => {
              e.stopPropagation();
              onOpenHotel && onOpenHotel(hotel);
            }}
          >
            View hotel
          </Button>
          <Button
            variant="lime-subtle"
            size="sm"
            icon={Layers}
            className="min-w-[7rem] flex-1 text-xs"
            onClick={(e) => {
              e.stopPropagation();
              onOpenInventory && onOpenInventory(hotel);
            }}
          >
            Inventory
          </Button>
        </div>
      </div>
    </div>
  );
}

function withVisibility(hotels, hotelId, published, extra = {}) {
  if (!Array.isArray(hotels)) return hotels;
  return hotels.map((item) => {
    if (Number(item.hotelId) !== Number(hotelId)) return item;
    const site = { ...item.site, published, ...extra };
    return { ...item, active: site.published === true, site };
  });
}

export function HotelsPage({ hotels = [], onBookHotel, onOpenInventory }) {
  const cache = useQueryClient();
  const [search, setSearch] = useState('');
  const [workspace, setWorkspace] = useState(null);
  const [pendingId, setPendingId] = useState(null);

  const setHotelActive = async (hotel, active) => {
    const hotelId = hotel.hotelId;
    setPendingId(hotelId);
    await cache.cancelQueries({ queryKey: ['hotels'] });
    const previous = cache.getQueriesData({ queryKey: ['hotels'] });
    cache.setQueriesData({ queryKey: ['hotels'] }, (current) => withVisibility(current, hotelId, active));
    try {
      let saved;
      try {
        saved = await api.setHotelVisibility(hotelId, active);
      } catch (error) {
        // The current live API answers the full property save until the visibility route is deployed.
        if (error.status !== 404) throw error;
        const payload = visibilityPayload(hotel, active);
        try {
          saved = await api.saveWebsiteHotel(hotelId, payload);
        } catch (saveError) {
          if (!(payload.allowPayAtProperty && /online reservations|book online/i.test(saveError.message || ''))) throw saveError;
          saved = await api.saveWebsiteHotel(hotelId, { ...payload, allowPayAtProperty: false });
        }
      }
      const published = saved?.published ?? saved?.site?.published ?? active;
      cache.setQueriesData({ queryKey: ['hotels'] }, (current) => withVisibility(current, hotelId, published === true, saved?.cover ? { cover: saved.cover } : (saved?.site || {})));
      showToast.success(published ? `${hotel.name} is active on the website.` : `${hotel.name} is inactive and hidden from the website.`);
    } catch (error) {
      previous.forEach(([key, value]) => cache.setQueryData(key, value));
      showToast.error(error.message || 'The hotel could not be updated.');
    } finally {
      setPendingId(null);
    }
  };

  const filtered = hotels.filter((hotel) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      String(hotel.name || '').toLowerCase().includes(q) ||
      String(hotel.address || '').toLowerCase().includes(q) ||
      String(hotel.city || '').toLowerCase().includes(q) ||
      String(hotel.slug || '').toLowerCase().includes(q)
    );
  });

  if (workspace) {
    const current = workspace === 'new' ? null : hotels.find((hotel) => Number(hotel.hotelId) === Number(workspace));
    return (
      <HotelWorkspace
        hotels={hotels}
        hotel={current}
        creating={workspace === 'new'}
        onBack={() => setWorkspace(null)}
      />
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Properties & Hotels</h2>
          <p className="text-xs text-slate-500">Add a hotel, then open it to add rooms, photos, and the story guests see on the website.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 text-xs font-bold rounded-full bg-lime-100 text-lime-800">
            {filtered.length} hotels
          </span>
          <Button size="sm" icon={Plus} onClick={() => setWorkspace('new')}>Add Hotel</Button>
        </div>
      </div>

      <div className="p-4 bg-white rounded-2xl border border-slate-100 shadow-subtle">
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search hotel name or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 w-full"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center text-slate-400 text-sm bg-white rounded-2xl border border-slate-100">
          No hotels found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((hotel) => (
            <HotelCard
              key={hotel.hotelId || hotel.id}
              hotel={hotel}
              busy={Number(pendingId) === Number(hotel.hotelId)}
              onToggleActive={setHotelActive}
              onOpenHotel={(hotel) => setWorkspace(hotel.hotelId)}
              onOpenInventory={onOpenInventory}
              onBookHotel={onBookHotel}
            />
          ))}
        </div>
      )}
    </div>
  );
}
