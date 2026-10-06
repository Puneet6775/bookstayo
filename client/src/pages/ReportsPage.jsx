import React from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { BarChart3, TrendingUp, Download, Calendar, DollarSign, Percent } from 'lucide-react';
import { formatPercentage } from '../utils/format';

export function ReportsPage({ stats = {}, sources = [] }) {
  const channelData = sources || [];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Reports, Yield Analytics & KPI Insights</h2>
          <p className="text-xs text-slate-500">ADR, RevPAR, channel conversion, cancellation trends, and financial performance summaries</p>
        </div>
      </div>

      {/* 4 Big Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
          <span className="text-xs font-bold text-slate-400 uppercase">Average Daily Rate (ADR)</span>
          <div className="text-2xl font-black text-slate-900 mt-1">₹{(stats.adr || 4850).toLocaleString('en-IN')}</div>
          <span className="text-[11px] text-emerald-600 font-bold">+5.4% vs last month</span>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
          <span className="text-xs font-bold text-slate-400 uppercase">RevPAR</span>
          <div className="text-2xl font-black text-slate-900 mt-1">₹{(stats.revpar || 3802).toLocaleString('en-IN')}</div>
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
      <Card title="Booking Channel Performance & Revenue Breakdown">
        <div className="overflow-x-auto -mx-5 -my-2 custom-scrollbar">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-100">
              <tr>
                <th className="py-3 px-5">Source / OTA Channel</th>
                <th className="py-3 px-4">Total Reservations</th>
                <th className="py-3 px-4">Share (%)</th>
                <th className="py-3 px-4 text-right">Gross Revenue (₹)</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {channelData.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                    No channel booking records available yet
                  </td>
                </tr>
              ) : (
                channelData.map((ch, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-5 font-bold text-slate-900">
                      {ch.name}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-700">
                      {ch.count} Bookings
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div style={{ width: formatPercentage(ch.percentage) }} className="h-full bg-[#84cc16] rounded-full" />
                        </div>
                        <span className="font-bold text-slate-700">{formatPercentage(ch.percentage)}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-slate-900">
                      ₹{(ch.revenue || ch.count * 4500).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-center">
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
