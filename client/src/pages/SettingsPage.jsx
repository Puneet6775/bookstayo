import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Search, Building2, Save, Check, Mail, Key, Server, Send, AlertCircle, CheckCircle2, ExternalLink, RefreshCw } from 'lucide-react';
import { api } from '../api/client';

const EMPTY_FORM = {
  name: '',
  address: '',
  phone: '',
  email: '',
  taxRate: 12,
  currency: '₹',
  totalRooms: 0,
  checkInTime: '14:00',
  checkOutTime: '11:00',
  smtp: {
    service: 'gmail',
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    user: '',
    pass: '',
    from: '',
    hasPassword: false
  }
};

function propertyPlace(property) {
  return property.city || property.site?.destination || property.address || 'Address not listed';
}

function propertyMeta(property) {
  const rooms = Array.isArray(property.roomTypes) ? property.roomTypes.length : 0;
  const listed = Number(property.listedTotalRooms) || 0;
  const count = rooms || listed;
  const roomsLabel = count ? `${count} room${count === 1 ? '' : 's'}` : 'No rooms listed';
  return `${propertyPlace(property)} · ${roomsLabel}`;
}

function formFromSettings(settings, property) {
  const smtp = settings.smtp || {};
  return {
    name: settings.name || property.name || '',
    address: settings.address || property.address || '',
    phone: settings.phone || property.phone || '',
    email: settings.email || property.email || '',
    taxRate: settings.taxRate ?? property.taxRate ?? 12,
    currency: settings.currency || property.currency || '₹',
    totalRooms: settings.totalRooms ?? property.listedTotalRooms ?? (Array.isArray(property.roomTypes) ? property.roomTypes.length : 0),
    checkInTime: settings.checkInTime || property.checkInTime || '14:00',
    checkOutTime: settings.checkOutTime || property.checkOutTime || '11:00',
    smtp: {
      service: smtp.service || 'gmail',
      host: smtp.host || 'smtp.gmail.com',
      port: smtp.port || 465,
      secure: smtp.secure ?? true,
      user: smtp.user || '',
      pass: '',
      from: smtp.from || '',
      hasPassword: Boolean(smtp.hasPassword)
    }
  };
}

function settingsPayload(formData) {
  const smtp = {
    service: formData.smtp?.service || '',
    host: formData.smtp?.host || '',
    port: Number(formData.smtp?.port) || 465,
    secure: Boolean(formData.smtp?.secure),
    user: formData.smtp?.user || '',
    from: formData.smtp?.from || ''
  };
  if (String(formData.smtp?.pass || '').trim()) smtp.pass = formData.smtp.pass;
  return {
    name: formData.name,
    address: formData.address,
    phone: formData.phone,
    email: formData.email,
    taxRate: Number(formData.taxRate) || 0,
    currency: formData.currency,
    totalRooms: Number(formData.totalRooms) || 0,
    checkInTime: formData.checkInTime,
    checkOutTime: formData.checkOutTime,
    smtp
  };
}

