import React, { useEffect, useMemo, useState } from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { ContactActions } from '../components/common/ContactActions';
import { MessageSquare, Send, Search, Mail, Phone, ArrowLeft } from 'lucide-react';
import {
  canEmail,
  canMessage,
  openCall,
  openEmail,
  openSms,
  openWhatsApp,
  stayMessage
} from '../utils/contact';

function WhatsAppGlyph({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M20.52 3.48A11.76 11.76 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.3-1.65a11.86 11.86 0 0 0 5.76 1.47h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.44ZM12.07 21.15h-.01a9.86 9.86 0 0 1-5.02-1.38l-.36-.21-3.74.98 1-3.64-.24-.37a9.84 9.84 0 0 1-1.51-5.26c0-5.44 4.43-9.87 9.88-9.87 2.64 0 5.12 1.03 6.98 2.9a9.82 9.82 0 0 1 2.89 6.97c0 5.44-4.43 9.88-9.87 9.88Zm5.41-7.39c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.04-.17-.3-.02-.46.13-.6.13-.13.3-.35.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.8.37-.27.3-1.05 1.02-1.05 2.5s1.07 2.9 1.22 3.1c.15.2 2.11 3.22 5.1 4.51.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z" />
    </svg>
  );
}

function contactKey(item) {
  return item.phone || item.email || item.name || item.id;
}

function buildDirectory({ bookings = [], guests = [], messages = [] }) {
  const map = new Map();

  const upsert = (entry) => {
    const key = contactKey(entry);
    if (!key) return;
    const current = map.get(key) || {};
    map.set(key, {
      ...current,
      ...Object.fromEntries(Object.entries(entry).filter(([, value]) => value != null && value !== '')),
      name: entry.name || current.name
    });
  };

  guests.forEach((guest) => upsert({
    id: guest.id,
    name: guest.name,
    phone: guest.phone,
    email: guest.email,
    source: 'Guest directory'
  }));

  bookings.forEach((booking) => upsert({
    id: booking.guestId || booking.id,
    name: booking.guest,
    phone: booking.phone,
    email: booking.email,
    hotelName: booking.hotelName,
    room: booking.roomNumber,
    roomType: booking.roomType,
    bookingId: booking.code || booking.id,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    status: booking.status,
    source: 'Reservation'
  }));

  messages.forEach((message) => {
    if (!message.phone && !message.email) return;
    const entry = {
      id: message.id,
      name: message.guest,
      phone: message.phone,
      email: message.email,
      room: message.room,
      source: message.channel || 'Inbox'
    };
    const key = contactKey(entry);
    if (!key) return;
    const current = map.get(key) || { unreadIds: [] };
    const unreadIds = new Set(current.unreadIds || []);
    if (message.unread && message.id) unreadIds.add(message.id);
    map.set(key, {
      ...current,
      ...Object.fromEntries(Object.entries(entry).filter(([, value]) => value != null && value !== '')),
      name: entry.name || current.name,
      unread: Boolean(current.unread || message.unread),
      lastText: message.unread ? (message.text || current.lastText || '') : (current.lastText || ''),
      unreadIds: [...unreadIds]
    });
  });

  return Array.from(map.values()).sort((a, b) => {
    const unreadGap = Number(Boolean(b.unread)) - Number(Boolean(a.unread));
    if (unreadGap) return unreadGap;
    return String(a.name || '').localeCompare(String(b.name || ''));
  });
}

const CHANNELS = [
  { id: 'WhatsApp', label: 'WhatsApp', color: 'bg-[#25D366] text-white' },
  { id: 'Email', label: 'Email', color: 'bg-sky-600 text-white' },
  { id: 'SMS', label: 'SMS', color: 'bg-indigo-600 text-white' },
  { id: 'Call', label: 'Call', color: 'bg-slate-800 text-white' }
];

