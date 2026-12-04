import React from 'react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Sparkles } from 'lucide-react';
import { Skeleton, SkeletonCard } from '../common/Skeleton';

export function HousekeepingRealtimeCard({ housekeeping = null, isLoading = false, onOpenDesk }) {
  if (isLoading || !housekeeping) {
    return (
      <SkeletonCard titleWidth="w-36" className="h-full flex flex-col justify-between">
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
          </div>
          <Skeleton className="h-9 rounded-xl" />
        </div>
      </SkeletonCard>
    );
  }

  const rooms = housekeeping.roomsList || [];

  return (
    <Card
      title="Housekeeping Realtime"
      className="h-full flex flex-col justify-between"
    >
      <div className="space-y-4">
        {/* 3 Metric Counters */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 bg-rose-50 rounded-xl border border-rose-100/60">
            <span className="text-[10px] font-medium text-slate-500">Dirty</span>
            <div className="text-xl font-black text-rose-600 mt-0.5">{housekeeping.dirty || 0}</div>
          </div>
          <div className="p-2.5 bg-sky-50 rounded-xl border border-sky-100/60">
            <span className="text-[10px] font-medium text-slate-500">Cleaning</span>
            <div className="text-xl font-black text-sky-600 mt-0.5">{housekeeping.cleaning || housekeeping.inProgress || 0}</div>
          </div>
          <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-100/60">
            <span className="text-[10px] font-medium text-slate-500">Cleaned</span>
            <div className="text-xl font-black text-emerald-600 mt-0.5">{housekeeping.cleaned ?? housekeeping.inspected ?? 0}</div>
          </div>
        </div>

        {/* Live Rooms List */}
        <div className="space-y-2">
          {rooms.length === 0 ? (
            <div className="py-5 text-center text-xs text-slate-400">
              No rooms currently requiring cleaning
            </div>
          ) : (
            rooms.slice(0, 3).map((r, i) => (
              <div key={i} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100/80">
                <div>
                  <div className="font-bold text-xs text-slate-900">Room {r.room}</div>
                  <div className="text-[10px] text-slate-400">Staff: {r.staff || 'Housekeeping'}</div>
                </div>
                <Badge variant={r.status}>{r.status}</Badge>
              </div>
            ))
          )}
        </div>

        <button
          onClick={onOpenDesk}
          className="w-full flex items-center justify-center gap-2 p-2.5 text-xs font-bold text-slate-700 bg-slate-100/80 hover:bg-slate-200/80 rounded-xl transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-slate-500" />
          <span>Open Housekeeping Desk</span>
        </button>
      </div>
    </Card>
  );
}