export function SettingsPage({ hotels = [], onSaveSettings }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [selected, setSelected] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [loadingHotel, setLoadingHotel] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saved, setSaved] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [isTestingSmtp, setIsTestingSmtp] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState(null);
  const boxRef = useRef(null);
  const requestRef = useRef(0);

  const properties = Array.isArray(hotels) ? hotels : [];
  const trimmedQuery = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!trimmedQuery) return [];
    return properties.filter((property) => (
      String(property.name || '').toLowerCase().includes(trimmedQuery) ||
      String(property.city || property.site?.destination || '').toLowerCase().includes(trimmedQuery)
    ));
  }, [properties, trimmedQuery]);
  const visibleMatches = matches.slice(0, 8);

  useEffect(() => {
    const onPointer = (event) => {
      if (!boxRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, []);

  useEffect(() => {
    setHighlight(0);
  }, [trimmedQuery]);

  const chooseProperty = async (property) => {
    const ticket = ++requestRef.current;
    setQuery(property.name || '');
    setOpen(false);
    setSelected(property);
    setSaved(false);
    setLoadError('');
    setSmtpTestResult(null);
    setLoadingHotel(true);
    try {
      const settings = await api.getHotelSettings(property.hotelId || property.id);
      if (ticket !== requestRef.current) return;
      setFormData(formFromSettings(settings, property));
    } catch (err) {
      if (ticket !== requestRef.current) return;
      setFormData(formFromSettings(property, property));
      setLoadError(err.message || 'Showing the saved property details. Email settings could not be loaded.');
    } finally {
      if (ticket === requestRef.current) setLoadingHotel(false);
    }
  };

  const handleTestSmtp = async () => {
    setIsTestingSmtp(true);
    setSmtpTestResult(null);
    try {
      const recipient = (testEmail || formData.smtp?.user || formData.email || '').trim();
      const res = await api.testSmtp({
        testEmail: recipient,
        hotelId: selected?.hotelId || selected?.id,
        smtpConfig: formData.smtp
      });
      setSmtpTestResult({
        success: true,
        message: res.message || 'SMTP connected & test email delivered successfully!',
        previewUrl: res.previewUrl,
        details: res.details
      });
    } catch (err) {
      setSmtpTestResult({
        success: false,
        message: err.message || 'Failed to verify SMTP credentials'
      });
    } finally {
      setIsTestingSmtp(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const hotelId = selected?.hotelId || selected?.id;
    if (!hotelId || !onSaveSettings) return;
    setSaving(true);
    setLoadError('');
    try {
      await onSaveSettings({ hotelId, data: settingsPayload(formData) });
      setFormData((prev) => ({
        ...prev,
        smtp: {
          ...prev.smtp,
          pass: '',
          hasPassword: Boolean(prev.smtp?.hasPassword || String(prev.smtp?.pass || '').trim())
        }
      }));
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setLoadError(err.message || 'Could not save these settings');
    } finally {
      setSaving(false);
    }
  };

  const onSearchKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setHighlight((index) => Math.min(index + 1, Math.max(visibleMatches.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && open && visibleMatches[highlight]) {
      event.preventDefault();
      chooseProperty(visibleMatches[highlight]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 max-w-4xl">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Hotel Master Settings & Preferences</h2>
        <p className="text-xs text-slate-500">Search a BookStayo property, then edit its profile, tax, currency, and email settings</p>
      </div>

      <Card className="relative z-30" title="Live BookStayo Properties" subtitle="Search by property name, then choose the hotel you want to edit">
        <div ref={boxRef} className="relative">
          <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="property-settings-search">
            Search property
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              id="property-settings-search"
              type="text"
              role="combobox"
              aria-expanded={open}
              aria-controls="property-settings-results"
              aria-autocomplete="list"
              autoComplete="off"
              placeholder="Search a property by name"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={onSearchKeyDown}
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
            />
          </div>

          {open && (
            <div
              id="property-settings-results"
              role="listbox"
              className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
            >
              {!trimmedQuery ? (
                <p className="px-3 py-3 text-xs text-slate-500">Type a property name to see matches.</p>
              ) : visibleMatches.length === 0 ? (
                <p className="px-3 py-3 text-xs text-slate-500">No properties match “{query.trim()}”.</p>
              ) : (
                <ul className="max-h-72 overflow-auto py-1">
                  {visibleMatches.map((property, index) => (
                    <li key={property.hotelId || property.id || property.name}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected && Number(selected.hotelId || selected.id) === Number(property.hotelId || property.id)}
                        onMouseEnter={() => setHighlight(index)}
                        onClick={() => chooseProperty(property)}
                        className={`flex w-full items-start gap-2 px-3 py-2 text-left ${index === highlight ? 'bg-lime-50' : 'bg-white hover:bg-slate-50'}`}
                      >
                        <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-slate-900">{property.name}</span>
                          <span className="block text-[11px] text-slate-500">{propertyMeta(property)} · ID {property.hotelId || property.id}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                  {matches.length > visibleMatches.length && (
                    <li className="px-3 py-2 text-[11px] text-slate-400">
                      Showing {visibleMatches.length} of {matches.length}. Type more of the name.
                    </li>
                  )}
                </ul>
              )}
            </div>
          )}
        </div>

        {selected && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-lime-200 bg-lime-50 px-3 py-2">
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">Editing {selected.name}</div>
              <div className="text-[11px] text-slate-500">{propertyMeta(selected)}</div>
            </div>
            {loadingHotel && <span className="text-[11px] font-bold text-slate-500">Loading settings…</span>}
          </div>
        )}
      </Card>

      {!selected && (
        <p className="text-sm text-slate-500">Choose a property to edit its profile, contact details, currency, tax, and email settings.</p>
      )}

      {selected && (
      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset disabled={loadingHotel || saving} className="space-y-6 disabled:opacity-70">
        <Card title="Hotel Profile & Contact Information">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Hotel / Property Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Official Reservation Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={e => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Reception Phone Line</label>
              <input
                type="text"
                value={formData.phone}
                onChange={e => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Property Address</label>
              <input
                type="text"
                value={formData.address}
                onChange={e => setFormData({ ...formData, address: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
              />
            </div>
          </div>
        </Card>

        <Card title="Financial, Currency & Tax Settings">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Currency Symbol</label>
              <input
                type="text"
                value={formData.currency}
                onChange={e => setFormData({ ...formData, currency: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-extrabold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Goods & Services Tax (GST %)</label>
              <input
                type="number"
                value={formData.taxRate}
                onChange={e => setFormData({ ...formData, taxRate: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Total Room Inventory</label>
              <input
                type="number"
                value={formData.totalRooms}
                onChange={e => setFormData({ ...formData, totalRooms: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>
          </div>
        </Card>

        <Card title="Standard Check-in & Checkout Policies">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Standard Check-In Time</label>
              <input
                type="time"
                value={formData.checkInTime}
                onChange={e => setFormData({ ...formData, checkInTime: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Standard Check-Out Time</label>
              <input
                type="time"
                value={formData.checkOutTime}
                onChange={e => setFormData({ ...formData, checkOutTime: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
              />
            </div>
          </div>
        </Card>

        <Card title="Email Dispatch & SMTP Configuration (Gmail & App Password)">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div>
                <div className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-sky-600" />
                  Email Dispatch Provider
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Used for sharing quotation proposals, tax invoices, and booking confirmations to guests
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({
                    ...prev,
                    smtp: { ...prev.smtp, service: 'gmail', host: 'smtp.gmail.com', port: 465, secure: true }
                  }))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    (formData.smtp?.service === 'gmail' || formData.smtp?.host?.includes('gmail'))
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Gmail (App Password)
                </button>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({
                    ...prev,
                    smtp: { ...prev.smtp, service: '', host: prev.smtp?.host === 'smtp.gmail.com' ? 'smtp.office365.com' : prev.smtp?.host, port: 587, secure: false }
                  }))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    (formData.smtp?.service !== 'gmail' && !formData.smtp?.host?.includes('gmail'))
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Custom SMTP
                </button>
              </div>
            </div>

            {formData.smtp?.service === 'gmail' || formData.smtp?.host?.includes('gmail') ? (
              <div className="p-3 bg-rose-50/70 border border-rose-200/60 rounded-xl space-y-2">
                <div className="text-xs font-bold text-rose-950 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-rose-600" />
                  How to setup a Gmail 16-Character App Password:
                </div>
                <ol className="text-[11px] text-rose-800 list-decimal list-inside space-y-1">
                  <li>Enable <strong>2-Step Verification</strong> in your Google Account security settings.</li>
                  <li>Visit <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="underline font-bold text-rose-950 inline-flex items-center gap-0.5">myaccount.google.com/apppasswords <ExternalLink className="w-2.5 h-2.5" /></a>.</li>
                  <li>Select app name (e.g. <em>StayFlow CRM</em>) and click Generate.</li>
                  <li>Paste the 16-character code below (spaces will be stripped automatically).</li>
                </ol>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {formData.smtp?.service === 'gmail' || formData.smtp?.host?.includes('gmail') ? 'Gmail Address (Username)' : 'SMTP Username / Account'}
                </label>
                <input
                  type="email"
                  placeholder="hotelreservations@gmail.com"
                  value={formData.smtp?.user || ''}
                  onChange={e => setFormData(prev => ({
                    ...prev,
                    smtp: { ...prev.smtp, user: e.target.value }
                  }))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {formData.smtp?.service === 'gmail' || formData.smtp?.host?.includes('gmail') ? 'Google App Password (16 chars)' : 'SMTP Password / API Key'}
                </label>
                <input
                  type="password"
                  placeholder={formData.smtp?.hasPassword ? 'Saved password stays unless you type a new one' : (formData.smtp?.service === 'gmail' ? 'abcd efgh ijkl mnop' : '••••••••••••')}
                  value={formData.smtp?.pass || ''}
                  onChange={e => setFormData(prev => ({
                    ...prev,
                    smtp: { ...prev.smtp, pass: e.target.value }
                  }))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-mono tracking-wider"
                />
                {formData.smtp?.hasPassword && !formData.smtp?.pass && (
                  <p className="mt-1 text-[11px] text-slate-500">An app password is already saved for this property.</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Sender "From" Header (Display Name)</label>
                <input
                  type="text"
                  placeholder={`"${formData.name || 'Hotel Reservations'}" <${formData.smtp?.user || formData.email || 'reservations@hotel.com'}>`}
                  value={formData.smtp?.from || ''}
                  onChange={e => setFormData(prev => ({
                    ...prev,
                    smtp: { ...prev.smtp, from: e.target.value }
                  }))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                />
              </div>

              {formData.smtp?.service !== 'gmail' && !formData.smtp?.host?.includes('gmail') ? (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">SMTP Host</label>
                    <input
                      type="text"
                      placeholder="smtp.office365.com / smtp.sendgrid.net"
                      value={formData.smtp?.host || ''}
                      onChange={e => setFormData(prev => ({
                        ...prev,
                        smtp: { ...prev.smtp, host: e.target.value }
                      }))}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Port</label>
                      <input
                        type="number"
                        placeholder="587"
                        value={formData.smtp?.port || 587}
                        onChange={e => setFormData(prev => ({
                          ...prev,
                          smtp: { ...prev.smtp, port: Number(e.target.value) }
                        }))}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
                      />
                    </div>
                    <div className="flex items-center pt-5">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={Boolean(formData.smtp?.secure)}
                          onChange={e => setFormData(prev => ({
                            ...prev,
                            smtp: { ...prev.smtp, secure: e.target.checked }
                          }))}
                          className="rounded border-slate-300 text-lime-600 focus:ring-lime-500"
                        />
                        SSL / TLS (Port 465)
                      </label>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 bg-slate-50/80 -mx-4 -mb-4 p-4 rounded-b-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-slate-600" />
                  Test SMTP Connection & Dispatch
                </span>
                <span className="text-[11px] text-slate-500">
                  Verifies host/port and dispatches a test email
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  placeholder="Enter recipient email for test message (e.g. your email)"
                  value={testEmail}
                  onChange={e => setTestEmail(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleTestSmtp}
                  disabled={isTestingSmtp || (!formData.smtp?.user && !formData.smtp?.host)}
                  icon={isTestingSmtp ? RefreshCw : Send}
                >
                  {isTestingSmtp ? 'Testing Connection...' : 'Send Test Email'}
                </Button>
              </div>

              {smtpTestResult && (
                <div className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                  smtpTestResult.success
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                  {smtpTestResult.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <div className="font-bold">{smtpTestResult.message}</div>
                    {smtpTestResult.previewUrl && (
                      <div className="text-[11px]">
                        Preview dispatched email: <a href={smtpTestResult.previewUrl} target="_blank" rel="noopener noreferrer" className="underline font-bold">Open Test Preview</a>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card>
        </fieldset>

        <div className="flex items-center justify-between gap-3 pt-2">
          {saved ? (
            <span className="text-xs font-bold text-emerald-600 flex items-center gap-1.5">
              <Check className="w-4 h-4" /> Settings saved for {selected.name}
            </span>
          ) : loadError ? (
            <span className="text-xs font-bold text-rose-600 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" /> {loadError}
            </span>
          ) : <div />}

          <Button type="submit" variant="primary" icon={Save} disabled={loadingHotel || saving}>
            {saving ? 'Saving…' : 'Save settings'}
          </Button>
        </div>
      </form>
      )}
    </div>
  );
}
