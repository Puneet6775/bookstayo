import React, { useEffect, useState } from 'react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Tabs } from '../components/common/Tabs';
import { Modal } from '../components/common/Modal';
import { Search, Phone, Mail, Award, User, ShieldCheck, Calendar, Sparkles, X } from 'lucide-react';
import { ContactActions } from '../components/common/ContactActions';
import { api } from '../api/client';
import { showToast } from '../components/common/Toast';

export function GuestsPage({
  guests = [],
  onSelectGuest,
  onNewBookingForGuest
}) {
  const [filterTier, setFilterTier] = useState('ALL');
  const [search, setSearch] = useState('');
  const [activeGuestModal, setActiveGuestModal] = useState(null);
  const [guestProofs, setGuestProofs] = useState([]);
  const [guestDocuments, setGuestDocuments] = useState([]);

  useEffect(() => {
    if (!activeGuestModal?.id) { setGuestProofs([]); setGuestDocuments([]); return; }
    let cancel = false;
    api.guestIdProofs(activeGuestModal.id).then((result) => {
      if (cancel) return;
      setGuestProofs(result.proofs || []);
      setGuestDocuments(result.documents || []);
    }).catch(() => { if (!cancel) { setGuestProofs([]); setGuestDocuments([]); } });
    return () => { cancel = true; };
  }, [activeGuestModal?.id]);

  const tiers = [
    { id: 'ALL', label: 'All Guests', count: guests.length },
    { id: 'VIP GUEST', label: 'VIP Guests', count: guests.filter(g => g.vip || g.tier === 'VIP GUEST').length },
    { id: 'RETURNING', label: 'Returning', count: guests.filter(g => g.tier === 'RETURNING').length },
    { id: 'CORPORATE', label: 'Corporate', count: guests.filter(g => g.tier === 'CORPORATE').length },
  ];

  const filtered = guests.filter(g => {
    if (filterTier !== 'ALL') {
      if (filterTier === 'VIP GUEST' && !g.vip && g.tier !== 'VIP GUEST') return false;
      if (filterTier === 'RETURNING' && g.tier !== 'RETURNING') return false;
      if (filterTier === 'CORPORATE' && g.tier !== 'CORPORATE') return false;
    }
    if (search) {
      const q = search.toLowerCase();
      return (
        String(g.name || '').toLowerCase().includes(q) ||
        String(g.phone || '').toLowerCase().includes(q) ||
        String(g.email || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleOpenGuest = (guest) => {
    setActiveGuestModal(guest);
    if (onSelectGuest) onSelectGuest(guest);
  };

  return (
    <div className="space-y-6 pb-12 text-left">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Guest Profiles & CRM Directory</span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-lime-100 text-lime-800 border border-lime-300">
              {guests.length} Profiles
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Track guest lifetime stays, spending, VIP tiers, identity verification, and preferences
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="p-4 bg-white rounded-2xl border border-slate-100 shadow-subtle flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search guest by name, phone, email..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 w-full"
          />
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <Tabs
            tabs={tiers}
            activeTab={filterTier}
            onChange={setFilterTier}
            size="sm"
          />
        </div>
      </div>

      {/* Guest Profile Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {filtered.map((guest) => (
          <div
            key={guest.id}
            className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-card hover:border-slate-300 transition-all space-y-4 flex flex-col justify-between"
          >
            <div className="space-y-4">
              {/* Guest Header */}
              <div
                onClick={() => handleOpenGuest(guest)}
                className="flex items-start justify-between cursor-pointer group"
                title="Click to view full guest profile"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#84cc16] text-white flex items-center justify-center font-bold text-sm shadow-sm group-hover:scale-105 transition-transform">
                    {String(guest.name || 'G').split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900 text-sm group-hover:text-lime-700 transition-colors">
                        {guest.name}
                      </h3>
                    </div>
                    <div className="text-[11px] text-slate-400 font-medium">{guest.id} • {guest.nationality || 'Nationality not recorded'}</div>
                  </div>
                </div>
                <Badge variant={guest.tier || 'REGULAR'}>{guest.tier || 'Regular'}</Badge>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-xl text-center">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Stays</span>
                  <div className="text-sm font-extrabold text-slate-900 mt-0.5">{guest.totalStays ?? '—'}</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Total Spent</span>
                  <div className="text-sm font-extrabold text-slate-900 mt-0.5">₹{Number(guest.totalSpent || 0).toLocaleString('en-IN')}</div>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">Points</span>
                  <div className="text-sm font-extrabold text-lime-700 mt-0.5">{guest.loyaltyPoints ?? '—'}</div>
                </div>
              </div>

              {/* Contact & ID Info */}
              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{guest.phone || 'No phone'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{guest.email || 'No email'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate text-[11px] text-slate-500 font-semibold">{guest.idDoc || 'ID document not recorded'}</span>
                </div>
              </div>

              <ContactActions
                name={guest.name}
                phone={guest.phone}
                email={guest.email}
                showLabels
                actions={['whatsapp', 'email', 'call']}
              />

              {/* Preferences */}
              {guest.preferences && (
                <div className="p-2.5 bg-lime-50/50 rounded-xl border border-lime-100 text-[11px] text-lime-900 font-medium">
                  💡 <span className="font-bold">Preferences:</span> {guest.preferences}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleOpenGuest(guest)}
                className="flex-1 py-1.5 px-3 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
              >
                View Profile
              </button>
              <Button
                variant="primary"
                size="sm"
                className="flex-1"
                onClick={() => onNewBookingForGuest && onNewBookingForGuest(guest)}
              >
                + Book Stay
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Guest Profile Modal */}
      {activeGuestModal && (
        <Modal
          isOpen={!!activeGuestModal}
          onClose={() => setActiveGuestModal(null)}
          title="Guest CRM Profile"
          size="md"
        >
          <div className="space-y-5 text-left">
            {/* Header banner */}
            <div className="flex items-center justify-between p-4 bg-lime-50/70 border border-lime-200/80 rounded-2xl">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-[#84cc16] text-white flex items-center justify-center font-black text-lg shadow-sm">
                  {String(activeGuestModal.name || 'G').split(' ').map(n => n[0]).join('')}
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">{activeGuestModal.name}</h3>
                  <p className="text-xs text-slate-500 font-medium">
                    ID: {activeGuestModal.id} • {activeGuestModal.nationality || 'Nationality not recorded'}
                  </p>
                </div>
              </div>
              <Badge variant={activeGuestModal.tier || 'REGULAR'} size="md">
                {activeGuestModal.tier || 'Regular'}
              </Badge>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-center">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Total Stays</span>
                <div className="text-base font-black text-slate-900 mt-0.5">{activeGuestModal.totalStays ?? '—'} stays</div>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Lifetime Spent</span>
                <div className="text-base font-black text-slate-900 mt-0.5">₹{Number(activeGuestModal.totalSpent || 0).toLocaleString('en-IN')}</div>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Loyalty Points</span>
                <div className="text-base font-black text-lime-700 mt-0.5">{activeGuestModal.loyaltyPoints ?? '—'} pts</div>
              </div>
            </div>

            {/* Identity & KYC Verification */}
            <div className="p-3.5 bg-emerald-50/60 border border-emerald-200 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <div>
                  <div className="text-xs font-bold text-slate-800">Identity Document</div>
                  <div className="text-[11px] text-slate-600">{activeGuestModal.idDoc || 'Not recorded'}</div>
                </div>
              </div>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 text-slate-600">
                {guestProofs.length || guestDocuments.length || activeGuestModal.idDoc ? 'ON FILE' : 'NOT ON FILE'}
              </span>
            </div>
            {guestDocuments.length > 0 && (
              <ul className="space-y-1 px-1">
                {guestDocuments.map((document) => (
                  <li key={`${document.kind}-${document.number}`} className="text-sm text-slate-800">
                    <span className="font-semibold">{document.kind}</span> · {document.number}
                    <span className="text-[11px] text-slate-500"> · On the guest profile</span>
                  </li>
                ))}
              </ul>
            )}
            {guestProofs.length > 0 && (
              <ul className="space-y-1 px-1">
                {guestProofs.map((proof) => (
                  <li key={proof.id}>
                    <button type="button" className="text-sm font-semibold text-lime-700" onClick={() => api.openIdProof(proof.id).catch((error) => showToast.error(error.message))}>
                      {proof.kind} · {proof.fileName}
                    </button>
                    <span className="text-[11px] text-slate-500"> · {proof.source === 'profile' ? 'From the guest profile' : 'Uploaded at the hotel'}</span>
                  </li>
                ))}
              </ul>
            )}

            {/* Contact Details */}
            <div className="space-y-2 p-3.5 bg-slate-50 rounded-2xl border border-slate-100 text-xs">
              <div className="text-[11px] font-bold uppercase text-slate-400 mb-1">Direct Contacts</div>
              <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">Phone Number:</span>
                <span className="font-bold text-slate-800">{activeGuestModal.phone || 'N/A'}</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-slate-500">Email Address:</span>
                <span className="font-bold text-slate-800">{activeGuestModal.email || 'N/A'}</span>
              </div>
            </div>

            {/* Stay Preferences */}
            <div className="p-3.5 bg-amber-50/60 border border-amber-200/80 rounded-2xl text-xs space-y-1">
              <div className="text-[11px] font-bold uppercase text-amber-800">Guest Stay Preferences & Notes</div>
              <p className="text-slate-700 font-medium">
                {activeGuestModal.preferences || activeGuestModal.notes || 'No preferences or notes recorded.'}
              </p>
            </div>

            {/* Quick Actions */}
            <div className="space-y-3 pt-2">
              <ContactActions
                name={activeGuestModal.name}
                phone={activeGuestModal.phone}
                email={activeGuestModal.email}
                showLabels
                actions={['whatsapp', 'email', 'call']}
              />

              <div className="flex items-center gap-3 pt-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setActiveGuestModal(null)}
                >
                  Close
                </Button>
                <Button
                  variant="primary"
                  className="flex-1"
                  onClick={() => {
                    const g = activeGuestModal;
                    setActiveGuestModal(null);
                    if (onNewBookingForGuest) onNewBookingForGuest(g);
                  }}
                >
                  + Book New Stay For Guest
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
