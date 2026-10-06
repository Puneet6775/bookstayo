import React, { useState } from 'react';
import { Card } from '../common/Card';
import { formatPercentage } from '../../utils/format';
import { RevenueOverviewSkeleton } from '../common/Skeleton';

export function RevenueOverviewCard({ chartData = [], stats = {}, isLoading = false }) {
  if (isLoading) {
    return <RevenueOverviewSkeleton />;
  }

  const [timeframe, setTimeframe] = useState('7 Days');
  const days = chartData || [];

  const timeframes = ['7 Days', '30 Days', '6 Months', 'Year'];

  return (
    <Card
      title="Revenue Overview"
      action={
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          {timeframes.map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                timeframe === tf
                  ? 'bg-[#84cc16] text-white shadow-2xs font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      }
      className="h-full"
    >
      <div className="space-y-6">
        {/* Custom Bar Chart matching hotel-crm-dashboard.png */}
        <div className="h-44 flex items-end justify-between gap-3 pt-6 px-2">
          {days.map((item, idx) => (
            <div key={idx} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
              {/* Tooltip on hover */}
              <div className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold bg-slate-900 text-white px-2 py-0.5 rounded-md shadow-sm pointer-events-none mb-1">
                ₹{item.revenue.toLocaleString('en-IN')}
              </div>
              <div
                style={{ height: `${item.height}%` }}
                className="w-full max-w-[28px] bg-[#84cc16] group-hover:bg-[#65a30d] rounded-t-lg transition-all duration-300 shadow-2xs"
              />
              <span className="text-[11px] font-semibold text-slate-400 group-hover:text-slate-800 transition-colors">
                {item.day}
              </span>
            </div>
          ))}
        </div>

        {/* 3 Metric Footer Boxes */}
        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-100">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">ADR</span>
            <div className="text-base font-extrabold text-slate-900 mt-0.5">
              ₹{(stats.adr || 4850).toLocaleString('en-IN')}
            </div>
            <span className="text-[10px] text-slate-400">Average Daily Rate</span>
          </div>

          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">RevPAR</span>
            <div className="text-base font-extrabold text-slate-900 mt-0.5">
              ₹{(stats.revpar || 3802).toLocaleString('en-IN')}
            </div>
            <span className="text-[10px] text-slate-400">Revenue Per Available Room</span>
          </div>

          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Occupancy</span>
            <div className="text-base font-extrabold text-slate-900 mt-0.5">
              {formatPercentage(stats.occupancyRate || 78.4)}
            </div>
            <span className="text-[10px] text-slate-400">Current utilization</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
