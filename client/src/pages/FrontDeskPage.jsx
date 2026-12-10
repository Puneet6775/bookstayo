import React, { useState } from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Tabs } from '../components/common/Tabs';
import { Key, UserCheck, LogOut, Search, Plus } from 'lucide-react';
import { ContactActions } from '../components/common/ContactActions';
import { publicBookingId } from '../utils/bookingDocument';

export function FrontDeskPage({
  bookings = [],
  rooms = [],
  onOpenCheckIn,
  onCheckOut,
  onOpenNewBooking,
  onSelectBooking,
  onSelectRoom
}) {
  const [activeTab, setActiveTab] = useState('arrivals');
  const [searchQuery, setSearchQuery] = useState('');

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  const arrivals = bookings.filter(b => b.status === 'EXPECTED');
  const inHouse = bookings.filter(b => b.status === 'CHECKED IN');
  const departures = bookings.filter(b =>
    b.checkOut === today && b.status !== 'CANCELLED' && b.status !== 'NO SHOW'
  );

  const tabs = [
    { id: 'arrivals', label: 'Expected Arrivals', count: arrivals.length },
    { id: 'inhouse', label: 'In-House Guests', count: inHouse.length },
    { id: 'departures', label: 'Departures Today', count: departures.length },
    { id: 'all', label: 'All Operations', count: bookings.length }
  ];

  let currentList = activeTab === 'arrivals' ? arrivals :
                    activeTab === 'inhouse' ? inHouse :
                    activeTab === 'departures' ? departures : bookings;

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    currentList = currentList.filter(b =>
      b.guest?.toLowerCase().includes(q) ||
      b.id?.toLowerCase().includes(q) ||
      b.code?.toLowerCase().includes(q) ||
      b.roomNumber?.includes(q) ||
      b.phone?.includes(q)
    );
  }

  const availableRooms = rooms.filter(r => r.status === 'Available').length;

  return (
    <div className="space-y-6 pb-12">
      {/* Front Desk Header Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500">Expected Arrivals</span>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">{arrivals.length}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500">Currently In-House</span>
            <div className="text-2xl font-extrabold text-lime-700 mt-1">{inHouse.length}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-lime-50 text-lime-700 flex items-center justify-center">
            <Key className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500">Departures Today</span>
            <div className="text-2xl font-extrabold text-blue-600 mt-1">{departures.length}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <LogOut className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500">Available Rooms</span>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">{availableRooms}</div>
          </div>
          <Button variant="primary" size="sm" onClick={onOpenNewBooking}>
            <Plus className="w-3.5 h-3.5 mr-1" />
            Walk-In
          </Button>
        </div>
      </div>

      {/* Front Desk Management Card */}
      <Card
        title="Front Desk Reception & Key Encoder Desk"
        subtitle="Manage live guest arrivals, ID scans, RFID key card encoding, and folio settlement"
        action={
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search guest or room..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 w-52"
              />
            </div>
            <Tabs
              tabs={tabs}
              activeTab={activeTab}
              onChange={setActiveTab}
              size="sm"
            />
          </div>
        }
      >
        {currentList.length === 0 ? (
          <div className="py-10 text-center text-slate-400 text-sm">
            <UserCheck className="w-10 h-10 mx-auto mb-3 text-slate-200" />
            <p className="font-semibold">
              {activeTab === 'arrivals' ? 'No expected arrivals' :
               activeTab === 'inhouse' ? 'No guests currently checked in' :
               activeTab === 'departures' ? 'No departures today' : 'No bookings found'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {currentList.map((b) => (
              <div
                key={b.id}
                className="p-5 bg-white hover:bg-slate-50/60 rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-card transition-all space-y-3 relative group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-slate-900 text-sm truncate">{b.guest}</h4>
                      {b.vip && <Badge variant="VIP GUEST" size="xs">VIP</Badge>}
                    </div>
                    <p className="text-xs text-slate-400 font-medium whitespace-nowrap truncate">{publicBookingId(b)} • {b.source}</p>
                  </div>
                  <Badge variant={b.status} className="shrink-0">{b.status}</Badge>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span className="text-slate-400">Assigned Room:</span>
                    <span className="font-bold text-slate-900">
                      {b.roomNumber && b.roomNumber !== 'Unassigned' ? `Room ${b.roomNumber}` : 'Unassigned'} ({b.roomType || 'Room'})
                    </span>
                  </div>
                  {b.hotelName && (
                    <div className="flex justify-between text-slate-600">
                      <span className="text-slate-400">Hotel:</span>
                      <span className="font-semibold text-slate-800 truncate ml-2">{b.hotelName}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span className="text-slate-400">Stay Duration:</span>
                    <span>{b.checkIn} → {b.checkOut} ({b.nights}N)</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span className="text-slate-400">Billing:</span>
                    <span className="font-bold text-slate-900">₹{b.amount?.toLocaleString('en-IN')} ({b.paymentStatus})</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      if (b.status === 'CHECKED IN') onCheckOut && onCheckOut(b);
                      else onOpenCheckIn && onOpenCheckIn(b);
                    }}
                  >
                    {b.status === 'EXPECTED' ? 'Check-In Guest' :
                     b.status === 'CHECKED IN' ? 'Check out' : 'View Details'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onSelectBooking && onSelectBooking(b)}
                  >
                    Folio
                  </Button>
                </div>
                <ContactActions
                  name={b.guest}
                  phone={b.phone}
                  email={b.email}
                  hotelName={b.hotelName}
                  checkIn={b.checkIn}
                  checkOut={b.checkOut}
                  bookingId={publicBookingId(b)}
                  roomType={b.roomType}
                  showLabels
                  actions={['whatsapp', 'email', 'call']}
                />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
