import React, { useState, useMemo } from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { AddTechnicianModal } from '../components/overlays/AddTechnicianModal';
import {
  Wrench,
  Plus,
  AlertTriangle,
  CheckCircle,
  Clock,
  CheckCircle2,
  UserPlus,
  Phone,
  UserCheck,
  ShieldCheck,
  Building2
} from 'lucide-react';
import { api } from '../api/client';

export function MaintenancePage({
  tickets = [],
  staff = [],
  onOpenNewTicket,
  onResolveTicket,
  onTechnicianCreated
}) {
  const [filter, setFilter] = useState('ALL');
  const [addTechOpen, setAddTechOpen] = useState(false);
  const [localStaff, setLocalStaff] = useState([]);

  // Combine staff
  const maintenanceStaff = useMemo(() => {
    const list = [...staff, ...localStaff];
    // Filter to maintenance or engineering, or list all technicians
    const seen = new Set();
    return list.filter((s) => {
      const name = (s.name || '').trim();
      if (!name || seen.has(name)) return false;
      seen.add(name);
      return (
        s.department === 'Maintenance' ||
        s.department === 'Engineering' ||
        (s.role || '').toLowerCase().includes('tech') ||
        (s.role || '').toLowerCase().includes('repair') ||
        (s.role || '').toLowerCase().includes('plumb') ||
        (s.role || '').toLowerCase().includes('electric')
      );
    });
  }, [staff, localStaff]);

  const handleTechCreated = async (techData) => {
    const created = await api.createStaff(techData);
    setLocalStaff((prev) => [...prev, created]);
    if (onTechnicianCreated) onTechnicianCreated(created);
  };

  const filtered = filter === 'ALL' ? tickets : tickets.filter(t => String(t.status || '').toUpperCase() === String(filter).toUpperCase());

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Maintenance & Engineering Desk
          </h2>
          <p className="text-xs text-slate-500">
            Track room maintenance work orders, dispatch certified technicians, and log resolutions
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            icon={UserPlus}
            size="sm"
            onClick={() => setAddTechOpen(true)}
          >
            Add Technician
          </Button>
          <Button
            variant="primary"
            icon={Plus}
            size="sm"
            onClick={onOpenNewTicket}
          >
            Raise Maintenance Ticket
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-rose-50 border border-rose-200/80 rounded-2xl">
          <div className="text-[10px] uppercase font-bold text-rose-600">High Priority Open</div>
          <div className="text-2xl font-black text-rose-800 mt-1">
            {tickets.filter(t => t.priority === 'HIGH' && t.status !== 'RESOLVED').length}
          </div>
        </div>
        <div className="p-4 bg-amber-50 border border-amber-200/80 rounded-2xl">
          <div className="text-[10px] uppercase font-bold text-amber-600">Open / In Progress</div>
          <div className="text-2xl font-black text-amber-800 mt-1">
            {tickets.filter(t => t.status === 'OPEN' || t.status === 'IN PROGRESS').length}
          </div>
        </div>
        <div className="p-4 bg-emerald-50 border border-emerald-200/80 rounded-2xl">
          <div className="text-[10px] uppercase font-bold text-emerald-600">Resolved</div>
          <div className="text-2xl font-black text-emerald-800 mt-1">
            {tickets.filter(t => t.status === 'RESOLVED').length}
          </div>
        </div>
      </div>

      {/* Technicians & Engineering Roster */}
      <Card
        title={
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-lime-600" />
            <span className="font-extrabold text-slate-900 text-sm">
              Registered Technicians & Engineering Crew ({maintenanceStaff.length})
            </span>
          </div>
        }
        action={
          <button
            onClick={() => setAddTechOpen(true)}
            className="text-xs font-bold text-lime-700 hover:text-lime-800 flex items-center gap-1 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add New Technician
          </button>
        }
      >
        {maintenanceStaff.length === 0 ? (
          <div className="p-4 bg-slate-50 rounded-xl text-center text-xs text-slate-500">
            No technicians registered yet.{' '}
            <button
              onClick={() => setAddTechOpen(true)}
              className="text-lime-700 font-bold hover:underline cursor-pointer"
            >
              Click here to add your first technician
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {maintenanceStaff.map((tech) => (
              <div
                key={tech.id || tech._id || tech.name}
                className="p-3.5 bg-slate-50/70 hover:bg-white border border-slate-200/80 rounded-xl transition-all shadow-2xs space-y-1.5"
              >
                <div className="flex items-start justify-between">
                  <div className="font-extrabold text-slate-900 text-xs truncate">
                    {tech.name}
                  </div>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800">
                    {tech.status || 'Active'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 font-medium truncate">
                  {tech.role || 'Maintenance Technician'}
                </div>
                {tech.phone && (
                  <div className="text-[10px] text-lime-700 font-semibold flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    <a href={`tel:${tech.phone}`} className="hover:underline">
                      {tech.phone}
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Tickets List */}
      <Card
        title={
          <div className="flex items-center gap-3">
            <span className="font-extrabold text-slate-900 text-sm">Active Maintenance Tickets</span>
            {/* Filter pills */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-xs">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'OPEN', label: 'Open' },
                { id: 'IN PROGRESS', label: 'In Progress' },
                { id: 'RESOLVED', label: 'Resolved' }
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setFilter(item.id)}
                  className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer whitespace-nowrap ${
                    filter === item.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        }
      >
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Wrench className="w-10 h-10 mx-auto mb-3 text-slate-200" />
            <p className="text-sm font-semibold">
              {filter === 'ALL' ? 'No maintenance tickets — all clear!' : `No ${filter.toLowerCase()} tickets`}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((ticket) => (
              <div
                key={ticket.id || ticket._id}
                className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className={`p-3 rounded-2xl shrink-0 ${
                    ticket.priority === 'HIGH' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'
                  }`}>
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 text-sm">{ticket.id}</span>
                      <Badge variant={ticket.priority}>{ticket.priority} PRIORITY</Badge>
                      <span className="font-semibold text-xs text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                        Location: {ticket.room}
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-800 text-sm mt-1">{ticket.issue}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Assigned to: <strong className="text-slate-900">{ticket.assignedTo}</strong> • Created: {ticket.created}
                    </p>
                    {ticket.notes && (
                      <div className="mt-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        📝 {ticket.notes}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {ticket.status !== 'RESOLVED' ? (
                    <Button
                      variant="primary"
                      size="sm"
                      icon={CheckCircle2}
                      onClick={() => onResolveTicket && onResolveTicket(ticket.id)}
                    >
                      Mark Resolved
                    </Button>
                  ) : (
                    <Badge variant="CLEAN">Resolved ✓</Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Add Technician Modal */}
      <AddTechnicianModal
        isOpen={addTechOpen}
        onClose={() => setAddTechOpen(false)}
        onTechnicianCreated={handleTechCreated}
      />
    </div>
  );
}
