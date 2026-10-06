import React from 'react';
import { Card } from '../common/Card';
import { LayoutGrid } from 'lucide-react';
import { formatPercentage, formatDecimal } from '../../utils/format';
import { RoomAvailabilitySkeleton } from '../common/Skeleton';

export function RoomAvailabilityCard({
  summary = null,
  forecast = null,
  isLoading = false,
  onViewGrid
}) {
  if (isLoading || !summary) {
    return <RoomAvailabilitySkeleton />;
  }

  const occupied = summary.occupied || 0;
  const reserved = summary.reserved || 0;
  const available = summary.available || 0;
  const notReady = summary.notReady || 0;
  const total = occupied + reserved + available + notReady;

  const occPct = total > 0 ? formatDecimal((occupied / total) * 100) : '0.0';
  const resPct = total > 0 ? formatDecimal((reserved / total) * 100) : '0.0';
  const availPct = total > 0 ? formatDecimal((available / total) * 100) : '0.0';

  const todayFc = forecast?.today ?? 0;
  const tomorrowFc = forecast?.tomorrow ?? 0;
  const next7DaysFc = forecast?.next7Days ?? 0;

  return (
    <Card
      title="Room Availability"
      subtitle="Today, Sep 2"
      action={
        <button
          onClick={onViewGrid}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors shadow-2xs"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
          <span>View Grid</span>
        </button>
      }
      className="h-full"
    >
      <div className="space-y-5">
        {/* 4 Status Boxes matching hotel-crm-dashboard.png */}
        <div className="grid grid-cols-2 gap-3">
          {/* Occupied */}
          <div className="p-3.5 bg-[#eff6ff] rounded-2xl border border-blue-100/60">
            <span className="text-xs font-medium text-slate-500">Occupied</span>
            <div className="text-2xl font-black text-[#2563eb] mt-1">
              {summary.occupied}
            </div>
          </div>

          {/* Reserved */}
          <div className="p-3.5 bg-[#fffbeb] rounded-2xl border border-amber-100/60">
            <span className="text-xs font-medium text-slate-500">Reserved</span>
            <div className="text-2xl font-black text-[#d97706] mt-1">
              {summary.reserved}
            </div>
          </div>

          {/* Available */}
          <div className="p-3.5 bg-[#f0fdf4] rounded-2xl border border-emerald-100/60">
            <span className="text-xs font-medium text-slate-500">Available</span>
            <div className="text-2xl font-black text-[#16a34a] mt-1">
              {summary.available}
            </div>
          </div>

          {/* Not Ready */}
          <div className="p-3.5 bg-[#fff1f2] rounded-2xl border border-rose-100/60">
            <span className="text-xs font-medium text-slate-500">Not Ready</span>
            <div className="text-2xl font-black text-[#e11d48] mt-1">
              {summary.notReady}
            </div>
          </div>
        </div>

        {/* Multi-segmented occupancy progress bar matching design */}
        <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-slate-100">
          <div style={{ width: `${occPct}%` }} className="bg-[#3b82f6] h-full" />
          <div style={{ width: `${resPct}%` }} className="bg-[#f59e0b] h-full" />
          <div style={{ width: `${availPct}%` }} className="bg-[#22c55e] h-full" />
        </div>

        {/* Forecast Lines */}
        <div className="space-y-2.5 pt-1 text-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 font-medium w-20 shrink-0">Today</span>
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                style={{ width: formatPercentage(todayFc) }}
                className="h-full bg-[#84cc16] rounded-full"
              />
            </div>
            <span className="font-bold text-slate-700 w-12 text-right shrink-0">
              {formatPercentage(todayFc)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 font-medium w-20 shrink-0">Tomorrow</span>
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                style={{ width: formatPercentage(tomorrowFc) }}
                className="h-full bg-[#84cc16] rounded-full"
              />
            </div>
            <span className="font-bold text-slate-700 w-12 text-right shrink-0">
              {formatPercentage(tomorrowFc)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 font-medium w-20 shrink-0">Next 7 Days</span>
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                style={{ width: formatPercentage(next7DaysFc) }}
                className="h-full bg-[#84cc16] rounded-full"
              />
            </div>
            <span className="font-bold text-slate-700 w-12 text-right shrink-0">
              {formatPercentage(next7DaysFc)}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
