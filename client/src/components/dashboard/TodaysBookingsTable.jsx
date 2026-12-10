import React, { useState } from 'react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Tabs } from '../common/Tabs';
import { TodaysBookingsTableSkeleton } from '../common/Skeleton';
import { publicBookingId } from '../../utils/bookingDocument';

export function TodaysBookingsTable({ bookings = [], isLoading = false, onSelectBooking, onSelectRoom }) {
  const [activeTab, setActiveTab] = useState('Arrivals Only');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  if (isLoading) {
    return <TodaysBookingsTableSkeleton />;
  }

  const tabs = [
    { id: 'Arrivals Only', label: 'Arrivals Only' },
    { id: 'Departures', label: 'Departures' },
    { id: 'In-House', label: 'In-House' },
    { id: 'All', label: 'All' }
  ];

  const formatDateRange = (checkIn, checkOut) => {
    if (!checkIn) return 'Sep 2 - Sep 5';
    if (checkIn.startsWith('2026-')) {
      const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const [, mIn, dIn] = checkIn.split('-');
      const [, mOut, dOut] = (checkOut || '').split('-');
      const inStr = `${months[parseInt(mIn, 10)-1]} ${parseInt(dIn, 10)}`;
      const outStr = mOut ? `${months[parseInt(mOut, 10)-1]} ${parseInt(dOut, 10)}` : '';
      return `${inStr} - ${outStr}`;
    }
    return `${checkIn} - ${checkOut}`;
  };

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const filtered = bookings.filter(b => {
    if (activeTab === 'Arrivals Only') return b.checkIn === today;
    if (activeTab === 'Departures') return b.checkOut === today;
    if (activeTab === 'In-House') return b.status === 'CHECKED IN';
    return true;
  });

  const totalPages = Math.ceil(filtered.length / pageSize) || 1;
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <Card
      title="Today's Bookings & Status"
      action={
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 text-slate-500 uppercase tracking-wider">
            ACTIVE FILTER
          </span>
          <Tabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={(tab) => { setActiveTab(tab); setPage(1); }}
            size="sm"
          />
        </div>
      }
    >
      <div className="overflow-x-auto -mx-5 -my-2 custom-scrollbar">
        <table className="stack-on-mobile w-full text-xs text-left whitespace-nowrap">
          <thead className="bg-slate-50/70 text-slate-400 font-bold uppercase tracking-wider text-[10px] border-y border-slate-100">
            <tr>
              <th className="py-3 px-5">Res ID</th>
              <th className="py-3 px-4">Guest</th>
              <th className="py-3 px-4">Room/Type</th>
              <th className="py-3 px-4">Dates</th>
              <th className="py-3 px-4">Source</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Payment</th>
              <th className="py-3 px-5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {paginated.length === 0 ? (
              <tr>
                <td colSpan="8" data-label="" className="text-center py-8 text-slate-400">
                  No reservations found for current filter.
                </td>
              </tr>
            ) : (
              paginated.map((b) => (
                <tr
                  key={b.id}
                  onClick={() => onSelectBooking && onSelectBooking(b)}
                  className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                >
                  <td data-label="Reservation" className="py-3.5 px-5 font-bold text-slate-900 group-hover:text-lime-700">
                    {publicBookingId(b)}
                  </td>
                  <td data-label="Guest" className="py-3.5 px-4 font-bold text-slate-800">
                    <div className="flex items-center gap-1.5">
                      <span>{b.guest}</span>
                      {b.vip && <Badge variant="VIP GUEST" size="xs">VIP</Badge>}
                    </div>
                  </td>
                  <td data-label="Room" className="py-3.5 px-4 text-slate-600 font-medium">
                    {b.hotelName ? `${b.hotelName} • ` : ''}{b.roomNumber && b.roomNumber !== 'Unassigned' ? b.roomNumber : (b.roomType || 'Unassigned')}
                  </td>
                  <td data-label="Dates" className="py-3.5 px-4 text-slate-500 font-medium">
                    {formatDateRange(b.checkIn, b.checkOut)}
                  </td>
                  <td data-label="Source" className="py-3.5 px-4 text-slate-600 font-medium">
                    {b.source}
                  </td>
                  <td data-label="Status" className="py-3.5 px-4">
                    <Badge variant={b.status}>{b.status}</Badge>
                  </td>
                  <td data-label="Payment" className="py-3.5 px-4">
                    <Badge variant={b.paymentStatus}>{b.paymentStatus}</Badge>
                  </td>
                  <td data-label="Amount" className="py-3.5 px-5 text-right font-extrabold text-slate-900">
                    ₹{Number(b.amount || 0).toLocaleString('en-IN')}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer matching hotel-crm-dashboard.png */}
      <div className="flex items-center justify-between pt-4 mt-2 border-t border-slate-100 text-xs text-slate-500">
        <span>
          Showing {filtered.length > 0 ? (page - 1) * pageSize + 1 : 0}-{Math.min(page * pageSize, filtered.length)} of {filtered.length}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
          >
            Prev
          </button>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
          >
            Next
          </button>
        </div>
      </div>
    </Card>
  );
}
