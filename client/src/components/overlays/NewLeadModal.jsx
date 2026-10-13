import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Building2, UserPlus } from 'lucide-react';
import { api } from '../../api/client';
import { AddTeamMemberModal } from './AddTeamMemberModal';
import { Select } from '../common/Select';

export function NewLeadModal({
  isOpen,
  onClose,
  onSubmit,
  staff = [],
  hotels = [],
  isSuperadmin = false,
  currentUser = null,
  selectedHotelId = 'ALL',
  onStaffCreated = null
}) {
  // For superadmin: which hotel this lead belongs to
  const defaultHotelId = isSuperadmin
    ? (selectedHotelId !== 'ALL' ? selectedHotelId : (hotels[0] ? String(hotels[0].hotelId || hotels[0].id) : 'ALL'))
    : String(currentUser?.hotelId || 'ALL');

  const [leadHotelId, setLeadHotelId] = useState(defaultHotelId);
  const [formData, setFormData] = useState({
    clientName: '',
    contact: '',
    roomsNeeded: 10,
    targetDates: 'Oct 2026',
    estBudget: 150000,
    salesperson: '',
    source: 'Website Form',
    status: 'New Enquiry',
    followUpDate: new Date().toISOString().slice(0, 10),
    followUpTime: '17:00'
  });

  const [staffList, setStaffList] = useState(staff || []);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);

  // When hotel changes (superadmin), reload staff for that hotel
  useEffect(() => {
    if (!isOpen) return;
    const hotelParam = leadHotelId !== 'ALL' ? { hotelId: leadHotelId } : {};
    if (staff && staff.length > 0) {
      // Filter staff by selected hotel
      const filtered = leadHotelId !== 'ALL'
        ? staff.filter(s => String(s.hotelId) === String(leadHotelId))
        : staff;
      setStaffList(filtered);
      setFormData(prev => ({
        ...prev,
        salesperson: filtered[0]?.name || prev.salesperson || ''
      }));
    } else {
      api.getStaff(hotelParam)
        .then(data => {
          if (Array.isArray(data) && data.length > 0) {
            setStaffList(data);
            setFormData(prev => ({
              ...prev,
              salesperson: data.find(s => s.department === 'Sales')?.name || data[0]?.name || ''
            }));
          }
        })
        .catch(err => console.warn('Could not load staff in NewLeadModal:', err));
    }
  }, [isOpen, leadHotelId, staff]);

  // Sync leadHotelId when modal opens
  useEffect(() => {
    if (isOpen) {
      setLeadHotelId(defaultHotelId);
    }
  }, [isOpen]);

  const handleMemberCreated = (newMember) => {
    setStaffList(prev => [newMember, ...prev.filter(s => s.id !== newMember.id)]);
    setFormData(prev => ({ ...prev, salesperson: newMember.name }));
    if (onStaffCreated) onStaffCreated(newMember);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const localDateTime = new Date(`${formData.followUpDate}T${formData.followUpTime}:00`);
    const followUpAt = !Number.isNaN(localDateTime.getTime()) ? localDateTime.toISOString() : null;
    if (onSubmit) {
      onSubmit({
        ...formData,
        hotelId: leadHotelId !== 'ALL' ? leadHotelId : (currentUser?.hotelId || undefined),
        followUpAt
      });
    }
    onClose();
  };

  const formattedStaffOptions = staffList.length > 0
    ? staffList
    : [
        { id: '1', name: 'Anjali Gupta', role: 'Sales & Revenue Manager', department: 'Sales' },
        { id: '2', name: 'Arjun Patel', role: 'General Manager', department: 'Management' },
      ];

  const selectedHotelName = hotels.find(h => String(h.hotelId || h.id) === String(leadHotelId))?.name || 'This Hotel';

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

          {/* Hotel Selector — superadmin only */}
          {isSuperadmin && hotels.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Assign to Hotel *
              </label>
              <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl">
                <Building2 className="w-4 h-4 text-lime-700 shrink-0" />
                <select
                  value={leadHotelId}
                  onChange={e => setLeadHotelId(e.target.value)}
                  className="flex-1 bg-transparent text-sm font-semibold text-slate-900 outline-none cursor-pointer"
                >
                  {hotels.map(h => (
                    <option key={h.hotelId || h.id} value={String(h.hotelId || h.id)}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Staff list below is filtered for the selected hotel</p>
            </div>
          )}

          {/* Admin sees their hotel as a locked label */}
          {!isSuperadmin && (
            <div className="flex items-center gap-2 px-3 py-2 bg-lime-50 border border-lime-200 rounded-xl text-xs">
              <Building2 className="w-3.5 h-3.5 text-lime-700" />
              <span className="font-bold text-lime-800">{currentUser?.hotelName || 'Your Hotel'}</span>
            </div>
          )}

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
              <label className="block text-xs font-bold text-slate-700 mb-1">Estimated Budget (&#8377;)</label>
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
              <label className="block text-xs font-bold text-slate-700 mb-1">Target Booking Date</label>
              <input
                type="date"
                placeholder="e.g. Nov 15"
                value={formData.targetDates}
                onChange={e => setFormData({ ...formData, targetDates: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Follow-up Date</label>
              <input
                type="date"
                required
                value={formData.followUpDate}
                onChange={e => setFormData({ ...formData, followUpDate: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Follow-up Time</label>
              <input
                type="time"
                required
                value={formData.followUpTime}
                onChange={e => setFormData({ ...formData, followUpTime: e.target.value })}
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
                options={['Website Form', 'Corporate Referral', 'Instagram Campaign', 'WhatsApp Direct', 'Phone Call']}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Assigned Salesperson
                  {isSuperadmin && <span className="text-[10px] text-slate-400 font-normal ml-1">({selectedHotelName})</span>}
                </label>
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
                options={formattedStaffOptions.map(s => ({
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
        currentUser={currentUser}
        hotels={hotels}
        selectedHotelId={leadHotelId}
      />
    </>
  );
}
