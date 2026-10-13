import React, { useEffect, useState } from 'react';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Building2, Save, Check, Mail, Key, Server, Send, AlertCircle, CheckCircle2, ExternalLink, RefreshCw } from 'lucide-react';
import { api } from '../api/client';

export function SettingsPage({ hotel = {}, onSaveSettings }) {
  const [formData, setFormData] = useState({
    name: hotel.name || "Grand Horizon Hotel & Suites",
    address: hotel.address || "42 Marina Boulevard, Goa / Mumbai, India",
    phone: hotel.phone || "+91 98765 43210",
    email: hotel.email || "reservations@grandhorizon.com",
    taxRate: hotel.taxRate || 12,
    currency: hotel.currency || "₹",
    totalRooms: hotel.totalRooms || 120,
    checkInTime: hotel.checkInTime || "14:00",
    checkOutTime: hotel.checkOutTime || "11:00",
    smtp: {
      service: hotel.smtp?.service || "gmail",
      host: hotel.smtp?.host || "smtp.gmail.com",
      port: hotel.smtp?.port || 465,
      secure: hotel.smtp?.secure ?? true,
      user: hotel.smtp?.user || "",
      pass: hotel.smtp?.pass || "",
      from: hotel.smtp?.from || ""
    }
  });

  const [saved, setSaved] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [isTestingSmtp, setIsTestingSmtp] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState(null);

  useEffect(() => {
    if (!hotel || Object.keys(hotel).length === 0) return;
    setFormData(prev => ({
      ...prev,
      name: hotel.name || prev.name,
      address: hotel.address || prev.address,
      phone: hotel.phone || prev.phone,
      email: hotel.email || prev.email,
      taxRate: hotel.taxRate || prev.taxRate,
      currency: hotel.currency || prev.currency,
      totalRooms: hotel.totalRooms || prev.totalRooms,
      checkInTime: hotel.checkInTime || prev.checkInTime,
      checkOutTime: hotel.checkOutTime || prev.checkOutTime,
      smtp: {
        service: hotel.smtp?.service || prev.smtp?.service || "gmail",
        host: hotel.smtp?.host || prev.smtp?.host || "smtp.gmail.com",
        port: hotel.smtp?.port || prev.smtp?.port || 465,
        secure: hotel.smtp?.secure ?? prev.smtp?.secure ?? true,
        user: hotel.smtp?.user || prev.smtp?.user || "",
        pass: hotel.smtp?.pass || prev.smtp?.pass || "",
        from: hotel.smtp?.from || prev.smtp?.from || ""
      }
    }));
  }, [hotel]);

  const handleTestSmtp = async () => {
    setIsTestingSmtp(true);
    setSmtpTestResult(null);
    try {
      const recipient = (testEmail || formData.smtp?.user || formData.email || '').trim();
      const res = await api.testSmtp({
        testEmail: recipient,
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

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSaveSettings) onSaveSettings(formData);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6 pb-12 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Hotel Master Settings & Preferences</h2>
          <p className="text-xs text-slate-500">Configure property details, tax/GST rates, base currency, and front-desk policy hours</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {Array.isArray(hotel.hotels) && hotel.hotels.length > 0 && (
          <Card title="Live BookStayo Properties">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {hotel.hotels.map((property) => (
                <div key={property.hotelId || property.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="text-sm font-bold text-slate-900">{property.name}</div>
                  <div className="text-[11px] text-slate-500 mt-1">{property.address || 'Address not listed'}</div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {(property.roomTypes || []).length} room types
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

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

        {/* 4. SMTP / Email Dispatch Settings (Gmail & App Passwords) */}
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
                  placeholder={formData.smtp?.service === 'gmail' ? 'abcd efgh ijkl mnop' : '••••••••••••'}
                  value={formData.smtp?.pass || ''}
                  onChange={e => setFormData(prev => ({
                    ...prev,
                    smtp: { ...prev.smtp, pass: e.target.value }
                  }))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-mono tracking-wider"
                />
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

            {/* Test Connection Box */}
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

        <div className="flex items-center justify-between pt-2">
          {saved ? (
            <span className="text-xs font-bold text-emerald-600 flex items-center gap-1.5">
              <Check className="w-4 h-4" /> Settings updated successfully!
            </span>
          ) : <div />}

          <Button type="submit" variant="primary" icon={Save}>
            Save All Settings
          </Button>
        </div>
      </form>
    </div>
  );
}
