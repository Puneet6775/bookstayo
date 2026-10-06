import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { showToast } from '../common/Toast';
import { User, Phone, Mail, Briefcase, Building2, CheckCircle2 } from 'lucide-react';
import { api } from '../../api/client';
import { Select } from '../common/Select';

export const DEPARTMENTS = [
  'Sales',
  'Reservations',
  'Front Desk & Reception',
  'Operations',
  'Management',
  'Concierge & Guest Relations',
  'Housekeeping',
  'Maintenance'
];

export const DEPARTMENT_ROLES = {
  'Sales': [
    'Sales Executive',
    'Senior Sales Manager',
    'Corporate Sales Specialist',
    'Revenue & Booking Manager'
  ],
  'Reservations': [
    'Reservations Associate',
    'Online Channel Coordinator',
    'Reservations Lead'
  ],
  'Front Desk & Reception': [
    'Front Desk Supervisor',
    'Front Desk Associate',
    'Night Auditor',
    'Guest Relations Host'
  ],
  'Operations': [
    'Operations Manager',
    'Duty Manager'
  ],
  'Management': [
    'General Manager',
    'Resident Manager'
  ],
  'Concierge & Guest Relations': [
    'Head Concierge',
    'Travel Desk Host'
  ],
  'Housekeeping': [
    'Executive Housekeeper',
    'Floor Supervisor'
  ],
  'Maintenance': [
    'Chief Engineer',
    'Maintenance Technician'
  ]
};

export function AddTeamMemberModal({
  isOpen,
  onClose,
  onMemberCreated,
  initialDepartment = 'Sales',
  currentUser = null,
  hotels = [],
  selectedHotelId = 'ALL'
}) {
  const isSuperadmin = String(currentUser?.role || '').toLowerCase().replace(/\s+/g, '') === 'superadmin' || currentUser?.isOwner;
  const defaultHotelId = isSuperadmin
    ? (selectedHotelId !== 'ALL' ? selectedHotelId : (hotels[0]?.hotelId || hotels[0]?.id || '1'))
    : (currentUser?.hotelId || '1');

  const [hotelId, setHotelId] = useState(String(defaultHotelId));
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    department: initialDepartment,
    role: DEPARTMENT_ROLES[initialDepartment]?.[0] || 'Sales Executive',
    status: 'Active'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Keep department & hotel in sync when modal opens
  React.useEffect(() => {
    if (isOpen) {
      const dept = initialDepartment || 'Sales';
      const assignedHId = isSuperadmin
        ? (selectedHotelId !== 'ALL' ? selectedHotelId : (hotels[0]?.hotelId || hotels[0]?.id || '1'))
        : (currentUser?.hotelId || '1');

      setHotelId(String(assignedHId));
      setFormData(prev => ({
        ...prev,
        department: dept,
        role: DEPARTMENT_ROLES[dept]?.[0] || 'Sales Executive'
      }));
    }
  }, [isOpen, initialDepartment, currentUser, selectedHotelId]);

  const handleDepartmentChange = (dept) => {
    const defaultRole = DEPARTMENT_ROLES[dept]?.[0] || '';
    setFormData(prev => ({
      ...prev,
      department: dept,
      role: defaultRole
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast.error('Please enter the team member name', 'Missing Name');
      return;
    }
    if (!formData.phone.trim()) {
      showToast.error('Please enter the contact phone number', 'Missing Phone');
      return;
    }

    setIsSubmitting(true);
    try {
      const targetHotelId = isSuperadmin ? Number(hotelId) : (currentUser?.hotelId || Number(hotelId));
      const hotelObj = hotels.find(h => Number(h.hotelId || h.id) === targetHotelId);
      const assignedHotelName = hotelObj ? hotelObj.name : (currentUser?.hotelName || '');

      const email = formData.email.trim() || `${formData.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@hotel.internal`;
      const payload = {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        email,
        department: formData.department,
        role: formData.role.trim() || 'Team Member',
        status: formData.status,
        hotelId: targetHotelId,
        hotelName: assignedHotelName
      };

      const created = await api.createStaff(payload);
      showToast.success(`${payload.name} (${payload.role}) added to ${payload.department}!`, 'Team Member Added');

      if (onMemberCreated) {
        await onMemberCreated(created || payload);
      }

      setFormData({
        name: '',
        phone: '',
        email: '',
        department: 'Sales',
        role: 'Sales Executive',
        status: 'Active'
      });
      onClose();
    } catch (err) {
      showToast.error(err.message || 'Failed to add team member', 'Error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const availableRolePresets = DEPARTMENT_ROLES[formData.department] || [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Team Member"
      subtitle="Register a new salesperson, reservations agent, or staff member"
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Full Name */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Full Name *
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              required
              placeholder="e.g. Priya Sharma"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500 font-semibold text-slate-900"
            />
          </div>
        </div>

        {/* Department & Role */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Select
              label="Department"
              required
              value={formData.department}
              onChange={(val) => handleDepartmentChange(val)}
              options={DEPARTMENTS.map((dept) => ({ value: dept, label: dept }))}
              icon={Building2}
              size="sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Role / Designation *
            </label>
            <div className="relative">
              <Briefcase className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                required
                placeholder="e.g. Sales Executive"
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500 font-semibold text-slate-900"
              />
            </div>
          </div>
        </div>

        {/* Role Quick Chips */}
        {availableRolePresets.length > 0 && (
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Quick Role Presets:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {availableRolePresets.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setFormData({ ...formData, role: r })}
                  className={`text-[10px] px-2 py-0.5 rounded-lg border font-medium transition-all ${
                    formData.role === r
                      ? 'bg-lime-100 border-lime-400 text-lime-900 font-bold shadow-2xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Contact Phone & Email */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Phone Number *
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="tel"
                required
                placeholder="+91 98765 00000"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500 font-semibold text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="email"
                placeholder="staff@hotel.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500 font-semibold text-slate-900"
              />
            </div>
          </div>
        </div>

        {/* Info Banner */}
        <div className="p-3 bg-lime-50/70 border border-lime-200/80 rounded-xl flex items-center gap-2.5 text-[11px] text-lime-900">
          <CheckCircle2 className="w-4 h-4 text-lime-600 shrink-0" />
          <span>
            This team member will be saved in the database and immediately appear in all salesperson & staff selection dropdowns across StayFlow.
          </span>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Saving...' : 'Add Team Member'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
