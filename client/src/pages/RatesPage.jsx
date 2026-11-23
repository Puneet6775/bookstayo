import React, { useEffect, useState } from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Select } from '../components/common/Select';
import { Plus, Tag, TrendingUp } from 'lucide-react';

export function RatesPage({
  ratesData = { rates: [], coupons: [] },
  onAddCoupon,
  rooms = [],
  canEditRates = false,
  onSaveRates
}) {
  const rates = ratesData.rates || [];
  const coupons = ratesData.coupons || [];

  const [newCouponCode, setNewCouponCode] = useState('');
  const [newDiscount, setNewDiscount] = useState('15%');
  const [minNights, setMinNights] = useState(2);

  const handleCreateCoupon = (e) => {
    e.preventDefault();
    if (!newCouponCode.trim()) return;
    if (onAddCoupon) {
      onAddCoupon({
        code: newCouponCode.toUpperCase().trim(),
        discount: `${newDiscount} OFF`,
        minNights: Number(minNights),
        maxUses: 100,
        expiry: '2026-12-31'
      });
    }
    setNewCouponCode('');
    setMinNights(2);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Rate Management & Dynamic Yield Pricing</h2>
          <p className="text-xs text-slate-500">Weekday is Monday–Thursday. Weekend is Friday, Saturday, and Sunday. A saved rate shows on the booking site within a minute.</p>
        </div>
      </div>

      <Card
        title="Weekday & Weekend Rates"
        subtitle="Set a separate rate for each room type"
      >
        {rooms.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">Room types appear here once the hotel inventory has loaded.</p>
        ) : (
          <div className="divide-y divide-slate-100 -mx-5">
            {rooms.map((room) => (
              <RateEditor
                key={room.number}
                room={room}
                canEdit={canEditRates}
                onSave={onSaveRates}
              />
            ))}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Dynamic Pricing Rules */}
        <div className="lg:col-span-7">
          <Card
            title="Dynamic Pricing Multipliers & Seasonal Rates"
            subtitle="Automatic rate adjustments based on occupancy and day of week"
          >
            {rates.length === 0 ? (
              <div className="py-10 text-center">
                <TrendingUp className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-400">No rate rules configured yet</p>
                <p className="text-xs text-slate-300 mt-1">Rate rules will appear here once added to MongoDB</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 -mx-5 -my-2">
                {rates.map((r) => (
                  <div key={r.id || r._id} className="p-4 px-5 flex items-center justify-between hover:bg-slate-50/60 transition-colors">
                    <div>
                      <div className="font-bold text-sm text-slate-900">{r.name}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Target: {r.roomType} • Schedule: {r.days}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`text-sm font-extrabold ${r.adjustment?.includes('+') ? 'text-rose-600' :
                          r.adjustment?.includes('-') ? 'text-emerald-600' : 'text-slate-600'
                        }`}>
                        {r.adjustment}
                      </span>
                      <div className="text-[10px] text-slate-400">
                        Rule Status: <span className="text-emerald-600 font-bold">{r.status || 'Active'}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Coupons & Promo Codes */}
        <div className="lg:col-span-5 space-y-6">
          <Card title="Promotional Coupons & Packages">
            <div className="space-y-3">
              {coupons.length === 0 ? (
                <div className="py-6 text-center">
                  <Tag className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-400">No coupons yet. Create one below.</p>
                </div>
              ) : (
                coupons.map((c, idx) => (
                  <div key={c._id || c.code || idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-extrabold text-xs text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                        {c.code}
                      </span>
                      <div className="text-[11px] text-slate-400 mt-1">
                        Min {c.minNights} nights • {c.used}/{c.maxUses} used • Expires {c.expiry}
                      </div>
                    </div>
                    <Badge variant="CLEAN">{c.discount}</Badge>
                  </div>
                ))
              )}

              {/* Add Coupon form */}
              <form onSubmit={handleCreateCoupon} className="pt-3 border-t border-slate-100 space-y-2.5">
                <div className="text-xs font-bold text-slate-700">Create New Promo Code</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="e.g. DIWALI25"
                    value={newCouponCode}
                    onChange={e => setNewCouponCode(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl uppercase font-mono font-bold focus:outline-none focus:ring-2 focus:ring-lime-500/20"
                  />
                  <div className="w-32">
                    <Select
                      size="sm"
                      value={newDiscount}
                      onChange={val => setNewDiscount(val)}
                      options={[
                        { value: "10%", label: "10% OFF" },
                        { value: "15%", label: "15% OFF" },
                        { value: "20%", label: "20% OFF" },
                        { value: "25%", label: "25% OFF" },
                        { value: "30%", label: "30% OFF" }
                      ]}
                    />
                  </div>
                </div>
                <div className="flex gap-2 items-center">
                  <label className="text-xs text-slate-500 font-medium shrink-0">Min Nights:</label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    value={minNights}
                    onChange={e => setMinNights(e.target.value)}
                    className="w-16 px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-lime-500/20"
                  />
                  <Button type="submit" variant="primary" size="sm" className="ml-auto">
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    Create Coupon
                  </Button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function RateEditor({ room, canEdit, onSave }) {
  const [weekday, setWeekday] = useState(room.weekdayRate ?? room.basePrice ?? '');
  const [weekend, setWeekend] = useState(room.weekendRate ?? room.basePrice ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setWeekday(room.weekdayRate ?? room.basePrice ?? '');
    setWeekend(room.weekendRate ?? room.basePrice ?? '');
  }, [room.number, room.weekdayRate, room.weekendRate, room.basePrice]);

  const save = async (event) => {
    event.preventDefault();
    if (!onSave) return;
    setSaving(true);
    setError('');
    try {
      await onSave(room, { weekdayRate: Number(weekday), weekendRate: Number(weekend) });
    } catch (err) {
      setError(err.message || 'Could not save rates');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="px-5 py-3 flex flex-col sm:flex-row sm:items-end gap-3">
      <div className="min-w-0 flex-1">
        <div className="font-bold text-sm text-slate-900 truncate">{room.type}</div>
        <div className="text-[11px] text-slate-400 truncate">{room.hotelName}</div>
      </div>
      <label className="block w-full sm:w-32">
        <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">Weekday</span>
        <input
          type="number"
          min="1"
          step="1"
          required
          disabled={!canEdit}
          value={weekday}
          onChange={(e) => setWeekday(e.target.value)}
          className="mt-1 w-full px-2 py-1.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20"
        />
      </label>
      <label className="block w-full sm:w-32">
        <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">Weekend</span>
        <input
          type="number"
          min="1"
          step="1"
          required
          disabled={!canEdit}
          value={weekend}
          onChange={(e) => setWeekend(e.target.value)}
          className="mt-1 w-full px-2 py-1.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20"
        />
      </label>
      {canEdit && (
        <Button type="submit" variant="primary" size="sm" disabled={saving}>
          {saving ? 'Saving...' : 'Save'}
        </Button>
      )}
      {error && <p className="text-[10px] font-semibold text-rose-600 sm:w-full">{error}</p>}
    </form>
  );
}
