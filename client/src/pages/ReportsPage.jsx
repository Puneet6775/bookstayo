import React, { useState } from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Download, Building2 } from 'lucide-react';
import { formatPercentage } from '../utils/format';

export function ReportsPage({
  stats = {},
  sources = [],
  hotels = [],
  isSuperadmin = false,
  currentUser = null
}) {
  const channelData = sources || [];
  const [selectedReportHotel, setSelectedReportHotel] = useState(
    isSuperadmin ? 'ALL' : String(currentUser?.hotelId || 'ALL')
  );
  const adminHotelName = currentUser?.hotelName || ('Hotel #' + (currentUser?.hotelId || ''));

  const handleDownload = () => {
    const hotelLabel = isSuperadmin
      ? (selectedReportHotel === 'ALL'
          ? 'All Hotels'
          : (hotels.find(h => String(h.hotelId || h.id) === selectedReportHotel)?.name || selectedReportHotel))
      : adminHotelName;

    const rows = [
      ['BookStayo PMS Report Export'],
      ['Hotel: ' + hotelLabel],
      ['Generated: ' + new Date().toLocaleString('en-IN')],
      [],
      ['ADR (Rs)', 'RevPAR (Rs)', 'Occupancy (%)', 'Cancellation (%)'],
      [stats.adr || 4850, stats.revpar || 3802, stats.occupancyRate || 78.4, stats.cancellationRate || 6.3],
      [],
      ['Channel', 'Bookings', 'Share (%)', 'Revenue (Rs)'],
      ...channelData.map(ch => [ch.name, ch.count, ch.percentage, ch.revenue || ch.count * 4500])
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'BookStayo_Report_' + hotelLabel.replace(/\s+/g, '_') + '_' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Reports, Yield Analytics &amp; KPI Insights</h2>
          <p className="text-xs text-slate-500">ADR, RevPAR, channel conversion, cancellation trends, and financial performance summaries</p>
        </div>
        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          {/* Hotel selector — superadmin sees all hotels, admin locked to own */}
          {isSuperadmin && hotels.length > 0 ? (
            <div className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs shadow-2xs">
              <Building2 className="w-3.5 h-3.5 text-lime-700" />
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Property:</span>
              <select
                value={selectedReportHotel}
                onChange={e => setSelectedReportHotel(e.target.value)}
                className="bg-transparent text-xs font-extrabold text-slate-900 outline-none cursor-pointer"
              >
                <option value="ALL">All Hotels</option>
                {hotels.map(h => (
                  <option key={h.hotelId || h.id} value={String(h.hotelId || h.id)}>{h.name}</option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs">
              <Building2 className="w-3.5 h-3.5 text-lime-700" />
              <span className="text-xs font-bold text-slate-700">{adminHotelName}</span>
            </div>
          )}
          <Button
            variant="primary"
            icon={Download}
            size="sm"
            onClick={handleDownload}
            className="font-bold shadow-xs shadow-lime-200 text-xs"
          >
            Download Report
          </Button>
        </div>
      </div>

      {/* 4 Big Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
          <span className="text-xs font-bold text-slate-400 uppercase">Average Daily Rate (ADR)</span>
          <div className="text-2xl font-black text-slate-900 mt-1">&#8377;{(stats.adr || 4850).toLocaleString('en-IN')}</div>
          <span className="text-[11px] text-emerald-600 font-bold">+5.4% vs last month</span>
        </div>
        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
          <span className="text-xs font-bold text-slate-400 uppercase">RevPAR</span>
          <div className="text-2xl font-black text-slate-900 mt-1">&#8377;{(stats.revpar || 3802).toLocaleString('en-IN')}</div>
          <span className="text-[11px] text-emerald-600 font-bold">+7.2% yield efficiency</span>
        </div>
        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
          <span className="text-xs font-bold text-slate-400 uppercase">Monthly Occupancy</span>
          <div className="text-2xl font-black text-lime-800 mt-1">{formatPercentage(stats.occupancyRate || 78.4)}</div>
          <span className="text-[11px] text-slate-400">Above city average (72%)</span>
        </div>
        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
          <span className="text-xs font-bold text-slate-400 uppercase">Cancellation Rate</span>
          <div className="text-2xl font-black text-rose-600 mt-1">{formatPercentage(stats.cancellationRate || '6.3%')}</div>
          <span className="text-[11px] text-emerald-600 font-bold">-1.8% reduction</span>
        </div>
      </div>

      {/* Channel Yield Performance Table */}
      <Card title="Booking Channel Performance and Revenue Breakdown">
        <div className="overflow-x-auto -mx-5 -my-2 custom-scrollbar">
          <table className="stack-on-mobile w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-100">
              <tr>
                <th className="py-3 px-5">Source / OTA Channel</th>
                <th className="py-3 px-4">Total Reservations</th>
                <th className="py-3 px-4">Share (%)</th>
                <th className="py-3 px-4 text-right">Gross Revenue</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {channelData.length === 0 ? (
                <tr>
                  <td colSpan={5} data-label="" className="py-8 text-center text-slate-400 font-medium">
                    No channel booking records available yet
                  </td>
                </tr>
              ) : (
                channelData.map((ch, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td data-label="Channel" className="py-3.5 px-5 font-bold text-slate-900">{ch.name}</td>
                    <td data-label="Bookings" className="py-3.5 px-4 font-semibold text-slate-700">{ch.count} Bookings</td>
                    <td data-label="Share" className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div style={{ width: formatPercentage(ch.percentage) }} className="h-full bg-[#84cc16] rounded-full" />
                        </div>
                        <span className="font-bold text-slate-700">{formatPercentage(ch.percentage)}</span>
                      </div>
                    </td>
                    <td data-label="Revenue" className="py-3.5 px-4 text-right font-black text-slate-900">
                      &#8377;{(ch.revenue || ch.count * 4500).toLocaleString('en-IN')}
                    </td>
                    <td data-label="Status" className="py-3.5 px-4 text-center">
                      <Badge variant="CLEAN">Optimized</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

