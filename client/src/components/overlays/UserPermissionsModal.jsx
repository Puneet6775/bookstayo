import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import {
  ShieldCheck,
  Building2,
  Key,
  CheckSquare,
  Square,
  Users,
  Crown,
  Briefcase,
  Sparkles,
  Lock
} from 'lucide-react';
import { showToast } from '../common/Toast';

const PERMISSION_GROUPS = [
  {
    name: 'Dashboard & Overview',
    perms: [
      { id: 'dashboard.view', label: 'View Dashboard & KPIs', desc: 'Can access the main operations dashboard' }
    ]
  },
  {
    name: 'Reservations & Bookings',
    perms: [
      { id: 'bookings.view', label: 'View Reservations', desc: 'Can browse bookings and calendar grid' },
      { id: 'bookings.create', label: 'Create Reservations', desc: 'Can create walk-in and direct bookings' },
      { id: 'bookings.edit', label: 'Edit Reservations', desc: 'Can modify dates, guest details, and rooms' },
      { id: 'bookings.cancel', label: 'Cancel Reservations', desc: 'Can cancel reservations and mark check-out' }
    ]
  },
  {
    name: 'Rooms & Operations',
    perms: [
      { id: 'rooms.view', label: 'View Room Inventory', desc: 'Can inspect room availability and occupants' },
      { id: 'rooms.edit', label: 'Update Room Status', desc: 'Can change occupancy status or block rooms' }
    ]
  },
  {
    name: 'Housekeeping & Maintenance',
    perms: [
      { id: 'housekeeping.view', label: 'View Housekeeping Board', desc: 'Can inspect cleaning status' },
      { id: 'housekeeping.edit', label: 'Update Cleanliness', desc: 'Can mark rooms Dirty, Cleaning, or Cleaned' },
      { id: 'maintenance.view', label: 'View Maintenance Tickets', desc: 'Can view reported room issues' },
      { id: 'maintenance.edit', label: 'Manage Maintenance Tickets', desc: 'Can create and resolve tickets' }
    ]
  },
  {
    name: 'Guests & CRM',
    perms: [
      { id: 'guests.view', label: 'View Guests Directory', desc: 'Can view guest profiles and stay histories' },
      { id: 'guests.create', label: 'Register Guests', desc: 'Can create new guest accounts' },
      { id: 'guests.edit', label: 'Edit Guest Profiles', desc: 'Can modify guest preferences and notes' },
      { id: 'leads.view', label: 'View Leads & Sales', desc: 'Can view group enquiries pipeline' },
      { id: 'leads.create', label: 'Create Sales Leads', desc: 'Can capture new event/stay enquiries' },
      { id: 'leads.edit', label: 'Update Sales Leads', desc: 'Can move leads through sales stages' },
      { id: 'communications.view', label: 'View Communications', desc: 'Can read guest chat messages' },
      { id: 'communications.send', label: 'Send Messages', desc: 'Can reply via WhatsApp or SMS' }
    ]
  },
  {
    name: 'Billing & Invoices',
    perms: [
      { id: 'billing.view', label: 'View Billing & Folios', desc: 'Can view invoices and transactions' },
      { id: 'invoices.create', label: 'Create Invoices', desc: 'Can generate new GST tax invoices' },
      { id: 'invoices.edit', label: 'Edit Invoices', desc: 'Can edit line items, rates, taxes, and discounts' },
      { id: 'invoices.pay', label: 'Collect Payments', desc: 'Can settle folios via Cash/Card/Razorpay' }
    ]
  },
  {
    name: 'Quotations & Proposals',
    perms: [
      { id: 'quotations.view', label: 'View Quotations', desc: 'Can browse hotel quotations & proposals' },
      { id: 'quotations.create', label: 'Create Quotations', desc: 'Can create custom proposals with live booking API rates' },
      { id: 'quotations.edit', label: 'Edit Quotations', desc: 'Can fully customize line items, pricing, discounts, taxes & terms' },
      { id: 'quotations.share', label: 'Share Quotations', desc: 'Can share quotation via WhatsApp, Public Link, Email & PDF' },
      { id: 'quotations.delete', label: 'Delete Quotations', desc: 'Can delete or archive hotel quotations' }
    ]
  },
  {
    name: 'Rates, Pricing & Reports',
    perms: [
      { id: 'rates.view', label: 'View Pricing & Rules', desc: 'Can view rate calendar and coupons' },
      { id: 'rates.edit', label: 'Manage Rates & Rules', desc: 'Can add rate adjustments and discount coupons' },
      { id: 'reports.view', label: 'View Financial Reports', desc: 'Can access revenue and occupancy analytics' }
    ]
  },
  {
    name: 'Administration & Staff',
    perms: [
      { id: 'hotel_settings.view', label: 'View Hotel Settings', desc: 'Can inspect property GSTIN & bank accounts' },
      { id: 'hotel_settings.edit', label: 'Edit Hotel Settings', desc: 'Can update invoice terms and hotel details' },
      { id: 'users.manage', label: 'Manage Hotel Staff', desc: 'Can create/edit staff and assign permissions' }
    ]
  }
];

