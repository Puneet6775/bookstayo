import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { User, Phone, Mail, DollarSign, Calendar, UserPlus, Briefcase } from 'lucide-react';
import { api } from '../../api/client';
import { AddTeamMemberModal } from './AddTeamMemberModal';
import { Select } from '../common/Select';

export function NewLeadModal({
  isOpen,
  onClose,
  onSubmit,
  staff = [],
  onStaffCreated = null
}) {
  const [formData, setFormData] = useState({
    clientName: '',
    contact: '',
    roomsNeeded: 10,
    targetDates: 'Oct 2026',
    estBudget: 150000,
    salesperson: 'Anjali Gupta',
    source: 'Website Form',
    status: 'New Enquiry'
  });

  const [staffList, setStaffList] = useState(staff || []);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);

  useEffect(() => {
    if (staff && staff.length > 0) {
      setStaffList(staff);
      setFormData(prev => {
        if (!prev.salesperson) {
          const salesMember = staff.find(s => s.department === 'Sales') || staff[0];
          return { ...prev, salesperson: salesMember?.name || 'Anjali Gupta' };
        }
        return prev;
      });
    } else if (isOpen) {
      api.getStaff()
        .then(data => {
          if (Array.isArray(data) && data.length > 0) {
            setStaffList(data);
            setFormData(prev => {
              if (!prev.salesperson) {
                const salesMember = data.find(s => s.department === 'Sales') || data[0];
                return { ...prev, salesperson: salesMember?.name || 'Anjali Gupta' };
              }
              return prev;
            });
          }
        })
        .catch(err => console.warn('Could not load staff list in NewLeadModal:', err));
    }
  }, [isOpen, staff]);

  const handleMemberCreated = (newMember) => {
    setStaffList(prev => [newMember, ...prev.filter(s => s.id !== newMember.id)]);
    setFormData(prev => ({ ...prev, salesperson: newMember.name }));
    if (onStaffCreated) {
      onStaffCreated(newMember);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSubmit) onSubmit(formData);
    onClose();
  };

  const formattedStaffOptions = staffList.length > 0
    ? staffList
    : [
        { id: '1', name: 'Anjali Gupta', role: 'Sales & Revenue Manager', department: 'Sales' },
        { id: '2', name: 'Arjun Patel', role: 'General Manager', department: 'Management' },
        { id: '3', name: 'Rohan Nair', role: 'Front Desk Supervisor', department: 'Operations' }
      ];

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Create Sales Lead / Group Enquiry"
        subtitle="Track corporate bookings, weddings, and group tour leads in CRM funnel"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Company / Event / Group Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Acme Corp Annual Offsite"
              value={formData.clientName}
              onChange={e => setFormData({ ...formData, clientName: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Contact Details *</label>
              <input
                type="text"
                required
                placeholder="Name & Phone"
                value={formData.contact}
                onChange={e => setFormData({ ...formData, contact: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Estimated Budget (₹)</label>
              <input
                type="number"
                value={formData.estBudget}
                onChange={e => setFormData({ ...formData, estBudget: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Rooms Needed</label>
              <input
                type="number"
                min="1"
                value={formData.roomsNeeded}
                onChange={e => setFormData({ ...formData, roomsNeeded: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Target Dates</label>
              <input
                type="text"
                placeholder="e.g. Nov 15 - Nov 18"
                value={formData.targetDates}
                onChange={e => setFormData({ ...formData, targetDates: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Select
                label="Lead Source"
                value={formData.source}
                onChange={val => setFormData({ ...formData, source: val })}
                options={[
                  'Website Form',
                  'Corporate Referral',
                  'Instagram Campaign',
                  'WhatsApp Direct',
                  'Phone Call'
                ]}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">Assigned Salesperson</label>
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(true)}
                  className="text-[11px] font-bold text-lime-700 hover:text-lime-800 flex items-center gap-1 cursor-pointer"
                >
                  <UserPlus className="w-3 h-3" />
                  + Add
                </button>
              </div>
              <Select
                value={formData.salesperson}
                onChange={val => setFormData({ ...formData, salesperson: val })}
                options={formattedStaffOptions.map((s) => ({
                  value: s.name,
                  label: s.name,
                  subtext: s.role || s.department || 'Staff',
                  badge: s.department || null
                }))}
                searchable
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary">Create Lead</Button>
          </div>
        </form>
      </Modal>

      <AddTeamMemberModal
        isOpen={showAddMemberModal}
        onClose={() => setShowAddMemberModal(false)}
        onMemberCreated={handleMemberCreated}
        initialDepartment="Sales"
      />
    </>
  );
}
