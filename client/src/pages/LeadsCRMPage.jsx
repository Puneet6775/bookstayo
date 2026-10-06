import React, { useState } from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Tabs } from '../components/common/Tabs';
import { Select } from '../components/common/Select';
import { Plus, Search, CheckCircle, Calendar, Sparkles } from 'lucide-react';
import { ContactActions } from '../components/common/ContactActions';
import { extractPhone } from '../utils/contact';

export function LeadsCRMPage({
  leadsFunnel = {},
  onOpenNewLead,
  onUpdateLeadStatus,
  onConvertLeadToBooking
}) {
  const [activeStage, setActiveStage] = useState('ALL');
  const [search, setSearch] = useState('');

  const items = leadsFunnel.items || [];

  const stages = [
    { id: 'ALL', label: 'All Leads', count: items.length },
    { id: 'New Enquiry', label: 'New Enquiry', count: items.filter(l => l.status === 'New Enquiry').length },
    { id: 'Contacted', label: 'Contacted', count: items.filter(l => l.status === 'Contacted').length },
    { id: 'Proposal Quoted', label: 'Proposal Quoted', count: items.filter(l => l.status === 'Proposal Quoted').length },
    { id: 'Booking Converted', label: 'Booking Converted', count: items.filter(l => l.status === 'Booking Converted').length }
  ];

  const filtered = items.filter(lead => {
    if (activeStage !== 'ALL' && lead.status !== activeStage) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        String(lead.clientName || '').toLowerCase().includes(q) ||
        String(lead.contact || '').toLowerCase().includes(q) ||
        String(lead.phone || '').toLowerCase().includes(q) ||
        String(lead.email || '').toLowerCase().includes(q) ||
        String(lead.salesperson || '').toLowerCase().includes(q) ||
        String(lead.source || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-12 text-left">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Leads & Enquiries CRM Pipeline</span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-lime-100 text-lime-800 border border-lime-300">
              {items.length} Active Leads
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Manage corporate offsites, wedding room blocks, conference RFPs, and conversion funnel
          </p>
        </div>
        <Button variant="primary" icon={Plus} onClick={onOpenNewLead} className="w-full sm:w-auto">
          + New Group Enquiry
        </Button>
      </div>

      {/* 4 Pipeline Stage KPI Summary (Interactive Filters) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div
          onClick={() => setActiveStage(activeStage === 'New Enquiry' ? 'ALL' : 'New Enquiry')}
          className={`p-4 sm:p-5 bg-white rounded-2xl border transition-all cursor-pointer shadow-subtle hover:shadow-card-hover text-left ${
            activeStage === 'New Enquiry' ? 'ring-2 ring-lime-500 border-lime-400 bg-lime-50/20' : 'border-slate-100'
          }`}
        >
          <span className="text-[11px] font-bold text-slate-400 uppercase">1. New Enquiries</span>
          <div className="text-2xl font-black text-slate-900 mt-1">{leadsFunnel.enquiries || items.filter(l => l.status === 'New Enquiry').length}</div>
          <span className="text-[10px] text-slate-400">Total incoming leads</span>
        </div>

        <div
          onClick={() => setActiveStage(activeStage === 'Contacted' ? 'ALL' : 'Contacted')}
          className={`p-4 sm:p-5 bg-white rounded-2xl border transition-all cursor-pointer shadow-subtle hover:shadow-card-hover text-left ${
            activeStage === 'Contacted' ? 'ring-2 ring-blue-500 border-blue-400 bg-blue-50/20' : 'border-slate-100'
          }`}
        >
          <span className="text-[11px] font-bold text-slate-400 uppercase">2. Contacted</span>
          <div className="text-2xl font-black text-blue-600 mt-1">{leadsFunnel.contacted || items.filter(l => l.status === 'Contacted').length}</div>
          <span className="text-[10px] text-slate-400">Under discovery call</span>
        </div>

        <div
          onClick={() => setActiveStage(activeStage === 'Proposal Quoted' ? 'ALL' : 'Proposal Quoted')}
          className={`p-4 sm:p-5 bg-white rounded-2xl border transition-all cursor-pointer shadow-subtle hover:shadow-card-hover text-left ${
            activeStage === 'Proposal Quoted' ? 'ring-2 ring-amber-500 border-amber-400 bg-amber-50/20' : 'border-slate-100'
          }`}
        >
          <span className="text-[11px] font-bold text-slate-400 uppercase">3. Proposal Quoted</span>
          <div className="text-2xl font-black text-amber-600 mt-1">{leadsFunnel.proposals || items.filter(l => l.status === 'Proposal Quoted').length}</div>
          <span className="text-[10px] text-slate-400">Formal quote issued</span>
        </div>

        <div
          onClick={() => setActiveStage(activeStage === 'Booking Converted' ? 'ALL' : 'Booking Converted')}
          className={`p-4 sm:p-5 bg-white rounded-2xl border transition-all cursor-pointer shadow-subtle hover:shadow-card-hover text-left ${
            activeStage === 'Booking Converted' ? 'ring-2 ring-emerald-500 border-emerald-400 bg-emerald-50/20' : 'border-slate-100'
          }`}
        >
          <span className="text-[11px] font-bold text-slate-400 uppercase">4. Converted</span>
          <div className="text-2xl font-black text-emerald-600 mt-1">{leadsFunnel.converted || items.filter(l => l.status === 'Booking Converted').length}</div>
          <span className="text-[10px] text-slate-400">Deposit & dates confirmed</span>
        </div>
      </div>

      {/* Toolbar: Search & Stage Filter Tabs */}
      <div className="p-4 bg-white rounded-2xl border border-slate-100 shadow-subtle flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search leads by client, phone, rep..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 w-full"
          />
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <Tabs
            tabs={stages}
            activeTab={activeStage}
            onChange={setActiveStage}
            size="sm"
          />
        </div>
      </div>

      {/* Leads List */}
      <Card title={`Active Pipeline Deals (${filtered.length})`}>
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-slate-400 space-y-2">
            <CheckCircle className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-600">No leads match this filter</p>
            <p className="text-[11px] text-slate-400">Try selecting another pipeline stage or clearing search</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((lead) => (
              <div
                key={lead.id}
                className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-card transition-all space-y-3 flex flex-col justify-between text-left"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-bold text-slate-900 text-sm leading-snug truncate">{lead.clientName}</h4>
                      <p className="text-[11px] text-slate-400 font-medium truncate">{lead.id} • {lead.source}</p>
                    </div>
                    <Badge variant={lead.status === 'Booking Converted' ? 'PAID' : lead.status === 'Proposal Quoted' ? 'EXPECTED' : 'default'}>
                      {lead.status}
                    </Badge>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span className="text-slate-400">Contact:</span>
                      <span className="font-semibold text-slate-800 truncate max-w-[170px]">{lead.contact}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span className="text-slate-400">Scope:</span>
                      <span className="font-bold text-slate-900">{lead.roomsNeeded} Rooms • {lead.targetDates}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span className="text-slate-400">Est. Budget:</span>
                      <span className="font-extrabold text-lime-800">₹{(lead.estBudget || 150000).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span className="text-slate-400">Owner:</span>
                      <span className="font-semibold text-slate-700">{lead.salesperson}</span>
                    </div>
                  </div>

                  <ContactActions
                    name={lead.clientName}
                    phone={lead.phone || extractPhone(lead.contact)}
                    email={lead.email}
                    message={`Hi, this is BookStayo following up on ${lead.clientName || 'your enquiry'} (${lead.roomsNeeded || ''} rooms, ${lead.targetDates || ''}).`}
                    showLabels
                    actions={['whatsapp', 'email', 'call']}
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400 shrink-0">
                      Follow-up: <b>{lead.followUpDate}</b>
                    </span>
                    <div className="w-full sm:w-44">
                      <Select
                        size="sm"
                        value={lead.status}
                        onChange={(val) => onUpdateLeadStatus && onUpdateLeadStatus(lead.id, val)}
                        options={[
                          { value: "New Enquiry", label: "New Enquiry", badge: "NEW" },
                          { value: "Contacted", label: "Contacted" },
                          { value: "Proposal Quoted", label: "Proposal Quoted" },
                          { value: "Booking Converted", label: "Booking Converted" }
                        ]}
                      />
                    </div>
                  </div>

                  {lead.status !== 'Booking Converted' && onConvertLeadToBooking && (
                    <button
                      type="button"
                      onClick={() => onConvertLeadToBooking(lead)}
                      className="w-full py-1.5 px-3 bg-lime-50 hover:bg-lime-100 text-lime-800 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 border border-lime-200/80 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-lime-700" />
                      <span>Convert to Live Stay / Reservation</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