const PRESET_MAPPINGS = {
  admin: PERMISSION_GROUPS.flatMap(g => g.perms.map(p => p.id)),
  frontdesk: [
    'dashboard.view', 'bookings.view', 'bookings.create', 'bookings.edit',
    'rooms.view', 'guests.view', 'guests.create', 'guests.edit',
    'quotations.view', 'quotations.create', 'quotations.edit', 'quotations.share',
    'billing.view', 'invoices.create', 'invoices.edit', 'invoices.pay',
    'communications.view', 'communications.send'
  ],
  housekeeping: [
    'dashboard.view', 'rooms.view', 'housekeeping.view', 'housekeeping.edit',
    'maintenance.view', 'maintenance.edit'
  ],
  billing: [
    'dashboard.view', 'bookings.view', 'billing.view', 'invoices.create',
    'invoices.edit', 'invoices.pay', 'reports.view',
    'quotations.view', 'quotations.create', 'quotations.edit', 'quotations.share'
  ],
  sales: [
    'dashboard.view', 'guests.view', 'guests.create', 'guests.edit',
    'leads.view', 'leads.create', 'leads.edit', 'communications.view', 'communications.send',
    'quotations.view', 'quotations.create', 'quotations.edit', 'quotations.share', 'quotations.delete'
  ]
};

