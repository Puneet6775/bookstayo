import React, { useEffect, useState } from 'react';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Building2, Save, Check } from 'lucide-react';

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
    checkOutTime: hotel.checkOutTime || "11:00"
  });

  const [saved, setSaved] = useState(false);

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
      checkOutTime: hotel.checkOutTime || prev.checkOutTime
    }));
  }, [hotel]);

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
