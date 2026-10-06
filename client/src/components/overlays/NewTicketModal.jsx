import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { showToast } from '../common/Toast';
import { api } from '../../api/client';
import { Select } from '../common/Select';
import {
  Wrench,
  AlertTriangle,
  Building2,
  CheckCircle2,
  MapPin,
  User,
  UserPlus,
  Sparkles,
  Phone
} from 'lucide-react';

const COMMON_AREAS = [
  'Main Lobby & Reception',
  'Restaurant / Dining Hall',
  'Commercial Kitchen & Pantry',
  'Swimming Pool & Deck',
  'Elevator & Main Stairwells',
  'Gym & Fitness Spa',
  'Parking & Outer Perimeter',
  'Back Office & Server Room',
  'Laundry & Linen Room'
];

const ISSUE_PRESETS = [
  'AC cooling / compressor noise',
  'Hot water mixer / plumbing leak',
  'Keycard door lock malfunction',
  'Light fixture / switch flickering',
  'TV / WiFi connectivity down',
  'Bathroom drainage clogged',
  'Window latch / furniture damage'
];

export function NewTicketModal({
  isOpen,
  onClose,
  onSubmit,
  rooms = [],
  hotels = [],
  staff = [],
  preselectedRoom = null,
  onTechnicianCreated
}) {
  const [fetchedRooms, setFetchedRooms] = useState([]);
  const [fetchedStaff, setFetchedStaff] = useState([]);
  const [isCustomLocation, setIsCustomLocation] = useState(false);
  const [customLocationText, setCustomLocationText] = useState('');

  // Quick Add Technician state
  const [showAddTech, setShowAddTech] = useState(false);
  const [newTechData, setNewTechData] = useState({
    name: '',
    phone: '',
    role: 'HVAC & Electrical Specialist'
  });
  const [isSavingTech, setIsSavingTech] = useState(false);

  // Combine prop rooms with any fetched rooms
  const activeRooms = rooms.length > 0 ? rooms : fetchedRooms;
  const activeStaff = useMemo(() => {
    const list = [...(staff.length > 0 ? staff : fetchedStaff)];
    // Deduplicate by name
    const seen = new Set();
    return list.filter((s) => {
      const key = (s.name || '').trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [staff, fetchedStaff]);

  const initialRoom = preselectedRoom?.number || (activeRooms[0]?.number) || 'Main Lobby & Reception';

  const [formData, setFormData] = useState({
    room: initialRoom,
    issue: '',
    priority: 'HIGH',
    assignedTo: 'Engineering & HVAC Team',
    notes: ''
  });

  // Fetch rooms & staff dynamically if not passed via props
  useEffect(() => {
    if (!isOpen) return;

    if (rooms.length === 0) {
      api.getRooms()
        .then((res) => {
          if (Array.isArray(res)) setFetchedRooms(res);
        })
        .catch((err) => console.error('Failed to fetch rooms in NewTicketModal:', err));
    }

    if (staff.length === 0) {
      api.getStaff()
        .then((res) => {
          if (Array.isArray(res)) setFetchedStaff(res);
        })
        .catch((err) => console.error('Failed to fetch staff in NewTicketModal:', err));
    }
  }, [isOpen, rooms.length, staff.length]);

  // Update room when preselectedRoom or activeRooms change
  useEffect(() => {
    if (preselectedRoom?.number) {
      setFormData((prev) => ({ ...prev, room: preselectedRoom.number }));
      setIsCustomLocation(false);
    } else if (activeRooms.length > 0 && (!formData.room || formData.room === '402')) {
      setFormData((prev) => ({ ...prev, room: activeRooms[0].number }));
      setIsCustomLocation(false);
    }
  }, [preselectedRoom, activeRooms]);

  // Handle location dropdown change
  const handleLocationChange = (e) => {
    const val = e.target.value;
    if (val === '__custom__') {
      setIsCustomLocation(true);
      setFormData((prev) => ({ ...prev, room: customLocationText || '' }));
    } else {
      setIsCustomLocation(false);
      setFormData((prev) => ({ ...prev, room: val }));
    }
  };

  const handleCustomLocationInput = (e) => {
    const val = e.target.value;
    setCustomLocationText(val);
    setFormData((prev) => ({ ...prev, room: val }));
  };

  const handleQuickIssue = (issueText) => {
    setFormData((prev) => ({ ...prev, issue: issueText }));
  };

  // Quick save new technician
  const handleSaveTechnician = async (e) => {
    if (e) e.preventDefault();
    if (!newTechData.name.trim()) {
      showToast.error('Please enter the technician name');
      return;
    }

    setIsSavingTech(true);
    try {
      const email = `${newTechData.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@maintenance.internal`;
      const created = await api.createStaff({
        name: newTechData.name.trim(),
        phone: newTechData.phone.trim(),
        role: newTechData.role,
        department: 'Maintenance',
        email,
        status: 'Active'
      });

      // Update state and assign
      setFetchedStaff((prev) => [...prev, created]);
      setFormData((prev) => ({ ...prev, assignedTo: created.name }));
      setShowAddTech(false);
      setNewTechData({ name: '', phone: '', role: 'HVAC & Electrical Specialist' });
      showToast.success(`Technician "${created.name}" registered and assigned!`);
      if (onTechnicianCreated) onTechnicianCreated(created);
    } catch (err) {
      showToast.error(err.message || 'Failed to add technician');
    } finally {
      setIsSavingTech(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.room || !formData.room.trim()) {
      showToast.error('Please select or specify a room or location');
      return;
    }
    if (!formData.issue || !formData.issue.trim()) {
      showToast.error('Please enter an issue description');
      return;
    }

    if (onSubmit) onSubmit(formData);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Maintenance Ticket"
      subtitle="Dispatch engineering / repair crew for room or common area fixes"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Row 1: Room / Location & Priority */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Select
              label="Room / Location"
              required
              value={isCustomLocation ? '__custom__' : formData.room}
              onChange={(val) => handleLocationChange({ target: { value: val } })}
              options={[
                ...activeRooms.map((r) => ({
                  value: r.number,
                  label: `Room ${r.number}`,
                  subtext: `${r.hotelName ? `${r.hotelName} • ` : ''}${r.type}`,
                  badge: r.status || 'Active'
                })),
                ...COMMON_AREAS.map((area) => ({
                  value: area,
                  label: area,
                  subtext: 'Common Facility'
                })),
                {
                  value: '__custom__',
                  label: 'Custom Location / Other...',
                  subtext: 'Type custom room or area'
                }
              ]}
              searchable
              size="sm"
            />

            {isCustomLocation && (
              <input
                type="text"
                required
                autoFocus
                placeholder="Enter specific room or location..."
                value={customLocationText}
                onChange={handleCustomLocationInput}
                className="mt-2 w-full px-3 py-1.5 text-xs bg-white border border-lime-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500 font-semibold text-slate-900"
              />
            )}
          </div>

          <div>
            <Select
              label="Priority Level"
              value={formData.priority}
              onChange={(val) => setFormData({ ...formData, priority: val })}
              options={[
                { value: 'HIGH', label: 'HIGH (Immediate Fix / Emergency)', badge: 'Urgent' },
                { value: 'MED', label: 'MED (Same Day Resolution)' },
                { value: 'LOW', label: 'LOW (Scheduled Maintenance)' }
              ]}
              size="sm"
            />
          </div>
        </div>

        {/* Row 2: Issue Description with Quick Presets */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Issue Description *
          </label>
          <input
            type="text"
            required
            placeholder="e.g. AC compressor noise, hot water mixer dripping..."
            value={formData.issue}
            onChange={(e) => setFormData({ ...formData, issue: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500 font-semibold text-slate-900"
          />

          {/* Quick Issue Presets */}
          <div className="mt-2 flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold text-slate-400">Quick:</span>
            {ISSUE_PRESETS.map((preset) => (
              <button
                type="button"
                key={preset}
                onClick={() => handleQuickIssue(preset)}
                className="px-2 py-0.5 text-[10px] rounded-lg bg-slate-100 hover:bg-lime-100 hover:text-lime-900 text-slate-600 font-medium transition-colors cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Row 3: Assign Technician / Crew with + Add Technician Button */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-bold text-slate-700">
              Assign Technician / Crew
            </label>
            <button
              type="button"
              onClick={() => setShowAddTech(!showAddTech)}
              className="text-[11px] text-lime-700 font-extrabold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {showAddTech ? 'Close' : '+ Add Technician'}
            </button>
          </div>

          {/* Inline Add Technician Drawer */}
          {showAddTech && (
            <div className="p-3 bg-gradient-to-br from-lime-50 to-emerald-50/60 border border-lime-300 rounded-xl space-y-2 mb-2 animate-fadeIn shadow-2xs">
              <div className="text-[11px] font-black text-lime-900 flex items-center gap-1">
                <Wrench className="w-3.5 h-3.5 text-lime-700" />
                Register New Technician into CRM Database
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Technician Full Name *"
                  value={newTechData.name}
                  onChange={(e) => setNewTechData({ ...newTechData, name: e.target.value })}
                  className="px-2.5 py-1.5 text-xs bg-white border border-lime-300 rounded-lg focus:outline-none font-semibold text-slate-900"
                />
                <input
                  type="tel"
                  placeholder="Mobile Phone"
                  value={newTechData.phone}
                  onChange={(e) => setNewTechData({ ...newTechData, phone: e.target.value })}
                  className="px-2.5 py-1.5 text-xs bg-white border border-lime-300 rounded-lg focus:outline-none font-medium text-slate-900"
                />
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <Select
                    size="sm"
                    value={newTechData.role}
                    onChange={(val) => setNewTechData({ ...newTechData, role: val })}
                    options={[
                      { value: "HVAC & Electrical Specialist", label: "HVAC & Electrical" },
                      { value: "Plumbing & Sanitation Expert", label: "Plumbing & Sanitation" },
                      { value: "Carpentry & Masonry Tech", label: "Carpentry & Masonry" },
                      { value: "IT & Keycard Access Engineer", label: "IT & Keycards" },
                      { value: "General Maintenance Tech", label: "General Maintenance" }
                    ]}
                  />
                </div>
                <button
                  type="button"
                  disabled={isSavingTech}
                  onClick={handleSaveTechnician}
                  className="px-3 py-1.5 rounded-lg bg-lime-400 hover:bg-lime-500 text-slate-950 font-black text-xs transition-colors shrink-0 cursor-pointer shadow-2xs"
                >
                  {isSavingTech ? 'Saving...' : 'Save & Assign'}
                </button>
              </div>
            </div>
          )}

          {/* Standard Dropdown of Technicians */}
          <Select
            value={formData.assignedTo}
            onChange={(val) => setFormData({ ...formData, assignedTo: val })}
            options={[
              ...activeStaff.map((s) => ({
                value: s.name,
                label: s.name,
                subtext: s.role || s.department || 'Staff',
                badge: s.phone || null
              })),
              { value: 'Engineering & HVAC Team', label: 'Engineering & HVAC Team', subtext: 'Specialized Crew' },
              { value: 'Plumbing & Sanitation Crew', label: 'Plumbing & Sanitation Crew', subtext: 'Specialized Crew' },
              { value: 'Electrical & Power Systems', label: 'Electrical & Power Systems', subtext: 'Specialized Crew' },
              { value: 'IT & Keycard Access Support', label: 'IT & Keycard Access Support', subtext: 'Specialized Crew' },
              { value: 'Carpentry & Furniture Crew', label: 'Carpentry & Furniture Crew', subtext: 'Specialized Crew' }
            ]}
            searchable
            size="sm"
          />
        </div>

        {/* Row 4: Initial Diagnostics / Notes */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Initial Diagnostics / Notes
          </label>
          <textarea
            rows="2"
            placeholder="Spare parts required, guest departure timing, tools needed..."
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500 font-medium text-slate-800"
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" icon={Wrench}>
            Dispatch Ticket
          </Button>
        </div>
      </form>
    </Modal>
  );
}