export function UserPermissionsModal({
  isOpen,
  onClose,
  user = null,
  currentUser = null,
  hotels = [],
  onSave,
  isSaving = false
}) {
  const isSuperadmin = String(currentUser?.role || '').toLowerCase().replace(/\s+/g, '') === 'superadmin' || currentUser?.isOwner;

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'Employee',
    hotelId: '',
    designation: 'Front Desk Executive',
    permissions: PRESET_MAPPINGS.frontdesk
  });

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        password: '',
        phone: user.phone || '',
        role: user.role === 'Superadmin' ? 'Superadmin' : (user.role === 'Admin' ? 'Admin' : 'Employee'),
        hotelId: user.hotelId != null ? String(user.hotelId) : '',
        designation: user.designation || (user.role === 'Admin' ? 'Hotel Administrator' : 'Staff Member'),
        permissions: Array.isArray(user.permissions) ? user.permissions : []
      });
    } else {
      const defaultHotelId = isSuperadmin ? (hotels[0]?.hotelId || hotels[0]?.id || '') : (currentUser?.hotelId || '');
      setFormData({
        name: '',
        email: '',
        password: '',
        phone: '',
        role: isSuperadmin ? 'Admin' : 'Employee',
        hotelId: String(defaultHotelId),
        designation: isSuperadmin ? 'Hotel Administrator' : 'Front Desk Executive',
        permissions: isSuperadmin ? PRESET_MAPPINGS.admin : PRESET_MAPPINGS.frontdesk
      });
    }
  }, [user, isOpen, currentUser]);

  const togglePermission = (permId) => {
    const exists = formData.permissions.includes(permId);
    setFormData({
      ...formData,
      permissions: exists
        ? formData.permissions.filter(p => p !== permId)
        : [...formData.permissions, permId]
    });
  };

  const applyPreset = (presetKey) => {
    const perms = PRESET_MAPPINGS[presetKey] || [];
    setFormData({ ...formData, permissions: perms });
    showToast({ title: `Applied ${presetKey.toUpperCase()} permission preset (${perms.length} permissions)` });
  };

  const selectAll = () => {
    const all = PERMISSION_GROUPS.flatMap(g => g.perms.map(p => p.id));
    setFormData({ ...formData, permissions: all });
  };

  const clearAll = () => {
    setFormData({ ...formData, permissions: [] });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim()) {
      showToast({ title: 'Name and email are required', type: 'error' });
      return;
    }
    if (!user && (!formData.password || formData.password.length < 6)) {
      showToast({ title: 'Password of at least 6 characters is required', type: 'error' });
      return;
    }

    const targetHotelId = isSuperadmin ? formData.hotelId : (currentUser?.hotelId != null ? currentUser.hotelId : formData.hotelId);
    const hotel = hotels.find(h => String(h.hotelId) === String(targetHotelId) || String(h.id) === String(targetHotelId));

    const payload = {
      ...formData,
      hotelId: targetHotelId ? Number(targetHotelId) : null,
      hotelName: hotel?.name || currentUser?.hotelName || ''
    };

    if (!payload.password) {
      delete payload.password;
    }

    onSave(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={user ? `Edit User & Permissions: ${user.name}` : 'Create New Hotel User & Configure Roles'}
      subtitle="Define hotel property tenancy, administrative scope, and fine-grained permissions"
      size="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6 text-left max-h-[80vh] overflow-y-auto pr-2 custom-scrollbar">
        {/* Basic Account Info */}
        <div className="p-4 bg-slate-50 border border-slate-200/90 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-lime-700" />
              <span>User Credentials & Identity</span>
            </span>
            {user?.isOwner && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                <Crown className="w-3 h-3" /> Platform Group Owner
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Full Name *</label>
              <input
                type="text"
                placeholder="e.g. Vikramaditya Singh"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Email Address (Login) *</label>
              <input
                type="email"
                placeholder="staff@hotel.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                {user ? 'Password (leave blank to keep unchanged)' : 'Login Password *'}
              </label>
              <input
                type="password"
                placeholder={user ? '••••••••' : 'Minimum 6 characters'}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
                minLength={6}
                required={!user}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Phone Number</label>
              <input
                type="tel"
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
              />
            </div>
          </div>
        </div>

        {/* Role & Property Assignment */}
        <div className="p-4 bg-slate-50 border border-slate-200/90 rounded-2xl space-y-4">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-lime-700" />
            <span>Role Level & Hotel Property Scope</span>
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Role Type</label>
              {user?.isOwner ? (
                <div className="text-xs font-bold text-slate-700 p-2 bg-slate-100 rounded-xl border border-slate-200">
                  👑 Superadmin (Owner)
                </div>
              ) : isSuperadmin ? (
                <select
                  value={formData.role}
                  onChange={(e) => {
                    const r = e.target.value;
                    setFormData({
                      ...formData,
                      role: r,
                      permissions: r === 'Admin' ? PRESET_MAPPINGS.admin : PRESET_MAPPINGS.frontdesk
                    });
                  }}
                  className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
                >
                  <option value="Admin">🏨 Hotel Admin (Property Lead)</option>
                  <option value="Employee">👤 Hotel Employee (Staff Member)</option>
                </select>
              ) : (
                <div className="text-xs font-bold text-slate-700 p-2 bg-slate-100 rounded-xl border border-slate-200">
                  👤 Hotel Employee
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Assigned Property</label>
              {user?.isOwner ? (
                <div className="text-xs font-medium text-slate-600 p-2 bg-slate-100 rounded-xl border border-slate-200">
                  All Properties (Group Owner)
                </div>
              ) : isSuperadmin ? (
                <select
                  value={formData.hotelId}
                  onChange={(e) => setFormData({ ...formData, hotelId: e.target.value })}
                  className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
                >
                  <option value="">Unassigned</option>
                  {hotels.map(h => (
                    <option key={h.hotelId || h.id} value={String(h.hotelId || h.id)}>
                      {h.name} (#{h.hotelId || h.id})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="text-xs font-bold text-slate-800 p-2 bg-slate-100 rounded-xl border border-slate-200">
                  {currentUser?.hotelName || 'My Hotel Property'}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Job Title / Designation</label>
              <input
                type="text"
                placeholder="e.g. Front Desk Lead, Cashier"
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-lime-500"
              />
            </div>
          </div>
        </div>

        {/* Roles & Permissions Matrix */}
        {!user?.isOwner && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-lime-700" />
                  <span>Configured Permissions Matrix ({formData.permissions.length} Enabled)</span>
                </h4>
                <p className="text-[11px] text-slate-400">
                  Control which views, action buttons, and CRUD capabilities this user can execute
                </p>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Presets:</span>
                <button
                  type="button"
                  onClick={() => applyPreset('admin')}
                  className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                >
                  Full Admin
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('frontdesk')}
                  className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                >
                  Front Desk
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('housekeeping')}
                  className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                >
                  Housekeeper
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('billing')}
                  className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                >
                  Accounts
                </button>
                <button
                  type="button"
                  onClick={selectAll}
                  className="px-2 py-0.5 rounded-md bg-lime-100 hover:bg-lime-200 text-lime-800 text-[10px] font-bold cursor-pointer"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={clearAll}
                  className="px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Permission Group Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {PERMISSION_GROUPS.map((group, gIdx) => (
                <div key={gIdx} className="p-3 bg-white border border-slate-200/90 rounded-xl space-y-2 shadow-2xs">
                  <div className="text-[11px] font-extrabold text-slate-800 border-b border-slate-100 pb-1">
                    {group.name}
                  </div>
                  <div className="space-y-1.5">
                    {group.perms.map(p => {
                      const checked = formData.permissions.includes(p.id) || formData.permissions.includes('*');
                      return (
                        <label
                          key={p.id}
                          className="flex items-start gap-2 text-xs cursor-pointer group hover:bg-slate-50/80 p-1 rounded-lg transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePermission(p.id)}
                            className="mt-0.5 accent-lime-600 rounded cursor-pointer"
                          />
                          <div className="text-left leading-snug">
                            <div className="font-bold text-slate-800 group-hover:text-slate-950">
                              {p.label}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {p.desc}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modal Submit Bar */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSaving}
            className="font-bold shadow-sm shadow-lime-200 px-6"
          >
            {isSaving ? 'Saving...' : user ? 'Save Changes' : 'Create User & Assign Roles'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
