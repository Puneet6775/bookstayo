import React, { useState } from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Tabs } from '../components/common/Tabs';
import { Select } from '../components/common/Select';
import { Plus, Search, CheckCircle, Calendar, Sparkles, FileSpreadsheet } from 'lucide-react';
import { ContactActions } from '../components/common/ContactActions';
import { extractPhone } from '../utils/contact';
import { showToast } from '../components/common/Toast';

export function normalizeDateForInput(dateStr) {
  if (!dateStr || dateStr === 'Completed') return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  if (/today/i.test(dateStr)) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  }
  return '';
}

export function normalizeTimeForInput(timeStr) {
  if (!timeStr) return '';
  if (/^\d{2}:\d{2}$/.test(timeStr)) return timeStr;
  const match = timeStr.match(/(\d{1,2}):?(\d{2})?\s*(AM|PM)?/i);
  if (match) {
    let hours = parseInt(match[1], 10);
    const minutes = match[2] ? match[2] : '00';
    const ampm = match[3]?.toUpperCase();
    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
    return `${String(hours).padStart(2, '0')}:${minutes}`;
  }
  return '';
}

export function LeadsCRMPage({
  leadsFunnel = {},
  staff = [],
  initialSearch = '',
  onOpenNewLead,
  onUpdateLeadStatus,
  onUpdateLead,
  onConvertLeadToBooking,
  onCreateQuotationFromLead
}) {
  const [activeStage, setActiveStage] = useState('ALL');
  const [enquiryType, setEnquiryType] = useState('ALL');
  const [search, setSearch] = useState(initialSearch || '');
  const [followUpDrafts, setFollowUpDrafts] = useState({});
  const [remarksDrafts, setRemarksDrafts] = useState({});
  const [showHistory, setShowHistory] = useState({});
  const [savingFollowUp, setSavingFollowUp] = useState({});

  React.useEffect(() => {
    if (initialSearch !== undefined && initialSearch !== null) {
      setSearch(initialSearch);
    }
  }, [initialSearch]);

  const defaultStaffList = [
    { value: 'Anjali Gupta', label: 'Anjali Gupta', subtext: 'Sales & Revenue Manager' },
    { value: 'Arjun Patel', label: 'Arjun Patel', subtext: 'General Manager' },
    { value: 'Rohan Nair', label: 'Rohan Nair', subtext: 'Front Desk Supervisor' },
    { value: 'Sunita M.', label: 'Sunita M.', subtext: 'Senior Guest Relations' },
    { value: 'Priya Sharma', label: 'Priya Sharma', subtext: 'Reservations Executive' }
  ];

  const staffOptions = (staff && staff.length > 0)
    ? staff.map(s => ({ value: s.name, label: s.name, subtext: s.role || s.department || 'Staff member' }))
    : defaultStaffList;

  const handleSaveFollowUp = async (lead) => {
    const defaultDate = normalizeDateForInput(lead.followUpDate) || new Date().toISOString().slice(0, 10);
    const defaultTime = normalizeTimeForInput(lead.followUpTime) || '17:00';
    const date = followUpDrafts[lead.id]?.date ?? defaultDate;
    const time = followUpDrafts[lead.id]?.time ?? defaultTime;

    if (!date || !time) {
      showToast.error('Please pick both date and time for the follow-up reminder.', 'Date & Time Required');
      return;
    }

    const localDateTime = new Date(`${date}T${time}:00`);
    const followUpAt = !Number.isNaN(localDateTime.getTime()) ? localDateTime.toISOString() : null;

    setSavingFollowUp(prev => ({ ...prev, [lead.id]: true }));
    try {
      if (onUpdateLead) {
        await onUpdateLead(lead.id, {
          followUpDate: date,
          followUpTime: time,
          followUpAt
        });
        showToast.success(
          `Follow-up scheduled for ${date} at ${time}. Assigned salesperson (${lead.salesperson || 'Staff'}) and admin will receive real-time notification!`,
          'Follow-up Reminder Set'
        );
      }
    } catch (err) {
      showToast.error(err.message || 'Failed to update follow-up', 'Error');
    } finally {
      setSavingFollowUp(prev => ({ ...prev, [lead.id]: false }));
    }
  };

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
    if (enquiryType !== 'ALL' && (lead.enquiryType || 'Inquiry') !== enquiryType) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        String(lead.clientName || '').toLowerCase().includes(q) ||
        String(lead.contact || '').toLowerCase().includes(q) ||
        String(lead.phone || '').toLowerCase().includes(q) ||
        String(lead.email || '').toLowerCase().includes(q) ||
        String(lead.salesperson || '').toLowerCase().includes(q) ||
        String(lead.source || '').toLowerCase().includes(q) ||
        String(lead.partnerDetails?.companyName || '').toLowerCase().includes(q) ||
        String(lead.partnerDetails?.city || '').toLowerCase().includes(q)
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
          New Group Enquiry
        </Button>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Submission type">
        {[['ALL', 'All submissions'], ['Inquiry', 'Inquiries'], ['Partner Registration', 'Partner registrations']].map(([value, label]) => (
          <button key={value} type="button" aria-pressed={enquiryType === value} onClick={() => setEnquiryType(value)} className={`px-4 py-2 rounded-xl text-sm font-semibold border ${enquiryType === value ? 'bg-lime-100 border-lime-400 text-lime-900' : 'bg-white border-slate-200 text-slate-600'}`}>{label}</button>
        ))}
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
                onClick={(event) => {
                  if (event.target.closest('button, input, textarea, select')) return;
                  setShowHistory(prev => ({ ...prev, [lead.id]: true }));
                }}
                className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-card transition-all space-y-3 flex flex-col justify-between text-left cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-bold text-slate-900 text-sm leading-snug truncate">{lead.clientName}</h4>
                      <p className="text-[11px] text-slate-400 font-medium truncate">{lead.id} • {lead.source}</p>
                      {lead.enquiryType === 'Partner Registration' && <p className="text-xs font-semibold text-lime-800 mt-1">Partner Registration · {lead.partnerDetails?.companyName} · {lead.partnerDetails?.partnerType}</p>}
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

                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">Lead owner</label>
                    <Select
                      size="sm"
                      value={lead.salesperson}
                      onChange={(owner) => {
                        if (onUpdateLead) {
                          onUpdateLead(lead.id, { salesperson: owner });
                          showToast.success(`Assigned to ${owner}`, 'Lead Owner Updated');
                        }
                      }}
                      options={(() => {
                        const opts = [...staffOptions];
                        if (lead.salesperson && !opts.some(o => o.value === lead.salesperson)) {
                          opts.unshift({ value: lead.salesperson, label: lead.salesperson, subtext: 'Current Assigned Staff' });
                        }
                        return opts;
                      })()}
                      searchable
                    />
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
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">Next follow-up</span>
                      <span className="text-[11px] font-semibold text-slate-700 truncate block">
                        {lead.followUpDate ? (
                          <span>📅 {lead.followUpDate} at {lead.followUpTime || '17:00'}</span>
                        ) : (
                          <span className="text-slate-400">Not scheduled</span>
                        )}
                      </span>
                    </div>
                    <div className="w-full sm:w-44">
                      <Select
                        size="sm"
                        value={lead.status}
                        onChange={(val) => {
                          if (onUpdateLeadStatus) {
                            onUpdateLeadStatus(lead.id, val);
                            showToast.success(`Status changed to "${val}"`, 'Status Updated');
                          }
                        }}
                        options={[
                          { value: "New Enquiry", label: "New Enquiry", badge: "NEW" },
                          { value: "Contacted", label: "Contacted" },
                          { value: "Proposal Quoted", label: "Proposal Quoted" },
                          { value: "Booking Converted", label: "Booking Converted" }
                        ]}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2 border border-slate-200/80">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">Date</label>
                      <input
                        type="date"
                        aria-label={`Follow-up date for ${lead.clientName}`}
                        value={followUpDrafts[lead.id]?.date ?? (normalizeDateForInput(lead.followUpDate) || '')}
                        onChange={e => setFollowUpDrafts(prev => ({
                          ...prev,
                          [lead.id]: {
                            ...prev[lead.id],
                            date: e.target.value,
                            time: prev[lead.id]?.time ?? (normalizeTimeForInput(lead.followUpTime) || '17:00')
                          }
                        }))}
                        className="w-full px-2 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">Time</label>
                      <input
                        type="time"
                        aria-label={`Follow-up time for ${lead.clientName}`}
                        value={followUpDrafts[lead.id]?.time ?? (normalizeTimeForInput(lead.followUpTime) || '17:00')}
                        onChange={e => setFollowUpDrafts(prev => ({
                          ...prev,
                          [lead.id]: {
                            ...prev[lead.id],
                            date: prev[lead.id]?.date ?? (normalizeDateForInput(lead.followUpDate) || new Date().toISOString().slice(0, 10)),
                            time: e.target.value
                          }
                        }))}
                        className="w-full px-2 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={savingFollowUp[lead.id]}
                    onClick={() => handleSaveFollowUp(lead)}
                    className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-[11px] font-bold text-white transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                  >
                    <Calendar className="w-3.5 h-3.5 text-lime-400" />
                    <span>{savingFollowUp[lead.id] ? 'Saving follow-up...' : 'Save Follow-Up Reminder'}</span>
                  </button>

                  <textarea
                    value={remarksDrafts[lead.id] ?? lead.remarks ?? ''}
                    onChange={(event) => setRemarksDrafts(prev => ({ ...prev, [lead.id]: event.target.value }))}
                    placeholder="Add lead remarks / action notes"
                    rows="2"
                    className="w-full px-2 py-1.5 text-[10px] border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-lime-500/20 resize-none"
                  />
                  <button
                    type="button"
                    disabled={!onUpdateLead}
                    onClick={() => {
                      const remarks = remarksDrafts[lead.id] ?? lead.remarks ?? '';
                      if (onUpdateLead) onUpdateLead(lead.id, { remarks });
                    }}
                    className="w-full py-1.5 rounded-xl bg-lime-600 text-[11px] font-bold text-white transition hover:bg-lime-700 disabled:opacity-50"
                  >
                    Save remarks & notes
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowHistory(prev => ({ ...prev, [lead.id]: !prev[lead.id] }))}
                    className="w-full py-1.5 rounded-xl border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {showHistory[lead.id] ? 'Hide lead history' : 'View lead history'}
                  </button>
                  {showHistory[lead.id] && (
                    <div className="max-h-40 overflow-auto rounded-xl bg-slate-50 p-3 space-y-2">
                      {(lead.history || []).slice().reverse().map((entry, index) => (
                        <div key={`${entry.changedAt}-${index}`} className="border-b border-slate-200 pb-2 last:border-none">
                          <div className="flex justify-between text-[10px] text-slate-500">
                            <span className="font-bold text-slate-700">{entry.action}</span>
                            <span>{new Date(entry.changedAt).toLocaleString('en-IN')}</span>
                          </div>
                          <p className="mt-1 text-[10px] text-slate-500">By {entry.changedBy}</p>
                          {entry.previousValue && <p className="text-[10px] text-slate-400">Previous: {entry.previousValue}</p>}
                          {entry.newValue && <p className="text-[10px] text-slate-400">New: {entry.newValue}</p>}
                        </div>
                      ))}
                      {(lead.history || []).length === 0 && <p className="text-[11px] text-slate-400">No history recorded yet.</p>}
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    {onCreateQuotationFromLead && (
                      <button
                        type="button"
                        onClick={() => onCreateQuotationFromLead(lead)}
                        className="w-full py-1.5 px-3 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 border border-slate-200/90 shadow-2xs cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-lime-600" />
                        <span>Generate Hotel Quotation / Proposal</span>
                      </button>
                    )}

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
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