export function CommunicationsPage({
  messages = [],
  bookings = [],
  guests = [],
  onSendMessage,
  onMarkRead,
  focusToken = 0
}) {
  const directory = useMemo(
    () => buildDirectory({ bookings, guests, messages }),
    [bookings, guests, messages]
  );

  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState('');
  const [showThread, setShowThread] = useState(false);
  const directoryRef = React.useRef(directory);
  directoryRef.current = directory;
  const [channel, setChannel] = useState('WhatsApp');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const filtered = directory.filter((item) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return [item.name, item.phone, item.email, item.hotelName, item.bookingId]
      .some((value) => String(value || '').toLowerCase().includes(q));
  });

  const selected = filtered.find((item) => contactKey(item) === selectedKey) || filtered[0] || null;

  useEffect(() => {
    if (!focusToken) return;
    const unread = directoryRef.current.find((item) => item.unread);
    if (!unread) return;
    const key = contactKey(unread);
    setSelectedKey(key);
    setSearch('');
    setShowThread(true);
    requestAnimationFrame(() => {
      document.getElementById(`contact-${key}`)?.scrollIntoView({ block: 'nearest' });
    });
  }, [focusToken]);

  const openContact = (item) => {
    setSelectedKey(contactKey(item));
    setDraft('');
    setShowThread(true);
    if (item.unread && item.unreadIds?.length && onMarkRead) onMarkRead(item.unreadIds);
  };

  const composed = draft.trim() || (selected ? stayMessage({
    name: selected.name,
    hotelName: selected.hotelName,
    checkIn: selected.checkIn,
    checkOut: selected.checkOut,
    bookingId: selected.bookingId,
    roomType: selected.roomType
  }) : '');

  const templates = selected ? [
    {
      title: 'Booking confirmation',
      text: `Dear ${selected.name}, your booking${selected.bookingId ? ` ${selected.bookingId}` : ''} at ${selected.hotelName || 'BookStayo'} is confirmed${selected.checkIn ? ` for ${selected.checkIn} to ${selected.checkOut}` : ''}. We look forward to hosting you.`
    },
    {
      title: 'Pre-arrival check-in',
      text: `Hello ${selected.name}, complete your pre-arrival check-in for ${selected.hotelName || 'your stay'} so we can ready ${selected.roomType || 'your room'} before you arrive.`
    },
    {
      title: 'Payment reminder',
      text: `Dear ${selected.name}, a balance is pending on booking ${selected.bookingId || ''}. Please complete payment at your convenience. Reply here if you need help.`
    },
    {
      title: 'Thank you / review',
      text: `Thank you for staying with BookStayo${selected.hotelName ? ` at ${selected.hotelName}` : ''}. We would love your feedback whenever you have a moment.`
    }
  ] : [];

  const sendOnChannel = async (nextChannel = channel) => {
    if (!selected) return;
    const text = composed;
    if (nextChannel === 'WhatsApp') openWhatsApp({ phone: selected.phone, text });
    if (nextChannel === 'Email') {
      openEmail({
        email: selected.email,
        subject: selected.bookingId
          ? `BookStayo booking ${selected.bookingId}`
          : `BookStayo • ${selected.name || 'Guest'}`,
        body: text
      });
    }
    if (nextChannel === 'SMS') openSms({ phone: selected.phone, text });
    if (nextChannel === 'Call') openCall(selected.phone);

    if (!onSendMessage || nextChannel === 'Call') return;
    setSending(true);
    try {
      await onSendMessage({
        guest: selected.name,
        room: selected.room || selected.roomType || 'Room',
        text,
        channel: nextChannel,
        phone: selected.phone || '',
        email: selected.email || ''
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${showThread ? 'hidden lg:flex' : ''}`}>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Guest Communications</h2>
          <p className="text-xs text-slate-500">Click-to-action WhatsApp, email, call, and SMS using live reservation contacts</p>
        </div>
        <span className="px-3 py-1 text-xs font-bold rounded-full bg-lime-100 text-lime-800">
          {directory.length} contacts
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-4 space-y-4 ${showThread ? 'hidden lg:block' : ''}`}>
          <Card title="Guests & reservations">
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search name, phone, email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 w-full"
              />
            </div>
            {filtered.length === 0 ? (
              <div className="py-8 text-center text-slate-400">
                <MessageSquare className="w-10 h-10 mx-auto mb-2 text-slate-200" />
                <p className="text-sm font-semibold">No contacts yet</p>
                <p className="text-[11px] mt-1">Reservations with a phone or email will appear here.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[calc(100dvh-18rem)] overflow-y-auto custom-scrollbar overscroll-contain pr-1 lg:max-h-[540px]">
                {filtered.map((item) => {
                  const active = selected && contactKey(selected) === contactKey(item);
                  return (
                    <div
                      key={contactKey(item)}
                      id={`contact-${contactKey(item)}`}
                      onClick={() => openContact(item)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        item.unread
                          ? 'bg-rose-50 border-rose-300 ring-1 ring-rose-200'
                          : active
                            ? 'bg-lime-50/80 border-lime-200'
                            : 'bg-slate-50 hover:bg-slate-100/80 border-slate-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-[#84cc16] text-white flex items-center justify-center font-bold text-xs shrink-0">
                            {String(item.name || 'G').split(' ').map((n) => n[0]).join('').slice(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <div className="font-bold text-xs text-slate-900 truncate">{item.name}</div>
                              {item.unread ? (
                                <span className="shrink-0 rounded-full bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">Unread</span>
                              ) : null}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {item.hotelName || item.roomType || item.source || 'Guest'}
                            </div>
                          </div>
                        </div>
                        <ContactActions
                          {...item}
                          size="xs"
                          actions={['whatsapp', 'email']}
                          stopPropagation
                        />
                      </div>
                      <div className="mt-2 pl-10 space-y-0.5 text-[11px] text-slate-500">
                        {item.phone ? <div>{item.phone}</div> : null}
                        {item.email ? <div className="truncate">{item.email}</div> : null}
                        {item.unread && item.lastText ? (
                          <div className="pt-1 text-xs font-semibold text-rose-700 line-clamp-2">{item.lastText}</div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className={`lg:col-span-8 space-y-4 ${showThread ? '' : 'hidden lg:block'}`}>
          <Card>
            <button
              type="button"
              onClick={() => setShowThread(false)}
              className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 lg:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
              All contacts
            </button>
            {!selected ? (
              <div className="py-16 text-center text-slate-400 text-sm">Select a guest to message</div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-extrabold text-slate-900">{selected.name}</h3>
                      {selected.status ? <Badge variant={selected.status}>{selected.status}</Badge> : null}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {[selected.hotelName, selected.roomType, selected.bookingId, selected.checkIn && selected.checkOut ? `${selected.checkIn} → ${selected.checkOut}` : '']
                        .filter(Boolean)
                        .join(' • ') || 'Guest contact'}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-600">
                      {selected.phone ? (
                        <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-slate-400" />{selected.phone}</span>
                      ) : <span className="text-slate-400">No phone on file</span>}
                      {selected.email ? (
                        <span className="inline-flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-slate-400" />{selected.email}</span>
                      ) : <span className="text-slate-400">No email on file</span>}
                    </div>
                  </div>
                  <ContactActions
                    {...selected}
                    message={composed}
                    emailSubject={selected.bookingId ? `BookStayo booking ${selected.bookingId}` : `BookStayo • ${selected.name}`}
                    showLabels
                    actions={['whatsapp', 'email', 'call', 'sms']}
                  />
                </div>

                {selected.unread && selected.lastText ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-rose-700">Unread message</div>
                    <p className="mt-1 text-sm font-medium text-rose-950">{selected.lastText}</p>
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  {CHANNELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setChannel(item.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                        channel === item.id ? item.color : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.title}
                      type="button"
                      onClick={() => setDraft(tpl.text)}
                      className="p-3 text-left bg-slate-50 hover:bg-lime-50 rounded-xl border border-slate-100 transition-colors"
                    >
                      <div className="text-xs font-bold text-slate-800">{tpl.title}</div>
                      <div className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{tpl.text}</div>
                    </button>
                  ))}
                </div>

                <textarea
                  rows={5}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={composed}
                  className="w-full px-4 py-3 text-sm bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[11px] text-slate-400">
                    Opens {channel} on this device with the guest’s number or email from the reservation.
                  </p>
                  <Button
                    variant="primary"
                    icon={channel === 'WhatsApp' ? WhatsAppGlyph : Send}
                    disabled={
                      sending
                      || (channel === 'Email' && !canEmail(selected.email))
                      || (channel !== 'Email' && !canMessage(selected.phone))
                    }
                    onClick={() => sendOnChannel(channel)}
                    className="w-full sm:w-auto"
                  >
                    {channel === 'Call' ? 'Call now' : `Send on ${channel}`}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
