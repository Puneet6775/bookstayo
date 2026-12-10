import React, { useState, useEffect, useRef } from 'react';
import { Search, X, User, Calendar, Home, FileText, ArrowRight, FileSpreadsheet } from 'lucide-react';
import { api } from '../../api/client';
import { Badge } from '../common/Badge';
import { publicBookingId } from '../../utils/bookingDocument';

export function GlobalSearchOverlay({
  isOpen,
  onClose,
  onSelectBooking,
  onSelectRoom,
  onSelectGuest,
  onSelectInvoice,
  onSelectQuotation
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ guests: [], bookings: [], rooms: [], invoices: [], quotations: [] });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery('');
      setSelectedIndex(0);
      // Fetch initial top search items
      search('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleGlobalKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isOpen, onClose]);

  const search = async (q) => {
    setLoading(true);
    try {
      const data = await api.search(q);
      setResults({
        guests: Array.isArray(data?.guests) ? data.guests : [],
        bookings: Array.isArray(data?.bookings) ? data.bookings : [],
        rooms: Array.isArray(data?.rooms) ? data.rooms : [],
        invoices: Array.isArray(data?.invoices) ? data.invoices : [],
        quotations: Array.isArray(data?.quotations) ? data.quotations : []
      });
    } catch (err) {
      console.error('Global search error:', err);
      setResults({ guests: [], bookings: [], rooms: [], invoices: [], quotations: [] });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    search(val);
  };

  const guestList = Array.isArray(results?.guests) ? results.guests : [];
  const bookingList = Array.isArray(results?.bookings) ? results.bookings : [];
  const roomList = Array.isArray(results?.rooms) ? results.rooms : [];
  const invoiceList = Array.isArray(results?.invoices) ? results.invoices : [];
  const quotationList = Array.isArray(results?.quotations) ? results.quotations : [];

  // Flatten items for keyboard navigation
  const flatItems = [
    ...guestList.map(item => ({ type: 'guest', item })),
    ...bookingList.map(item => ({ type: 'booking', item })),
    ...roomList.map(item => ({ type: 'room', item })),
    ...invoiceList.map(item => ({ type: 'invoice', item })),
    ...quotationList.map(item => ({ type: 'quotation', item }))
  ];

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % Math.max(1, flatItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + flatItems.length) % Math.max(1, flatItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flatItems[selectedIndex]) {
        handleSelectItem(flatItems[selectedIndex]);
      }
    }
  };

  const handleSelectItem = ({ type, item }) => {
    if (type === 'booking' && onSelectBooking) onSelectBooking(item);
    if (type === 'room' && onSelectRoom) onSelectRoom(item);
    if (type === 'guest' && onSelectGuest) onSelectGuest(item);
    if (type === 'invoice' && onSelectInvoice) onSelectInvoice(item);
    if (type === 'quotation' && onSelectQuotation) onSelectQuotation(item);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-4 sm:pt-20">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-modal sm:max-h-[80vh]">
        {/* Search Input matching global-search-overlay.png */}
        <div className="p-4 border-b border-slate-100 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
            <Search className="w-4 h-4 text-slate-400" />
          </div>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Search reservations, guests, quotations, rooms or invoices..."
            className="flex-1 text-slate-800 placeholder-slate-400 text-sm font-medium focus:outline-none bg-transparent"
          />
          {query && (
            <button
              type="button"
              onClick={() => { setQuery(''); search(''); }}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              title="Clear search query"
              aria-label="Clear search input"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0 border border-slate-200/80 hover:border-slate-300 ml-1"
            title="Close modal (Esc)"
            aria-label="Close search modal"
          >
            <X className="w-4 h-4 text-slate-600" />
          </button>
        </div>

        {/* Results List */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3 custom-scrollbar overscroll-contain">
          {/* GUESTS */}
          {guestList.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-1.5">
                Guests ({guestList.length} {guestList.length === 1 ? 'Result' : 'Results'})
              </div>
              <div className="space-y-1">
                {guestList.map((g, idx) => {
                  const itemIndex = idx;
                  const isSelected = selectedIndex === itemIndex;
                  return (
                    <div
                      key={g.id || idx}
                      onClick={() => handleSelectItem({ type: 'guest', item: g })}
                      className={`flex items-center justify-between p-3 rounded-2xl cursor-pointer transition-colors ${
                        isSelected ? 'bg-lime-50/90 border border-lime-200/80' : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center text-slate-600 font-bold text-xs">
                          {g.avatar ? (
                            <img src={g.avatar} alt={g.name} className="w-full h-full object-cover" />
                          ) : (
                            (g.name || 'G').split(' ').map(n => n[0]).join('')
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-sm text-slate-800 leading-tight">{g.name}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{g.phone || g.email}</div>
                        </div>
                      </div>
                      <Badge variant={g.vip ? 'VIP GUEST' : 'REGULAR'}>
                        {g.vip ? 'VIP Guest' : 'Regular Guest'}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* BOOKINGS */}
          {bookingList.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-1.5">
                Bookings ({bookingList.length} {bookingList.length === 1 ? 'Result' : 'Results'})
              </div>
              <div className="space-y-1">
                {bookingList.map((b, idx) => {
                  const itemIndex = guestList.length + idx;
                  const isSelected = selectedIndex === itemIndex;
                  return (
                    <div
                      key={b.id || idx}
                      onClick={() => handleSelectItem({ type: 'booking', item: b })}
                      className={`flex items-center justify-between p-3 rounded-2xl cursor-pointer transition-colors ${
                        isSelected ? 'bg-lime-50/90 border border-lime-200/80' : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-sm text-slate-800 leading-tight">
                          <span className="text-slate-900">{publicBookingId(b)}</span> • {b.guest}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {b.checkIn} - {b.checkOut} • {b.roomType} (Room {b.roomNumber})
                        </div>
                      </div>
                      <Badge variant={b.status}>{b.status}</Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ROOMS */}
          {roomList.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-1.5">
                Rooms ({roomList.length} Results)
              </div>
              <div className="space-y-1">
                {roomList.map((r, idx) => {
                  const itemIndex = guestList.length + bookingList.length + idx;
                  const isSelected = selectedIndex === itemIndex;
                  return (
                    <div
                      key={r.number || idx}
                      onClick={() => handleSelectItem({ type: 'room', item: r })}
                      className={`flex items-center justify-between p-3 rounded-2xl cursor-pointer transition-colors ${
                        isSelected ? 'bg-lime-50/90 border border-lime-200/80' : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center font-bold text-xs text-slate-700">
                          {r.number}
                        </div>
                        <div>
                          <div className="font-bold text-sm text-slate-800 leading-tight">{r.type}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{r.floor} • {r.view}</div>
                        </div>
                      </div>
                      <Badge variant={r.status}>{r.status}</Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* INVOICES */}
          {invoiceList.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-1.5">
                Invoices ({invoiceList.length} {invoiceList.length === 1 ? 'Result' : 'Results'})
              </div>
              <div className="space-y-1">
                {invoiceList.map((inv, idx) => {
                  const itemIndex = guestList.length + bookingList.length + roomList.length + idx;
                  const isSelected = selectedIndex === itemIndex;
                  return (
                    <div
                      key={inv.id || idx}
                      onClick={() => handleSelectItem({ type: 'invoice', item: inv })}
                      className={`flex items-center justify-between p-3 rounded-2xl cursor-pointer transition-colors ${
                        isSelected ? 'bg-lime-50/90 border border-lime-200/80' : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-sm text-slate-800 leading-tight">
                          <span className="text-slate-900">{inv.id}</span> • {inv.guestName}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          Total Amount: ₹{Number(inv.total || inv.grandTotal || 0).toLocaleString('en-IN')}
                        </div>
                      </div>
                      <Badge variant={inv.status}>{inv.status}</Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* QUOTATIONS */}
          {quotationList.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-1.5 flex items-center justify-between">
                <span>Quotations ({quotationList.length} {quotationList.length === 1 ? 'Result' : 'Results'})</span>
              </div>
              <div className="space-y-1">
                {quotationList.map((qt, idx) => {
                  const itemIndex = guestList.length + bookingList.length + roomList.length + invoiceList.length + idx;
                  const isSelected = selectedIndex === itemIndex;
                  return (
                    <div
                      key={qt.id || idx}
                      onClick={() => handleSelectItem({ type: 'quotation', item: qt })}
                      className={`flex items-center justify-between p-3 rounded-2xl cursor-pointer transition-colors ${
                        isSelected ? 'bg-lime-50/90 border border-lime-200/80' : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-lime-500/10 text-lime-700 flex items-center justify-center shrink-0">
                          <FileSpreadsheet className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold text-sm text-slate-800 leading-tight">
                            <span className="text-lime-700">{qt.id}</span> • {qt.clientName}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {qt.hotelName} • ₹{Number(qt.total || 0).toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>
                      <Badge variant={qt.status === 'Accepted' || qt.status === 'Converted' ? 'Confirmed' : qt.status}>{qt.status}</Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {flatItems.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-xs">
              No matching guests, reservations, quotations, rooms, or invoices found for "{query}".
            </div>
          )}
        </div>

        {/* Footer shortcuts matching global-search-overlay.png */}
        <div className="p-3 px-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-[10px] text-slate-600">↑</kbd>
              <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-[10px] text-slate-600">↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-[10px] text-slate-600">↵</kbd>
              Select
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-[10px] text-slate-600">Esc</kbd>
              Close
            </span>
          </div>
          <span className="font-medium text-slate-500">BookStayo PMS Search</span>
        </div>
      </div>
    </div>
  );
}
