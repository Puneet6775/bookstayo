import React, { useState } from 'react';
import { Card } from '../common/Card';
import { TrendsStatsSkeleton } from '../common/Skeleton';

export function TrendsStatsCard({ trends = null, isLoading = false }) {
  if (isLoading || !trends) {
    return <TrendsStatsSkeleton />;
  }

  const [filter, setFilter] = useState('7D');
  const filters = ['Today', '7D', '30D'];

  const total = trends.total || 1;
  const radius = 36;
  const circumference = 2 * Math.PI * radius; // ~226.19

  const conf = trends.confirmed || 0;
  const canc = trends.cancelled || 0;
  const noshow = trends.noShow || 0;
  const pend = trends.pending || 0;

  // Segment lengths
  const confLen = (conf / total) * circumference;
  const cancLen = (canc / total) * circumference;
  const noshowLen = (noshow / total) * circumference;
  const pendLen = (pend / total) * circumference;

  // Accumulated offsets
  const confOffset = 0;
  const cancOffset = confLen;
  const noshowOffset = confLen + cancLen;
  const pendOffset = confLen + cancLen + noshowLen;

  return (
    <Card
      title="Trends & Stats"
      action={
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-2 py-0.5 text-xs font-semibold rounded-lg transition-all ${
                filter === f
                  ? 'bg-[#84cc16] text-white shadow-2xs font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      }
      className="h-full"
    >
      <div className="flex items-center justify-between gap-4 py-1">
        {/* SVG Donut Chart */}
        <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            {/* Background ring */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              className="stroke-slate-100 fill-none"
              strokeWidth="10"
            />
            {/* Confirmed (Green) */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              className="stroke-[#84cc16] fill-none transition-all duration-500"
              strokeWidth="10"
              strokeDasharray={`${confLen} ${circumference}`}
              strokeDashoffset={-confOffset}
            />
            {/* Cancelled (Red) */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              className="stroke-[#ef4444] fill-none transition-all duration-500"
              strokeWidth="10"
              strokeDasharray={`${cancLen} ${circumference}`}
              strokeDashoffset={-cancOffset}
            />
            {/* No-show (Orange) */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              className="stroke-[#f97316] fill-none transition-all duration-500"
              strokeWidth="10"
              strokeDasharray={`${noshowLen} ${circumference}`}
              strokeDashoffset={-noshowOffset}
            />
            {/* Pending (Amber) */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              className="stroke-[#f59e0b] fill-none transition-all duration-500"
              strokeWidth="10"
              strokeDasharray={`${pendLen} ${circumference}`}
              strokeDashoffset={-pendOffset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-extrabold text-slate-900 leading-none">{total}</span>
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Total</span>
          </div>
        </div>

        {/* Legend matching hotel-crm-dashboard.png */}
        <div className="flex-1 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-600 font-medium">
              <span className="w-2 h-2 rounded-full bg-[#84cc16]" />
              Confirmed
            </span>
            <span className="font-bold text-slate-800">{conf}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-600 font-medium">
              <span className="w-2 h-2 rounded-full bg-[#ef4444]" />
              Cancelled
            </span>
            <span className="font-bold text-slate-800">{canc}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-600 font-medium">
              <span className="w-2 h-2 rounded-full bg-[#f97316]" />
              No-show
            </span>
            <span className="font-bold text-slate-800">{noshow}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-600 font-medium">
              <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
              Pending
            </span>
            <span className="font-bold text-slate-800">{pend}</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
