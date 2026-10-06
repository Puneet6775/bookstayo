import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { showToast } from '../common/Toast';
import { Select } from '../common/Select';
import { Wrench, Phone, Mail, User, ShieldCheck } from 'lucide-react';

const TECHNICIAN_ROLES = [
  'HVAC & Air Conditioning Specialist',
  'Plumbing & Sanitation Expert',
  'Master Electrician & Power',
  'Carpentry & Furniture Technician',
  'IT & Keycard Access Engineer',
  'Appliance & Kitchen Equipment Tech',
  'General Maintenance & Painter'
];

export function AddTechnicianModal({ isOpen, onClose, onTechnicianCreated }) {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    role: TECHNICIAN_ROLES[0],
    department: 'Maintenance',
    status: 'Active'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast.error('Please enter the technician name');
      return;
    }

    setIsSubmitting(true);
    try {
      const email = formData.email.trim() || `${formData.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@maintenance.hotel`;
      const payload = {
        ...formData,
        email,
        department: 'Maintenance'
      };

      if (onTechnicianCreated) {
        await onTechnicianCreated(payload);
      }
      showToast.success(`Technician ${formData.name} added successfully!`);
      setFormData({
        name: '',
        phone: '',
        email: '',
        role: TECHNICIAN_ROLES[0],
        department: 'Maintenance',
        status: 'Active'
      });
      onClose();
    } catch (err) {
      showToast.error(err.message || 'Failed to add technician');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Maintenance Technician"
      subtitle="Register a new engineer, plumber, electrician, or specialist"
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Technician Name *
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              required
              placeholder="e.g. Ramesh Kumar"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500 font-semibold text-slate-900"
            />
          </div>
        </div>

        <div>
          <Select
            label="Specialty / Role"
            required
            value={formData.role}
            onChange={(val) => setFormData({ ...formData, role: val })}
            options={TECHNICIAN_ROLES.map((role) => ({ value: role, label: role }))}
            size="sm"
            searchable
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Mobile Phone
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="tel"
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500 font-medium text-slate-900"
              />
            </div>
          </div>

          <div>
            <Select
              label="Availability Status"
              value={formData.status}
              onChange={(val) => setFormData({ ...formData, status: val })}
              options={[
                { value: 'Active', label: 'Active (On Duty)', badge: 'Online' },
                { value: 'On Call', label: 'On Call' },
                { value: 'Off Duty', label: 'Off Duty' }
              ]}
              size="sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Email (Optional)
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="email"
              placeholder="technician@hotel.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500 font-medium text-slate-900"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            icon={Wrench}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Adding...' : 'Register Technician'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
